import fs from 'node:fs';
import path from 'node:path';
import { EGE_TASKS_META, EGE_PRESET_GROUPS } from '../../shared/egeMeta.js';
import { normalizeUserAnswer, formatDisplayAnswer } from '../../shared/answerNormalizer.js';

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
    this.answersPath = options.answersPath;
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
    this.answersDb = {
      schemaVersion: 1,
      updatedAt: null,
      answers: {},
    };
    this.verifiedAnswers = {};

    if (options.initialData) {
      this.loadFromObject(options.initialData);
    } else if (this.tasksPath) {
      this.loadFromDisk();
    }

    if (options.initialAnswers) {
      this.loadAnswersFromObject(options.initialAnswers);
    } else if (this.answersPath) {
      this.loadAnswersFromDisk();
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

  loadAnswersFromDisk() {
    if (!this.answersPath || !fs.existsSync(this.answersPath)) {
      this.answersDb = { schemaVersion: 1, updatedAt: null, answers: {} };
      return;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(this.answersPath, 'utf8'));
      this.loadAnswersFromObject(parsed);
    } catch {
      this.answersDb = { schemaVersion: 1, updatedAt: null, answers: {} };
    }
  }

  loadAnswersFromObject(raw) {
    if (!raw || typeof raw !== 'object') {
      this.answersDb = { schemaVersion: 1, updatedAt: null, answers: {} };
      return;
    }
    const sourceMap = raw.answers && typeof raw.answers === 'object' ? raw.answers : raw;
    const normalizedMap = {};
    for (const [rawId, entry] of Object.entries(sourceMap)) {
      if (!entry || typeof entry !== 'object') continue;
      const key = String(rawId).toUpperCase();
      const primary = typeof entry.primaryAnswer === 'string' ? entry.primaryAnswer.trim() : '';
      const acceptedRaw = Array.isArray(entry.acceptedAnswers) ? entry.acceptedAnswers : [];
      const accepted = [];
      for (const candidate of [primary, ...acceptedRaw]) {
        const clean = typeof candidate === 'string' ? candidate.trim() : '';
        if (clean && !accepted.includes(clean)) {
          accepted.push(clean);
        }
      }
      if (accepted.length === 0) continue;
      normalizedMap[key] = {
        primaryAnswer: primary || accepted[0],
        acceptedAnswers: accepted,
        explanation: typeof entry.explanation === 'string' ? entry.explanation.trim() : '',
        source: typeof entry.source === 'string' ? entry.source : 'fipi_cache',
        verifiedAt: entry.verifiedAt || null,
      };
    }
    this.answersDb = {
      schemaVersion: Number(raw.schemaVersion) || 1,
      updatedAt: raw.updatedAt || null,
      answers: normalizedMap,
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

  _getNormalizationMeta(fipiId) {
    const task = this.byId.get(String(fipiId || '').toUpperCase());
    return {
      answerType: task?.answerType || 'short',
      optionCount: task?.fipiCheckPayload?.optionCount,
    };
  }

  getCombinedAnswerEntry(fipiId) {
    const key = String(fipiId || '').toUpperCase();
    const dbEntry = this.answersDb.answers[key] || null;
    const runtimeEntry = this.verifiedAnswers[key] || null;
    if (!dbEntry && !runtimeEntry) return null;

    const normMeta = this._getNormalizationMeta(key);
    const normalizedSet = new Set();
    const acceptedDisplay = [];
    const seenNormalizedDisplay = new Set();

    const pushVariant = (rawVal, displayOverride = null) => {
      if (rawVal === null || rawVal === undefined) return;
      const str = String(rawVal).trim();
      if (!str) return;
      const norm = normalizeUserAnswer(str, normMeta);
      if (norm) normalizedSet.add(norm);
      const disp =
        (displayOverride && String(displayOverride).trim()) ||
        (normMeta.answerType === 'choice' && norm ? formatDisplayAnswer(norm, 'choice') : str);
      const dedupeKey = norm || disp.toLowerCase();
      if (!seenNormalizedDisplay.has(dedupeKey)) {
        seenNormalizedDisplay.add(dedupeKey);
        acceptedDisplay.push(disp);
      }
    };

    if (dbEntry) {
      pushVariant(dbEntry.primaryAnswer, dbEntry.primaryAnswer);
      for (const ans of dbEntry.acceptedAnswers || []) {
        pushVariant(ans);
      }
    }

    if (runtimeEntry) {
      const runtimeAnswers = Array.isArray(runtimeEntry.answers) ? runtimeEntry.answers : [];
      if (runtimeAnswers.length > 0) {
        pushVariant(runtimeAnswers[0], runtimeEntry.display || null);
        for (let i = 1; i < runtimeAnswers.length; i++) {
          pushVariant(runtimeAnswers[i]);
        }
      } else if (runtimeEntry.display) {
        pushVariant(runtimeEntry.display, runtimeEntry.display);
      }
    }

    if (acceptedDisplay.length === 0 && normalizedSet.size === 0) return null;

    const primaryAnswer =
      dbEntry?.primaryAnswer ||
      runtimeEntry?.display ||
      acceptedDisplay[0] ||
      '';
    const explanation =
      (dbEntry?.explanation && dbEntry.explanation.trim()) ||
      (runtimeEntry?.explanation && String(runtimeEntry.explanation).trim()) ||
      null;

    return {
      primaryAnswer,
      acceptedAnswers: acceptedDisplay,
      normalizedAnswers: Array.from(normalizedSet),
      explanation,
      source: dbEntry?.source || 'fipi_cache',
      verifiedAt: dbEntry?.verifiedAt || runtimeEntry?.updatedAt || null,
      // Обратная совместимость со старыми полями
      answers: Array.from(normalizedSet),
      display: primaryAnswer,
      updatedAt: dbEntry?.verifiedAt || runtimeEntry?.updatedAt || null,
    };
  }

  getVerifiedEntry(fipiId) {
    return this.getCombinedAnswerEntry(fipiId);
  }

  hasVerifiedAnswer(fipiId) {
    const entry = this.getCombinedAnswerEntry(fipiId);
    return Boolean(entry && entry.acceptedAnswers.length > 0);
  }

  hasCachedAnswer(fipiId) {
    return this.hasVerifiedAnswer(fipiId);
  }

  hasExplanation(fipiId) {
    const entry = this.getCombinedAnswerEntry(fipiId);
    return Boolean(entry && entry.explanation);
  }

  getVerifiedAnswersCount() {
    const keys = new Set();
    for (const [k, v] of Object.entries(this.answersDb.answers)) {
      if (v && (v.primaryAnswer || (Array.isArray(v.acceptedAnswers) && v.acceptedAnswers.length > 0))) {
        keys.add(k);
      }
    }
    for (const [k, v] of Object.entries(this.verifiedAnswers)) {
      if (v && Array.isArray(v.answers) && v.answers.length > 0) {
        keys.add(k.toUpperCase());
      }
    }
    return keys.size;
  }

  getExplanationsCount() {
    const keys = new Set();
    for (const [k, v] of Object.entries(this.answersDb.answers)) {
      if (v && typeof v.explanation === 'string' && v.explanation.trim().length > 0) {
        keys.add(k);
      }
    }
    for (const [k, v] of Object.entries(this.verifiedAnswers)) {
      if (v && typeof v.explanation === 'string' && v.explanation.trim().length > 0) {
        keys.add(k.toUpperCase());
      }
    }
    return keys.size;
  }

  isAnswerVerifiedLocally(fipiId, normalizedAnswer) {
    if (!normalizedAnswer) return false;
    const entry = this.getCombinedAnswerEntry(fipiId);
    if (!entry) return false;
    return entry.normalizedAnswers.includes(normalizedAnswer);
  }

  recordVerifiedAnswer(fipiId, normalizedAnswer, displayAnswer) {
    const key = String(fipiId).toUpperCase();
    const existing = this.verifiedAnswers[key] || {
      answers: [],
      display: displayAnswer || normalizedAnswer,
      updatedAt: new Date().toISOString(),
    };
    if (!Array.isArray(existing.answers)) {
      existing.answers = [];
    }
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
    const hasVerified = this.hasVerifiedAnswer(task.fipiId);
    return {
      ...rest,
      canAutoCheck: Boolean(task.fipiCheckPayload?.guid),
      hasCachedAnswer: hasVerified,
      hasVerifiedAnswer: hasVerified,
      hasExplanation: this.hasExplanation(task.fipiId),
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
    const verifiedAnswersCount = this.getVerifiedAnswersCount();
    const explanationsCount = this.getExplanationsCount();
    const autoCheckableTasksCount = this.tasks.filter(
      (t) => t.answerType !== 'extended' && Boolean(t.fipiCheckPayload?.guid)
    ).length;

    return {
      scrapedAt: this.meta.scrapedAt,
      sourceUrl: this.meta.sourceUrl,
      totalTasks: this.meta.totalTasks,
      autoCheckableTasksCount,
      unclassifiedCount: this.meta.unclassifiedCount,
      verifiedCacheCount: verifiedAnswersCount,
      verifiedAnswersCount,
      explanationsCount,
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
