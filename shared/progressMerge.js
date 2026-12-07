export const PROGRESS_SCHEMA_VERSION = 2;
export const MAX_ATTEMPT_HISTORY = 2000;
export const MAX_VARIANT_HISTORY = 200;
export const MIN_DAILY_GOAL = 1;
export const MAX_DAILY_GOAL = 200;
export const DAILY_GOAL_ERROR_MESSAGE =
  'Цель должна быть целым числом от 1 до 200 заданий в день.';

/**
 * Строгая валидация пользовательской дневной цели (целое число от 1 до 200).
 * Возвращает целое число или null, если значение некорректно.
 * @param {unknown} raw
 * @returns {number | null}
 */
export function parseValidDailyGoal(raw) {
  if (raw === null || raw === undefined || typeof raw === 'boolean') return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isInteger(parsed) && parsed >= MIN_DAILY_GOAL && parsed <= MAX_DAILY_GOAL
      ? parsed
      : null;
  }
  if (typeof raw === 'number') {
    return Number.isInteger(raw) && raw >= MIN_DAILY_GOAL && raw <= MAX_DAILY_GOAL ? raw : null;
  }
  return null;
}

export function toDateKey(input) {
  const date = input instanceof Date ? input : new Date(input || Date.now());
  if (Number.isNaN(date.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isCorrectStatus(status) {
  return status === 'correct' || status === 'self_checked';
}

export function isWrongStatus(status) {
  return status === 'wrong' || status === 'mistake';
}

export function clampInt(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function normalizeExamDate(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : trimmed;
}

export function createDefaultProgressV2() {
  return {
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    theme: 'light',
    streak: 0,
    bestStreak: 0,
    preferences: {
      targetScore: 85,
      examDate: null,
      dailyGoal: 15,
    },
    favorites: [],
    notes: {},
    tasks: {},
    attemptHistory: [],
    variantHistory: [],
    dailyActivity: {},
    updatedAt: new Date(0).toISOString(),
  };
}

function normalizeIso(raw, fallback) {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? fallback : d.toISOString();
}

function maxIso(a, b) {
  if (!a) return b || null;
  if (!b) return a || null;
  return a >= b ? a : b;
}

function normalizeTaskStatus(raw, canonicalMode = 'client') {
  if (raw === 'correct') return 'correct';
  if (raw === 'self_checked') return 'self_checked';
  if (raw === 'wrong' || raw === 'mistake') {
    return canonicalMode === 'server' ? 'wrong' : raw;
  }
  return 'unsolved';
}

/**
 * Безопасная миграция данных прогресса из v1 (или частичного JSON) в schemaVersion: 2.
 * @param {unknown} raw
 * @param {{ canonicalMode?: 'client' | 'server' }} [options]
 */
export function normalizeProgressV2(raw, options = {}) {
  const canonicalMode = options.canonicalMode === 'server' ? 'server' : 'client';
  const fallback = createDefaultProgressV2();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const obj = raw;
  const theme = obj.theme === 'dark' ? 'dark' : 'light';
  const streak = clampInt(obj.streak, 0, 100000, 0);
  const bestStreak = Math.max(streak, clampInt(obj.bestStreak, 0, 100000, streak));

  const rawPrefs = obj.preferences && typeof obj.preferences === 'object' ? obj.preferences : {};
  const preferences = {
    targetScore: clampInt(rawPrefs.targetScore, 40, 100, 85),
    examDate: normalizeExamDate(rawPrefs.examDate),
    dailyGoal: clampInt(rawPrefs.dailyGoal, MIN_DAILY_GOAL, MAX_DAILY_GOAL, 15),
  };

  const favoriteSet = new Set();
  if (Array.isArray(obj.favorites)) {
    for (const item of obj.favorites) {
      if (typeof item === 'string' && item.trim()) {
        favoriteSet.add(item.trim().toUpperCase());
      }
    }
  }

  const notes = {};
  if (obj.notes && typeof obj.notes === 'object') {
    for (const [k, v] of Object.entries(obj.notes)) {
      if (typeof v === 'string' && v.trim()) {
        notes[k.trim().toUpperCase()] = v;
      }
    }
  }

  const tasks = {};
  const backfilledEvents = [];
  let newestUpdatedAt = normalizeIso(obj.updatedAt, new Date(0).toISOString());

  if (obj.tasks && typeof obj.tasks === 'object') {
    for (const [k, v] of Object.entries(obj.tasks)) {
      if (!v || typeof v !== 'object') continue;
      const fipiId = k.trim().toUpperCase();
      if (!fipiId) continue;

      const status = normalizeTaskStatus(v.status, canonicalMode);
      const egeNumber =
        typeof v.egeNumber === 'number' && Number.isInteger(v.egeNumber) && v.egeNumber >= 1 && v.egeNumber <= 27
          ? v.egeNumber
          : null;

      const attempts = Array.isArray(v.attempts)
        ? v.attempts
            .filter((a) => Boolean(a && typeof a === 'object'))
            .slice(-20)
            .map((a) => ({
              answer: String(a.answer ?? ''),
              correct: typeof a.correct === 'boolean' ? a.correct : null,
              at: normalizeIso(a.at, new Date().toISOString()),
            }))
        : [];

      const computedCorrect = attempts.filter((a) => a.correct === true).length;
      const computedWrong = attempts.filter((a) => a.correct === false).length;
      const computedAttempts = attempts.length;

      let attemptsCount = clampInt(v.attemptsCount, 0, 100000, computedAttempts);
      let correctCount = clampInt(v.correctCount, 0, 100000, computedCorrect);
      let wrongCount = clampInt(v.wrongCount, 0, 100000, computedWrong);

      // Если в v1 есть статус без массива attempts (например, самопроверка), учитываем хотя бы 1 попытку
      if (attemptsCount === 0 && (isCorrectStatus(status) || isWrongStatus(status))) {
        attemptsCount = 1;
        if (isCorrectStatus(status)) correctCount = Math.max(1, correctCount);
        if (isWrongStatus(status)) wrongCount = Math.max(1, wrongCount);
      }
      attemptsCount = Math.max(attemptsCount, correctCount + wrongCount, computedAttempts);

      const lastAttemptFromArr = attempts.length > 0 ? attempts[attempts.length - 1].at : null;
      const lastCorrectFromArr =
        [...attempts].reverse().find((a) => a.correct === true)?.at || null;

      const updatedAt = normalizeIso(v.updatedAt, lastAttemptFromArr || new Date().toISOString());
      if (updatedAt > newestUpdatedAt) newestUpdatedAt = updatedAt;

      const lastAttemptAt =
        normalizeIso(v.lastAttemptAt, '') ||
        lastAttemptFromArr ||
        (attemptsCount > 0 ? updatedAt : null);

      const lastCorrectAt =
        normalizeIso(v.lastCorrectAt, '') ||
        lastCorrectFromArr ||
        (isCorrectStatus(status) ? updatedAt : null);

      const bookmarked = Boolean(v.bookmarked || favoriteSet.has(fipiId));
      if (bookmarked) favoriteSet.add(fipiId);

      const noteText =
        typeof v.note === 'string' && v.note.trim()
          ? v.note
          : notes[fipiId] || '';
      if (noteText.trim()) notes[fipiId] = noteText;

      const taskObj = {
        fipiId,
        egeNumber,
        status,
        attempts,
        attemptsCount,
        correctCount,
        wrongCount,
        lastAttemptAt,
        lastCorrectAt,
        bookmarked,
        note: noteText,
        updatedAt,
      };
      if (typeof v.lastAnswer === 'string') {
        taskObj.lastAnswer = v.lastAnswer;
      }
      if (typeof v.selfScore === 'number' && Number.isFinite(v.selfScore)) {
        taskObj.selfScore = v.selfScore;
      }

      tasks[fipiId] = taskObj;

      // Если в исходных данных не было attemptHistory (например, миграция с v1), собираем историю из попыток
      if (!Array.isArray(obj.attemptHistory)) {
        if (attempts.length > 0) {
          for (const att of attempts) {
            if (typeof att.correct === 'boolean') {
              backfilledEvents.push({
                fipiId,
                egeNumber,
                kesCodes: [],
                themes: [],
                correct: att.correct,
                timestamp: att.at,
                source: 'bank',
              });
            }
          }
        } else if (isCorrectStatus(status) || isWrongStatus(status)) {
          backfilledEvents.push({
            fipiId,
            egeNumber,
            kesCodes: [],
            themes: [],
            correct: isCorrectStatus(status),
            timestamp: updatedAt,
            source: 'bank',
          });
        }
      }
    }
  }

  // Нормализация attemptHistory
  const rawHistory = Array.isArray(obj.attemptHistory) ? obj.attemptHistory : backfilledEvents;
  const attemptHistory = [];
  const seenEvents = new Set();
  for (const ev of rawHistory) {
    if (!ev || typeof ev !== 'object') continue;
    const fipiId = String(ev.fipiId || '').trim().toUpperCase();
    if (!fipiId) continue;
    const timestamp = normalizeIso(ev.timestamp || ev.at, '');
    if (!timestamp) continue;
    const correct = Boolean(ev.correct);
    const source = ['bank', 'smart', 'variant', 'mistakes'].includes(ev.source) ? ev.source : 'bank';
    const dedupKey = `${fipiId}|${timestamp}|${correct ? '1' : '0'}|${source}`;
    if (seenEvents.has(dedupKey)) continue;
    seenEvents.add(dedupKey);
    const egeNumber =
      typeof ev.egeNumber === 'number' && Number.isInteger(ev.egeNumber) && ev.egeNumber >= 1 && ev.egeNumber <= 27
        ? ev.egeNumber
        : tasks[fipiId]?.egeNumber ?? null;
    const kesCodes = Array.isArray(ev.kesCodes)
      ? ev.kesCodes.filter((c) => typeof c === 'string' && c.trim()).slice(0, 10)
      : [];
    const themes = Array.isArray(ev.themes)
      ? ev.themes.filter((t) => typeof t === 'string' && t.trim()).slice(0, 10)
      : [];
    attemptHistory.push({
      fipiId,
      egeNumber,
      kesCodes,
      themes,
      correct,
      timestamp,
      source,
    });
  }
  attemptHistory.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const cappedHistory = attemptHistory.slice(-MAX_ATTEMPT_HISTORY);

  // Нормализация variantHistory
  const variantHistory = [];
  const seenVariants = new Set();
  if (Array.isArray(obj.variantHistory)) {
    for (const item of obj.variantHistory) {
      if (!item || typeof item !== 'object') continue;
      const id = String(item.id || '').trim();
      if (!id || seenVariants.has(id)) continue;
      seenVariants.add(id);
      const completedAt = normalizeIso(item.completedAt, new Date().toISOString());
      const perEgeBreakdown = {};
      if (item.perEgeBreakdown && typeof item.perEgeBreakdown === 'object') {
        for (const [numKey, entry] of Object.entries(item.perEgeBreakdown)) {
          if (entry && typeof entry === 'object') {
            perEgeBreakdown[numKey] = {
              total: clampInt(entry.total, 0, 100, 0),
              correct: clampInt(entry.correct, 0, 100, 0),
            };
          }
        }
      }
      variantHistory.push({
        id,
        completedAt,
        mode: ['full', 'custom', 'smart', 'diagnostic'].includes(item.mode) ? item.mode : 'custom',
        primaryScore: clampInt(item.primaryScore, 0, 50, 0),
        secondaryScore:
          item.secondaryScore === null || item.secondaryScore === undefined
            ? null
            : clampInt(item.secondaryScore, 0, 100, 0),
        totalTasks: clampInt(item.totalTasks, 0, 100, 0),
        correctCount: clampInt(item.correctCount, 0, 100, 0),
        durationSec: clampInt(item.durationSec, 0, 86400, 0),
        perEgeBreakdown,
      });
    }
  }
  variantHistory.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  const cappedVariants = variantHistory.slice(0, MAX_VARIANT_HISTORY);

  // Нормализация dailyActivity + дозаполнение из attemptHistory
  const dailyActivity = {};
  if (obj.dailyActivity && typeof obj.dailyActivity === 'object') {
    for (const [dayKey, val] of Object.entries(obj.dailyActivity)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey) || !val || typeof val !== 'object') continue;
      const solved = clampInt(val.solved, 0, 10000, 0);
      const correct = Math.min(solved, clampInt(val.correct, 0, 10000, 0));
      if (solved > 0) {
        dailyActivity[dayKey] = { solved, correct };
      }
    }
  }

  // Если dailyActivity пуст, но есть attemptHistory — восстанавливаем подневную активность
  if (Object.keys(dailyActivity).length === 0 && cappedHistory.length > 0) {
    for (const ev of cappedHistory) {
      const dayKey = toDateKey(ev.timestamp);
      if (!dailyActivity[dayKey]) {
        dailyActivity[dayKey] = { solved: 0, correct: 0 };
      }
      dailyActivity[dayKey].solved += 1;
      if (ev.correct) dailyActivity[dayKey].correct += 1;
    }
  }

  return {
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    theme,
    streak,
    bestStreak,
    preferences,
    favorites: Array.from(favoriteSet),
    notes,
    tasks,
    attemptHistory: cappedHistory,
    variantHistory: cappedVariants,
    dailyActivity,
    updatedAt: newestUpdatedAt,
  };
}

/**
 * Безопасное слияние прогресса с разрешением конфликтов по временным меткам.
 * Гарантирует, что решённые задания, заметки, избранное и история вариантов с разных устройств не теряются.
 * @param {unknown} baseRaw - серверный прогресс
 * @param {unknown} incomingRaw - клиентский или гостевой прогресс
 * @param {{ canonicalMode?: 'client' | 'server', unionBookmarks?: boolean }} [options]
 */
export function mergeProgressV2(baseRaw, incomingRaw, options = {}) {
  const canonicalMode = options.canonicalMode === 'server' ? 'server' : 'client';
  const unionBookmarks = options.unionBookmarks !== false;

  const base = normalizeProgressV2(baseRaw, { canonicalMode });
  const incoming = normalizeProgressV2(incomingRaw, { canonicalMode });

  const incomingIsNewer = incoming.updatedAt >= base.updatedAt;
  const theme = incomingIsNewer ? incoming.theme : base.theme;
  const streak = incomingIsNewer ? incoming.streak : base.streak;
  const bestStreak = Math.max(base.bestStreak, incoming.bestStreak, streak);

  const preferences = incomingIsNewer
    ? {
        targetScore: incoming.preferences.targetScore,
        examDate: incoming.preferences.examDate ?? base.preferences.examDate,
        dailyGoal: incoming.preferences.dailyGoal,
      }
    : {
        targetScore: base.preferences.targetScore,
        examDate: base.preferences.examDate ?? incoming.preferences.examDate,
        dailyGoal: base.preferences.dailyGoal,
      };

  // Слияние задач
  const allTaskIds = new Set([...Object.keys(base.tasks), ...Object.keys(incoming.tasks)]);
  const mergedTasks = {};
  const mergedFavorites = new Set(unionBookmarks ? [...base.favorites, ...incoming.favorites] : []);
  const mergedNotes = {};

  for (const fipiId of allTaskIds) {
    const a = base.tasks[fipiId];
    const b = incoming.tasks[fipiId];

    if (a && !b) {
      mergedTasks[fipiId] = { ...a };
    } else if (!a && b) {
      mergedTasks[fipiId] = { ...b };
    } else if (a && b) {
      const bNewer = (b.updatedAt || '') >= (a.updatedAt || '');
      const winner = bNewer ? b : a;
      const loser = bNewer ? a : b;

      // Сливаем и дедуплицируем попытки
      const attMap = new Map();
      for (const att of [...(a.attempts || []), ...(b.attempts || [])]) {
        attMap.set(`${att.at}|${att.answer}|${att.correct}`, att);
      }
      const attempts = Array.from(attMap.values())
        .sort((x, y) => x.at.localeCompare(y.at))
        .slice(-20);

      const correctCount = Math.max(a.correctCount || 0, b.correctCount || 0);
      const wrongCount = Math.max(a.wrongCount || 0, b.wrongCount || 0);
      const attemptsCount = Math.max(
        a.attemptsCount || 0,
        b.attemptsCount || 0,
        correctCount + wrongCount,
        attempts.length
      );

      const bookmarked = unionBookmarks
        ? Boolean(a.bookmarked || b.bookmarked)
        : Boolean(winner.bookmarked);

      const note = winner.note?.trim() ? winner.note : loser.note || '';

      const merged = {
        fipiId,
        egeNumber: winner.egeNumber ?? loser.egeNumber ?? null,
        status:
          winner.status !== 'unsolved'
            ? winner.status
            : loser.status,
        attempts,
        attemptsCount,
        correctCount,
        wrongCount,
        lastAttemptAt: maxIso(a.lastAttemptAt, b.lastAttemptAt),
        lastCorrectAt: maxIso(a.lastCorrectAt, b.lastCorrectAt),
        bookmarked,
        note,
        updatedAt: maxIso(a.updatedAt, b.updatedAt) || new Date().toISOString(),
      };
      if (winner.lastAnswer !== undefined) merged.lastAnswer = winner.lastAnswer;
      else if (loser.lastAnswer !== undefined) merged.lastAnswer = loser.lastAnswer;
      if (winner.selfScore !== undefined) merged.selfScore = winner.selfScore;
      else if (loser.selfScore !== undefined) merged.selfScore = loser.selfScore;

      mergedTasks[fipiId] = merged;
    }

    const t = mergedTasks[fipiId];
    if (t.bookmarked) mergedFavorites.add(fipiId);
    if (t.note && t.note.trim()) mergedNotes[fipiId] = t.note;
  }

  // Также сохраняем заметки, не привязанные к решённым задачам
  for (const [k, v] of Object.entries(base.notes)) {
    if (v.trim() && !mergedNotes[k]) mergedNotes[k] = v;
  }
  for (const [k, v] of Object.entries(incoming.notes)) {
    if (v.trim()) {
      if (!mergedNotes[k] || incomingIsNewer) mergedNotes[k] = v;
    }
  }

  if (!unionBookmarks) {
    const activeFavs = incomingIsNewer ? incoming.favorites : base.favorites;
    for (const f of activeFavs) mergedFavorites.add(f);
  }

  // Слияние attemptHistory
  const evMap = new Map();
  for (const ev of [...base.attemptHistory, ...incoming.attemptHistory]) {
    const key = `${ev.fipiId}|${ev.timestamp}|${ev.correct ? '1' : '0'}|${ev.source}`;
    const existing = evMap.get(key);
    if (!existing || ((ev.themes?.length || 0) > (existing.themes?.length || 0))) {
      evMap.set(key, ev);
    }
  }
  const attemptHistory = Array.from(evMap.values())
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .slice(-MAX_ATTEMPT_HISTORY);

  // Слияние variantHistory
  const varMap = new Map();
  for (const vh of [...base.variantHistory, ...incoming.variantHistory]) {
    varMap.set(vh.id, vh);
  }
  const variantHistory = Array.from(varMap.values())
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
    .slice(0, MAX_VARIANT_HISTORY);

  // Слияние dailyActivity
  const dailyActivity = {};
  const allDays = new Set([
    ...Object.keys(base.dailyActivity),
    ...Object.keys(incoming.dailyActivity),
  ]);
  for (const day of allDays) {
    const a = base.dailyActivity[day] || { solved: 0, correct: 0 };
    const b = incoming.dailyActivity[day] || { solved: 0, correct: 0 };
    const solved = Math.max(a.solved, b.solved);
    const correct = Math.min(solved, Math.max(a.correct, b.correct));
    if (solved > 0) {
      dailyActivity[day] = { solved, correct };
    }
  }

  // Сверяем с attemptHistory, чтобы подневная статистика не была меньше числа событий
  const historyDayCounts = {};
  for (const ev of attemptHistory) {
    const d = toDateKey(ev.timestamp);
    if (!historyDayCounts[d]) historyDayCounts[d] = { solved: 0, correct: 0 };
    historyDayCounts[d].solved += 1;
    if (ev.correct) historyDayCounts[d].correct += 1;
  }
  for (const [d, counts] of Object.entries(historyDayCounts)) {
    const cur = dailyActivity[d] || { solved: 0, correct: 0 };
    dailyActivity[d] = {
      solved: Math.max(cur.solved, counts.solved),
      correct: Math.max(cur.correct, counts.correct),
    };
  }

  return {
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    theme,
    streak,
    bestStreak,
    preferences,
    favorites: Array.from(mergedFavorites),
    notes: mergedNotes,
    tasks: mergedTasks,
    attemptHistory,
    variantHistory,
    dailyActivity,
    updatedAt: maxIso(base.updatedAt, incoming.updatedAt) || new Date().toISOString(),
  };
}
