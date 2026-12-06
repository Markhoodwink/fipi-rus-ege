import fs from 'node:fs';
import path from 'node:path';
import { EGE_TASKS_META, EGE_PRESET_GROUPS } from '../../shared/egeMeta.js';

/**
 * Детерминированный хеш FNV-1a для стабильной перемешки по seed.
 */
function seededHash(str, seed) {
  let h = 2166136261 ^ Number(seed || 1);
  const input = `${seed}:${str}`;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class TaskStore {
  constructor(options = {}) {
    this.tasksPath = options.tasksPath;
    this.verifiedPath = options.verifiedPath;
    this.tasks = [];
    this.meta = {
      scrapedAt: null,
      sourceUrl: '',
      totalTasks: 0,
      countByEgeNumber: {},
      answerTypeCounts: {},
      themes: [],
    };
    this.byId = new Map();
    this.byEgeNumber = new Map();
    this.verifiedAnswers = {};

    if (options.initialData) {
      this.loadFromObject(options.initialData);
    } else if (this.tasksPath) {
      this.loadFromDisk();
    }

    if (options.initialVerified) {
      this.verifiedAnswers = { ...options.initialVerified };
    } else if (this.verifiedPath) {
      this.loadVerifiedFromDisk();
    }
  }

  loadFromDisk() {
    if (!this.tasksPath || !fs.existsSync(this.tasksPath)) {
      this.loadFromObject({ meta: {}, tasks: [] });
      return;
    }
    const raw = JSON.parse(fs.readFileSync(this.tasksPath, 'utf8'));
    this.loadFromObject(raw);
  }

  loadFromObject(raw) {
    this.tasks = Array.isArray(raw.tasks) ? raw.tasks : [];
    this.byId.clear();
    this.byEgeNumber.clear();

    const countByEgeNumber = {};
    for (let i = 1; i <= 27; i++) {
      countByEgeNumber[i] = 0;
      this.byEgeNumber.set(i, []);
    }

    const themeMap = new Map();
    const answerTypeCounts = { short: 0, choice: 0, matching: 0, extended: 0 };

    for (const task of this.tasks) {
      const fipiId = String(task.fipiId || task.id).toUpperCase();
      const normalizedTask = {
        ...task,
        id: fipiId,
        fipiId,
        searchText:
          task.searchText ||
          `${fipiId} ${task.plainTextPreview || ''} ${(task.themes || []).join(' ')}`.toLowerCase(),
      };
      this.byId.set(fipiId, normalizedTask);

      if (normalizedTask.egeNumber && this.byEgeNumber.has(normalizedTask.egeNumber)) {
        this.byEgeNumber.get(normalizedTask.egeNumber).push(normalizedTask);
        countByEgeNumber[normalizedTask.egeNumber]++;
      }

      const at = normalizedTask.answerType || 'short';
      answerTypeCounts[at] = (answerTypeCounts[at] || 0) + 1;

      for (const theme of normalizedTask.themes || []) {
        themeMap.set(theme, (themeMap.get(theme) || 0) + 1);
      }
    }

    this.tasks = Array.from(this.byId.values());
    const themes = Array.from(themeMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true }));

    this.meta = {
      scrapedAt: raw.meta?.scrapedAt || null,
      sourceUrl: raw.meta?.sourceUrl || '',
      totalInBank: raw.meta?.totalInBank || this.tasks.length,
      totalTasks: this.tasks.length,
      unclassifiedCount: this.tasks.filter((t) => !t.egeNumber).length,
      countByEgeNumber,
      answerTypeCounts,
      themes,
    };
  }

  loadVerifiedFromDisk() {
    if (!this.verifiedPath || !fs.existsSync(this.verifiedPath)) {
      this.verifiedAnswers = {};
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.verifiedPath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        this.verifiedAnswers = parsed;
      }
    } catch {
      this.verifiedAnswers = {};
    }
  }

  persistVerified() {
    if (!this.verifiedPath) return;
    const dir = path.dirname(this.verifiedPath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.verifiedPath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.verifiedAnswers, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.verifiedPath);
  }

  getVerifiedEntry(fipiId) {
    return this.verifiedAnswers[String(fipiId).toUpperCase()] || null;
  }

  hasCachedAnswer(fipiId) {
    const entry = this.getVerifiedEntry(fipiId);
    return Boolean(entry && Array.isArray(entry.answers) && entry.answers.length > 0);
  }

  isAnswerVerifiedLocally(fipiId, normalizedAnswer) {
    const entry = this.getVerifiedEntry(fipiId);
    if (!entry || !Array.isArray(entry.answers)) return false;
    return entry.answers.includes(normalizedAnswer);
  }

  recordVerifiedAnswer(fipiId, normalizedAnswer, displayAnswer) {
    const key = String(fipiId).toUpperCase();
    const existing = this.verifiedAnswers[key] || {
      answers: [],
      display: displayAnswer || normalizedAnswer,
      updatedAt: new Date().toISOString(),
    };
    if (!existing.answers.includes(normalizedAnswer)) {
      existing.answers.push(normalizedAnswer);
    }
    if (!existing.display && displayAnswer) {
      existing.display = displayAnswer;
    }
    existing.updatedAt = new Date().toISOString();
    this.verifiedAnswers[key] = existing;
    this.persistVerified();
    return existing;
  }

  toPublicTask(task) {
    const { searchText: _searchText, ...rest } = task;
    return {
      ...rest,
      canAutoCheck: Boolean(task.fipiCheckPayload?.guid),
      hasCachedAnswer: this.hasCachedAnswer(task.fipiId),
    };
  }

  getTaskById(fipiId) {
    const task = this.byId.get(String(fipiId || '').toUpperCase());
    return task ? this.toPublicTask(task) : null;
  }

  getRawTaskById(fipiId) {
    return this.byId.get(String(fipiId || '').toUpperCase()) || null;
  }

  getMeta() {
    const egeDirectory = EGE_TASKS_META.map((item) => ({
      ...item,
      count: this.meta.countByEgeNumber[item.number] || 0,
    }));

    return {
      scrapedAt: this.meta.scrapedAt,
      sourceUrl: this.meta.sourceUrl,
      totalTasks: this.meta.totalTasks,
      unclassifiedCount: this.meta.unclassifiedCount,
      verifiedCacheCount: Object.keys(this.verifiedAnswers).length,
      answerTypeCounts: this.meta.answerTypeCounts,
      egeDirectory,
      presetGroups: EGE_PRESET_GROUPS,
      themes: this.meta.themes,
    };
  }

  /**
   * Фильтрация, сортировка и пагинация заданий.
   */
  queryTasks(params = {}) {
    let list = this.tasks;

    // Фильтр по списку ID (для избранного, ошибок или сохранённого варианта)
    if (params.ids) {
      const idList = Array.isArray(params.ids)
        ? params.ids
        : String(params.ids)
            .split(',')
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean);
      const idSet = new Set(idList);
      list = list.filter((t) => idSet.has(t.fipiId));
    }

    // Фильтр по номеру ЕГЭ (один или несколько через запятую)
    if (params.egeNumber) {
      const nums = String(params.egeNumber)
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 27);
      if (nums.length > 0) {
        const numSet = new Set(nums);
        list = list.filter((t) => numSet.has(t.egeNumber));
      }
    }

    // Фильтр по теме КЭС
    if (params.theme) {
      const themeQuery = String(params.theme).trim().toLowerCase();
      list = list.filter((t) =>
        (t.themes || []).some((th) => th.toLowerCase().includes(themeQuery))
      );
    }

    // Фильтр по типу ответа
    if (params.answerType && params.answerType !== 'all') {
      const at = String(params.answerType).trim();
      if (at === 'short') {
        // Краткий ответ (включая выбор вариантов и соответствие — всё, что проверяется автоматически)
        list = list.filter((t) => t.answerType !== 'extended');
      } else if (at === 'extended') {
        list = list.filter((t) => t.answerType === 'extended');
      } else {
        list = list.filter((t) => t.answerType === at);
      }
    }

    // Поиск по тексту или ID ФИПИ
    if (params.q) {
      const query = String(params.q).trim().toLowerCase();
      if (query) {
        const tokens = query.split(/\s+/).filter(Boolean);
        list = list.filter((t) => tokens.every((tok) => t.searchText.includes(tok)));
      }
    }

    // Сортировка
    const sort = String(params.sort || 'ege_asc');
    const seed = Number(params.seed) || 1;
    const sorted = [...list];

    if (sort === 'ege_asc') {
      sorted.sort((a, b) => {
        const na = a.egeNumber ?? 999;
        const nb = b.egeNumber ?? 999;
        return na !== nb ? na - nb : a.bankOrder - b.bankOrder;
      });
    } else if (sort === 'ege_desc') {
      sorted.sort((a, b) => {
        const na = a.egeNumber ?? -1;
        const nb = b.egeNumber ?? -1;
        return na !== nb ? nb - na : a.bankOrder - b.bankOrder;
      });
    } else if (sort === 'bank_asc') {
      sorted.sort((a, b) => a.bankOrder - b.bankOrder);
    } else if (sort === 'fipi_id_asc') {
      sorted.sort((a, b) => a.fipiId.localeCompare(b.fipiId, 'en'));
    } else if (sort === 'random') {
      sorted.sort((a, b) => seededHash(a.fipiId, seed) - seededHash(b.fipiId, seed));
    }

    const total = sorted.length;
    const limit = Math.min(100, Math.max(1, Number(params.limit) || 20));
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(totalPages, Math.max(1, Number(params.page) || 1));
    const offset = (page - 1) * limit;

    const items = sorted.slice(offset, offset + limit).map((t) => this.toPublicTask(t));

    return {
      items,
      pagination: {
        total,
        page,
        limit,
        totalPages,
      },
    };
  }

  /**
   * Сборка полного варианта ЕГЭ (1–27) или пользовательской тренировки.
   */
  generateVariant(options = {}) {
    const mode = options.mode === 'custom' ? 'custom' : 'full';
    const excludeSet = new Set(
      (Array.isArray(options.excludeIds) ? options.excludeIds : []).map((id) =>
        String(id).toUpperCase()
      )
    );
    const seed = Number(options.seed) || Math.floor(Math.random() * 1e9);

    const pickOne = (candidates, salt) => {
      if (!candidates.length) return null;
      const fresh = candidates.filter((t) => !excludeSet.has(t.fipiId));
      const pool = fresh.length > 0 ? fresh : candidates;
      const ordered = [...pool].sort(
        (a, b) => seededHash(a.fipiId, seed + salt) - seededHash(b.fipiId, seed + salt)
      );
      return ordered[0];
    };

    if (mode === 'full') {
      const selected = [];
      const missingNumbers = [];

      // Пробуем подобрать единый микротекст для №1–3 и единый текст для №23–27, чтобы вариант был максимально реалистичным
      const pickedByNum = new Map();

      const pickGroupCluster = (targetNums, salt) => {
        const groupMap = new Map();
        for (const num of targetNums) {
          for (const task of this.byEgeNumber.get(num) || []) {
            if (!task.groupId) continue;
            if (!groupMap.has(task.groupId)) groupMap.set(task.groupId, new Map());
            const g = groupMap.get(task.groupId);
            if (!g.has(num)) g.set(num, task);
          }
        }
        const completeGroups = Array.from(groupMap.entries()).filter(
          ([, m]) => m.size >= Math.min(3, targetNums.length)
        );
        if (completeGroups.length === 0) return;
        completeGroups.sort(
          (a, b) => seededHash(a[0], seed + salt) - seededHash(b[0], seed + salt)
        );
        const [, chosenMap] = completeGroups[0];
        for (const [num, task] of chosenMap.entries()) {
          pickedByNum.set(num, task);
        }
      };

      pickGroupCluster([1, 2, 3], 101);
      pickGroupCluster([23, 24, 25, 26, 27], 202);

      for (let num = 1; num <= 27; num++) {
        let task = pickedByNum.get(num) || null;
        if (!task) {
          task = pickOne(this.byEgeNumber.get(num) || [], num * 17);
        }
        if (task) {
          selected.push(this.toPublicTask(task));
        } else {
          missingNumbers.push(num);
        }
      }

      return {
        mode: 'full',
        seed,
        tasks: selected,
        missingNumbers,
      };
    }

    // Пользовательская тренировка
    const requestedNums = Array.isArray(options.egeNumbers)
      ? options.egeNumbers
          .map(Number)
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= 27)
      : [];
    const targetCount = Math.min(50, Math.max(1, Number(options.count) || 10));

    let pool = [];
    if (requestedNums.length > 0) {
      for (const n of requestedNums) {
        pool.push(...(this.byEgeNumber.get(n) || []));
      }
    } else {
      pool = [...this.tasks];
    }

    // Предпочитаем нерешённые задания, затем добираем из остальных
    const fresh = pool
      .filter((t) => !excludeSet.has(t.fipiId))
      .sort((a, b) => seededHash(a.fipiId, seed) - seededHash(b.fipiId, seed));
    const seen = pool
      .filter((t) => excludeSet.has(t.fipiId))
      .sort((a, b) => seededHash(a.fipiId, seed + 99) - seededHash(b.fipiId, seed + 99));

    const combined = [...fresh, ...seen].slice(0, targetCount);

    return {
      mode: 'custom',
      seed,
      tasks: combined.map((t) => this.toPublicTask(t)),
      missingNumbers: [],
    };
  }
}
