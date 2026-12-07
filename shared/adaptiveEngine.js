import { EGE_TASKS_META, EGE_META_BY_NUMBER, primaryToTestScore } from './egeMeta.js';
import {
  normalizeProgressV2,
  isCorrectStatus,
  isWrongStatus,
  toDateKey,
  clampInt,
  MIN_DAILY_GOAL,
  MAX_DAILY_GOAL,
} from './progressMerge.js';

export const STATUS_TIER_LABELS = {
  critical: 'Критично подтянуть',
  needs_work: 'Требует закрепления',
  untested: 'Не проверено',
  mastered: 'Уверенный уровень',
};

const DAY_MS = 24 * 60 * 60 * 1000;

function seededHash(str, seed = 1) {
  let h = 2166136261 ^ Number(seed || 1);
  const input = `${seed}:${str}`;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pluralRu(n, one, few, many) {
  const abs = Math.abs(Math.floor(n)) % 100;
  const mod10 = abs % 10;
  if (abs >= 11 && abs <= 19) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

function daysBetween(olderIso, nowDate) {
  if (!olderIso) return null;
  const t = new Date(olderIso).getTime();
  if (Number.isNaN(t)) return null;
  const diff = nowDate.getTime() - t;
  return Math.max(0, Math.floor(diff / DAY_MS));
}

function resolveTaskLookup(taskIndex, fipiId) {
  if (!taskIndex) return null;
  const key = String(fipiId || '').toUpperCase();
  if (taskIndex instanceof Map) return taskIndex.get(key) || null;
  if (typeof taskIndex === 'function') return taskIndex(key) || null;
  if (typeof taskIndex === 'object') return taskIndex[key] || null;
  return null;
}

/**
 * Вычисляет серию активных календарных дней (текущую и лучшую) и теплокарту за 30 дней.
 */
function computeActivitySummary(progress, dailyGoal, nowDate) {
  const todayKey = toDateKey(nowDate);
  const daily = progress.dailyActivity || {};
  const todayEntry = daily[todayKey] || { solved: 0, correct: 0 };

  // Последние 30 дней (от самого старого к сегодняшнему)
  const last30Days = [];
  for (let offset = 29; offset >= 0; offset--) {
    const d = new Date(nowDate.getTime() - offset * DAY_MS);
    const key = toDateKey(d);
    const entry = daily[key] || { solved: 0, correct: 0 };
    let level = 0;
    if (entry.solved > 0) {
      const ratio = entry.solved / Math.max(1, dailyGoal);
      if (ratio >= 1) level = 4;
      else if (ratio >= 0.6) level = 3;
      else if (ratio >= 0.25) level = 2;
      else level = 1;
    }
    last30Days.push({
      date: key,
      solved: entry.solved,
      correct: entry.correct,
      level,
    });
  }

  // Текущая серия календарных дней (если сегодня ещё 0, допускаем серию до вчерашнего дня)
  let currentDayStreak = 0;
  let cursor = new Date(Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), nowDate.getUTCDate()));
  if ((daily[toDateKey(cursor)]?.solved || 0) === 0) {
    cursor = new Date(cursor.getTime() - DAY_MS);
  }
  while ((daily[toDateKey(cursor)]?.solved || 0) > 0) {
    currentDayStreak++;
    cursor = new Date(cursor.getTime() - DAY_MS);
  }

  // Лучшая серия календарных дней за всю историю
  const activeDayKeys = Object.entries(daily)
    .filter(([, v]) => v && v.solved > 0)
    .map(([k]) => k)
    .sort();

  let bestDayStreak = 0;
  let run = 0;
  let prevTime = null;
  for (const key of activeDayKeys) {
    const ts = new Date(`${key}T00:00:00Z`).getTime();
    if (prevTime !== null && ts - prevTime === DAY_MS) {
      run++;
    } else {
      run = 1;
    }
    if (run > bestDayStreak) bestDayStreak = run;
    prevTime = ts;
  }

  return {
    todayKey,
    solvedToday: todayEntry.solved,
    correctToday: todayEntry.correct,
    dailyGoal,
    dailyProgressPct: Math.min(100, Math.round((todayEntry.solved / Math.max(1, dailyGoal)) * 100)),
    currentDayStreak,
    bestDayStreak: Math.max(bestDayStreak, currentDayStreak),
    answerStreak: progress.streak || 0,
    bestAnswerStreak: progress.bestStreak || 0,
    last30Days,
  };
}

/**
 * Основная аналитическая функция адаптивного движка.
 * Оценивает владение каждым номером ЕГЭ (№1–27), слабости по темам КЭС,
 * прогноз балла ЕГЭ и формирует приоритизированные рекомендации.
 *
 * @param {unknown} rawProgress
 * @param {{
 *   targetScore?: number,
 *   dailyGoal?: number,
 *   examDate?: string | null,
 *   now?: Date | string,
 *   taskIndex?: Map<string, any> | Record<string, any> | ((id: string) => any)
 * }} [options]
 */
export function evaluateLearningState(rawProgress, options = {}) {
  const progress = normalizeProgressV2(rawProgress);
  const nowDate = options.now instanceof Date ? options.now : new Date(options.now || Date.now());
  const targetScore = clampInt(
    options.targetScore ?? progress.preferences?.targetScore,
    40,
    100,
    85
  );
  const dailyGoal = clampInt(
    options.dailyGoal ?? progress.preferences?.dailyGoal,
    MIN_DAILY_GOAL,
    MAX_DAILY_GOAL,
    15
  );
  const examDate = options.examDate !== undefined ? options.examDate : progress.preferences?.examDate ?? null;

  // Группируем хронологические попытки по номеру ЕГЭ
  const eventsByNumber = new Map();
  for (let n = 1; n <= 27; n++) eventsByNumber.set(n, []);

  // Если есть attemptHistory, используем её; дополнительно учитываем задачи, не попавшие в attemptHistory
  const seenTaskInHistory = new Set();
  const enrichedEvents = [];

  for (const ev of progress.attemptHistory || []) {
    const taskMeta = resolveTaskLookup(options.taskIndex, ev.fipiId);
    const egeNumber = taskMeta?.egeNumber ?? ev.egeNumber ?? progress.tasks[ev.fipiId]?.egeNumber ?? null;
    const themes =
      ev.themes && ev.themes.length > 0
        ? ev.themes
        : Array.isArray(taskMeta?.themes)
          ? taskMeta.themes
          : [];
    const kesCodes =
      ev.kesCodes && ev.kesCodes.length > 0
        ? ev.kesCodes
        : Array.isArray(taskMeta?.kesCodes)
          ? taskMeta.kesCodes
          : [];

    seenTaskInHistory.add(ev.fipiId);
    const enriched = {
      ...ev,
      egeNumber,
      themes,
      kesCodes,
    };
    enrichedEvents.push(enriched);
    if (egeNumber && eventsByNumber.has(egeNumber)) {
      eventsByNumber.get(egeNumber).push(enriched);
    }
  }

  // Бэкфилл для задач из tasks, которых нет в attemptHistory (например, из-за усечения или старой копии)
  for (const taskRec of Object.values(progress.tasks || {})) {
    if (seenTaskInHistory.has(taskRec.fipiId)) continue;
    if (!isCorrectStatus(taskRec.status) && !isWrongStatus(taskRec.status)) continue;
    const taskMeta = resolveTaskLookup(options.taskIndex, taskRec.fipiId);
    const egeNumber = taskMeta?.egeNumber ?? taskRec.egeNumber ?? null;
    const themes = Array.isArray(taskMeta?.themes) ? taskMeta.themes : [];
    const kesCodes = Array.isArray(taskMeta?.kesCodes) ? taskMeta.kesCodes : [];
    const synthetic = {
      fipiId: taskRec.fipiId,
      egeNumber,
      themes,
      kesCodes,
      correct: isCorrectStatus(taskRec.status),
      timestamp: taskRec.lastAttemptAt || taskRec.updatedAt,
      source: 'bank',
    };
    enrichedEvents.push(synthetic);
    if (egeNumber && eventsByNumber.has(egeNumber)) {
      eventsByNumber.get(egeNumber).push(synthetic);
    }
  }

  // Подсчёт активных ошибок и решённых уникальных заданий по номеру ЕГЭ
  const tasksByNumber = new Map();
  for (let n = 1; n <= 27; n++) tasksByNumber.set(n, []);
  let totalSolvedUnique = 0;

  for (const taskRec of Object.values(progress.tasks || {})) {
    const taskMeta = resolveTaskLookup(options.taskIndex, taskRec.fipiId);
    const egeNumber = taskMeta?.egeNumber ?? taskRec.egeNumber ?? null;
    if (isCorrectStatus(taskRec.status) || isWrongStatus(taskRec.status)) {
      totalSolvedUnique++;
    }
    if (egeNumber && tasksByNumber.has(egeNumber)) {
      tasksByNumber.get(egeNumber).push(taskRec);
    }
  }

  // 1. Модель владения по каждому номеру ЕГЭ (№1–27)
  const masteryByNumber = [];
  let testedNumbersCount = 0;
  let masteredCount = 0;
  let needsWorkCount = 0;
  let criticalCount = 0;
  let untestedCount = 0;

  for (const meta of EGE_TASKS_META) {
    const num = meta.number;
    const events = (eventsByNumber.get(num) || []).sort((a, b) =>
      a.timestamp.localeCompare(b.timestamp)
    );
    const numTasks = tasksByNumber.get(num) || [];

    const attempts = events.length;
    const correct = events.filter((e) => e.correct).length;
    const wrong = attempts - correct;
    const activeMistakes = numTasks.filter((t) => isWrongStatus(t.status)).length;
    const uniqueSolved = numTasks.filter(
      (t) => isCorrectStatus(t.status) || isWrongStatus(t.status)
    ).length;
    const uniqueCorrect = numTasks.filter((t) => isCorrectStatus(t.status)).length;

    // Количество ошибок подряд в последних попытках
    let consecutiveWrong = 0;
    for (let i = events.length - 1; i >= 0; i--) {
      if (!events[i].correct) consecutiveWrong++;
      else break;
    }

    const accuracy = attempts > 0 ? Math.round((correct / attempts) * 100) : null;

    // Взвешенная по свежести точность (последние попытки имеют больший вес)
    let recentAccuracy = null;
    if (attempts > 0) {
      let weightedCorrect = 0;
      let weightSum = 0;
      const decay = 0.78;
      for (let i = 0; i < events.length; i++) {
        const w = Math.pow(decay, events.length - 1 - i);
        weightSum += w;
        if (events[i].correct) weightedCorrect += w;
      }
      recentAccuracy = Math.round((weightedCorrect / weightSum) * 100);
    }

    const lastAttemptAt = attempts > 0 ? events[events.length - 1].timestamp : null;
    const daysSinceLastPractice = daysBetween(lastAttemptAt, nowDate);

    // Оценка владения masteryScore (0–100) с учётом уверенности выборки и кривой забывания
    let masteryScore = 0;
    if (attempts > 0) {
      testedNumbersCount++;
      const blendedAccuracy = 0.65 * (recentAccuracy ?? 0) + 0.35 * (accuracy ?? 0);
      // 1 попытка даёт ~68% уверенности, 3 попытки ~86%, 5+ попыток -> 100%
      const sampleConfidence = Math.min(1, 0.58 + 0.42 * Math.min(attempts, 5) / 5);
      // Мягкое затухание после 7 дней без практики (кривая забывания)
      let freshnessFactor = 1;
      if (daysSinceLastPractice !== null && daysSinceLastPractice > 7) {
        freshnessFactor = Math.max(0.65, 1 - (daysSinceLastPractice - 7) * 0.025);
      }
      const mistakePenalty = Math.min(15, activeMistakes * 5);
      masteryScore = Math.round(
        Math.max(0, Math.min(100, blendedAccuracy * sampleConfidence * freshnessFactor - mistakePenalty))
      );
    }

    // Классификация уровня владения statusTier
    let statusTier = 'untested';
    if (attempts === 0) {
      statusTier = 'untested';
      untestedCount++;
    } else if (
      (recentAccuracy !== null && recentAccuracy < 60) ||
      (accuracy !== null && accuracy < 60) ||
      consecutiveWrong >= 2 ||
      activeMistakes >= 2
    ) {
      statusTier = 'critical';
      criticalCount++;
    } else if (
      attempts >= 3 &&
      recentAccuracy !== null &&
      recentAccuracy >= 85 &&
      activeMistakes === 0 &&
      (daysSinceLastPractice === null || daysSinceLastPractice <= 10) &&
      masteryScore >= 80
    ) {
      statusTier = 'mastered';
      masteredCount++;
    } else {
      statusTier = 'needs_work';
      needsWorkCount++;
    }

    // Приоритет для роста балла ЕГЭ (0–100)
    const egePrimaryWeight = meta.maxScore;
    let priorityRaw = 0;
    if (statusTier === 'critical') {
      priorityRaw =
        72 +
        (60 - Math.min(60, recentAccuracy ?? 0)) * 0.3 +
        Math.min(12, activeMistakes * 4) +
        Math.min(6, consecutiveWrong * 2);
    } else if (statusTier === 'needs_work') {
      const staleBonus =
        daysSinceLastPractice !== null && daysSinceLastPractice > 10
          ? Math.min(18, (daysSinceLastPractice - 10) * 1.5)
          : 0;
      priorityRaw = 46 + (85 - Math.min(85, masteryScore)) * 0.35 + staleBonus;
    } else if (statusTier === 'untested') {
      priorityRaw = 38;
    } else {
      const refreshBonus =
        daysSinceLastPractice !== null && daysSinceLastPractice > 7
          ? Math.min(18, (daysSinceLastPractice - 7) * 2)
          : 0;
      priorityRaw = 8 + refreshBonus;
    }

    // Бонус за «дорогие» задания (№8 — 2 балла, №22 — 2 балла, №27 — 22 балла)
    if (egePrimaryWeight === 2 && statusTier !== 'mastered') {
      priorityRaw += 10;
    } else if (egePrimaryWeight > 2 && statusTier !== 'mastered') {
      priorityRaw += 9;
    }

    const priorityScore = Math.round(Math.max(0, Math.min(100, priorityRaw)));

    masteryByNumber.push({
      egeNumber: num,
      shortTitle: meta.shortTitle,
      fullTitle: meta.fullTitle,
      section: meta.section,
      egePrimaryWeight,
      attempts,
      correct,
      wrong,
      uniqueSolved,
      uniqueCorrect,
      activeMistakes,
      consecutiveWrong,
      accuracy,
      recentAccuracy,
      lastAttemptAt,
      daysSinceLastPractice,
      masteryScore,
      priorityScore,
      statusTier,
      statusLabel: STATUS_TIER_LABELS[statusTier],
    });
  }

  // 2. Анализ слабых подтем КЭС
  const kesStatsMap = new Map();
  for (const ev of enrichedEvents) {
    const labels =
      ev.themes && ev.themes.length > 0
        ? ev.themes
        : ev.kesCodes && ev.kesCodes.length > 0
          ? ev.kesCodes
          : [];
    for (const rawLabel of labels) {
      const label = String(rawLabel || '').trim();
      if (!label) continue;
      const codeMatch = label.match(/^(\d+(?:\.\d+)*)/);
      const code = codeMatch ? codeMatch[1] : label;
      let entry = kesStatsMap.get(label);
      if (!entry) {
        entry = {
          code,
          theme: label,
          attempts: 0,
          correct: 0,
          wrong: 0,
          egeNumbers: new Set(),
        };
        kesStatsMap.set(label, entry);
      }
      entry.attempts += 1;
      if (ev.correct) entry.correct += 1;
      else entry.wrong += 1;
      if (ev.egeNumber) entry.egeNumbers.add(ev.egeNumber);
    }
  }

  const weakKesTopics = Array.from(kesStatsMap.values())
    .map((entry) => {
      const accuracy = entry.attempts > 0 ? Math.round((entry.correct / entry.attempts) * 100) : 0;
      const errorImpact = Number(
        (entry.wrong * (1 + (100 - accuracy) / 100) + (accuracy < 75 ? 0.5 : 0)).toFixed(2)
      );
      return {
        code: entry.code,
        theme: entry.theme,
        attempts: entry.attempts,
        correct: entry.correct,
        wrong: entry.wrong,
        accuracy,
        errorImpact,
        egeNumbers: Array.from(entry.egeNumbers).sort((a, b) => a - b),
      };
    })
    .filter((item) => item.wrong > 0 || item.accuracy < 85)
    .sort((a, b) => {
      if (b.errorImpact !== a.errorImpact) return b.errorImpact - a.errorImpact;
      if (b.wrong !== a.wrong) return b.wrong - a.wrong;
      return a.accuracy - b.accuracy;
    })
    .slice(0, 12);

  // 3. Прогноз балла ЕГЭ и главные точки роста
  let projectedPrimaryFloat = 0;
  let totalStudiedAttempts = 0;
  let totalStudiedCorrect = 0;
  let studiedWeightSum = 0;
  for (const m of masteryByNumber) {
    if (m.attempts > 0) {
      projectedPrimaryFloat += m.egePrimaryWeight * (m.masteryScore / 100);
      totalStudiedAttempts += m.attempts;
      totalStudiedCorrect += m.correct;
      studiedWeightSum += m.egePrimaryWeight;
    }
  }
  const projectedPrimary = Math.round(Math.max(0, Math.min(50, projectedPrimaryFloat)));
  const projectedSecondary = primaryToTestScore(projectedPrimary);
  const gapToTarget = Math.max(0, targetScore - projectedSecondary);

  const studiedNumbersCount = testedNumbersCount;
  const forecastConfidence =
    studiedNumbersCount === 0
      ? 'none'
      : studiedNumbersCount <= 4
        ? 'low'
        : studiedNumbersCount <= 14
          ? 'medium'
          : 'high';

  const studiedAccuracyPct =
    totalStudiedAttempts > 0 ? Math.round((totalStudiedCorrect / totalStudiedAttempts) * 100) : null;

  const confirmedPrimaryScore = projectedPrimary;
  const confirmedSecondaryScore = projectedSecondary;

  let estimatedPrimaryScore = 0;
  let estimatedSecondaryScore = 0;
  if (studiedNumbersCount > 0) {
    const priorRate = 0.62;
    const priorStrength = 3;
    const smoothedRate =
      (totalStudiedCorrect + priorRate * priorStrength) / (totalStudiedAttempts + priorStrength);
    const unstudiedWeight = Math.max(0, 50 - studiedWeightSum);
    const estimatedPrimaryFloat = projectedPrimaryFloat + unstudiedWeight * smoothedRate;
    estimatedPrimaryScore = Math.round(Math.max(0, Math.min(50, estimatedPrimaryFloat)));
    estimatedSecondaryScore = primaryToTestScore(estimatedPrimaryScore);
  }
  const estimatedGapToTarget = Math.max(0, targetScore - estimatedSecondaryScore);

  const forecastLabel =
    forecastConfidence === 'none'
      ? 'Решите несколько заданий или пройдите диагностику для расчёта прогноза'
      : forecastConfidence === 'low'
        ? `Предварительно по ${studiedNumbersCount} из 27 тем (точность ${studiedAccuracyPct ?? 0}%). Пройдите диагностику для точного прогноза`
        : forecastConfidence === 'medium'
          ? `Прогноз по ${studiedNumbersCount} из 27 тем (точность ${studiedAccuracyPct ?? 0}%) — точность оценки средняя`
          : `Высокая точность прогноза (охвачено ${studiedNumbersCount} из 27 тем)`;

  const topScoreBoosters = masteryByNumber
    .filter((m) => m.statusTier !== 'mastered')
    .map((m) => {
      const currentExpected = m.attempts > 0 ? m.egePrimaryWeight * (m.masteryScore / 100) : 0;
      const potentialPrimaryGain = Number(Math.max(0, m.egePrimaryWeight - currentExpected).toFixed(2));
      const secondaryAfterBoost = primaryToTestScore(
        Math.min(50, Math.round(projectedPrimaryFloat + potentialPrimaryGain))
      );
      const estimatedSecondaryGain = Math.max(1, secondaryAfterBoost - projectedSecondary);
      return {
        egeNumber: m.egeNumber,
        shortTitle: m.shortTitle,
        statusTier: m.statusTier,
        priorityScore: m.priorityScore,
        potentialPrimaryGain,
        estimatedSecondaryGain,
        egePrimaryWeight: m.egePrimaryWeight,
      };
    })
    .sort((a, b) => {
      const scoreA = a.priorityScore * 0.65 + Math.min(5, a.potentialPrimaryGain) * 8;
      const scoreB = b.priorityScore * 0.65 + Math.min(5, b.potentialPrimaryGain) * 8;
      return scoreB - scoreA;
    })
    .slice(0, 5);

  // 4. Приоритизированные рекомендации с понятными объяснениями на русском языке
  const recommendations = [];
  const rankedNumbers = [...masteryByNumber]
    .filter((m) => m.statusTier !== 'mastered')
    .sort((a, b) => b.priorityScore - a.priorityScore || a.egeNumber - b.egeNumber);

  for (const m of rankedNumbers.slice(0, 6)) {
    let reason = '';
    if (m.statusTier === 'critical') {
      if (m.consecutiveWrong >= 2) {
        reason = `Точность ${m.accuracy}% (${m.consecutiveWrong} ${pluralRu(m.consecutiveWrong, 'ошибка', 'ошибки', 'ошибок')} подряд) — стоит отработать правило перед переходом дальше`;
      } else if (m.activeMistakes > 0) {
        reason = `Точность ${m.accuracy}% (${m.activeMistakes} ${pluralRu(m.activeMistakes, 'неотработанная ошибка', 'неотработанные ошибки', 'неотработанных ошибок')}) — разберите типовые ловушки этого задания`;
      } else {
        reason = `Точность ${m.accuracy}% — низкий результат, тема даёт быстрый прирост баллов при отработке`;
      }
    } else if (m.statusTier === 'untested') {
      reason = `Ещё не диагностировано · даёт до ${m.egePrimaryWeight} ${pluralRu(m.egePrimaryWeight, 'первичного балла', 'первичных баллов', 'первичных баллов')}`;
    } else if (m.daysSinceLastPractice !== null && m.daysSinceLastPractice >= 10) {
      reason = `Давно не повторяли (${m.daysSinceLastPractice} ${pluralRu(m.daysSinceLastPractice, 'день', 'дня', 'дней')}) — закрепите, чтобы не забыть`;
    } else if (m.attempts < 3) {
      reason = `Пока решено мало заданий (${m.attempts}) — нужно ещё немного практики для уверенного уровня`;
    } else {
      reason = `Точность ${m.accuracy}% — закрепите сложные случаи, чтобы выйти на уверенный уровень (≥85%)`;
    }

    recommendations.push({
      id: `ege-${m.egeNumber}`,
      type: 'ege_number',
      egeNumber: m.egeNumber,
      kesTheme: null,
      title: `Задание №${m.egeNumber} — ${m.shortTitle}`,
      statusTier: m.statusTier,
      statusLabel: m.statusLabel,
      priorityScore: m.priorityScore,
      accuracy: m.accuracy,
      masteryScore: m.masteryScore,
      activeMistakes: m.activeMistakes,
      daysSinceLastPractice: m.daysSinceLastPractice,
      maxScore: m.egePrimaryWeight,
      reason,
      action: {
        kind: m.egeNumber === 27 ? 'filter_bank' : 'smart_drill',
        egeNumbers: [m.egeNumber],
        label: 'Отработать тему',
      },
    });
  }

  // Добавляем топ-2 слабые подтемы КЭС, если есть реальные ошибки по КЭС
  for (const kes of weakKesTopics.slice(0, 2)) {
    if (kes.wrong <= 0) continue;
    recommendations.push({
      id: `kes-${kes.code}`,
      type: 'kes_topic',
      egeNumber: kes.egeNumbers[0] ?? null,
      kesTheme: kes.theme,
      title: `КЭС: ${kes.theme}`,
      statusTier: kes.accuracy < 60 ? 'critical' : 'needs_work',
      statusLabel: kes.accuracy < 60 ? STATUS_TIER_LABELS.critical : STATUS_TIER_LABELS.needs_work,
      priorityScore: Math.min(95, Math.round(55 + kes.errorImpact * 8)),
      accuracy: kes.accuracy,
      masteryScore: kes.accuracy,
      activeMistakes: kes.wrong,
      daysSinceLastPractice: null,
      maxScore: 1,
      reason: `Точность ${kes.accuracy}% (${kes.wrong} ${pluralRu(kes.wrong, 'ошибка', 'ошибки', 'ошибок')} из ${kes.attempts} попыток) — частые ошибки в этом правиле`,
      action: {
        kind: 'smart_drill',
        theme: kes.theme,
        egeNumbers: kes.egeNumbers,
        label: 'Отработать тему',
      },
    });
  }

  const activity = computeActivitySummary(progress, dailyGoal, nowDate);

  // Определяем, нужна ли стартовая диагностика
  const needsDiagnostic = totalSolvedUnique < 10 || testedNumbersCount < 5;
  const recommendedMode = needsDiagnostic ? 'diagnostic' : 'optimal';

  // Обратный отсчёт до даты экзамена
  let daysUntilExam = null;
  if (examDate) {
    const targetMs = new Date(`${examDate}T00:00:00Z`).getTime();
    const todayUtcMs = Date.UTC(
      nowDate.getUTCFullYear(),
      nowDate.getUTCMonth(),
      nowDate.getUTCDate()
    );
    if (!Number.isNaN(targetMs)) {
      daysUntilExam = Math.ceil((targetMs - todayUtcMs) / DAY_MS);
    }
  }

  return {
    evaluatedAt: nowDate.toISOString(),
    needsDiagnostic,
    recommendedMode,
    overview: {
      totalSolvedUnique,
      testedNumbersCount,
      masteredCount,
      needsWorkCount,
      criticalCount,
      untestedCount,
      activeMistakesTotal: masteryByNumber.reduce((sum, m) => sum + m.activeMistakes, 0),
    },
    forecast: {
      projectedPrimary,
      maxPrimary: 50,
      projectedSecondary,
      targetScore,
      gapToTarget,
      examDate,
      daysUntilExam,
      topScoreBoosters,
      studiedNumbersCount,
      forecastConfidence,
      studiedAccuracyPct,
      confirmedPrimaryScore,
      confirmedSecondaryScore,
      estimatedPrimaryScore,
      estimatedSecondaryScore,
      estimatedGapToTarget,
      forecastLabel,
    },
    activity,
    masteryByNumber,
    weakKesTopics,
    recommendations,
  };
}

/**
 * Подбирает оптимальный персональный набор заданий для умной тренировки.
 *
 * @param {Array<any>} allTasks - массив заданий из TaskStore
 * @param {unknown} rawProgress - прогресс пользователя
 * @param {{
 *   mode?: 'optimal' | 'diagnostic' | 'weak_spots' | 'spaced_review',
 *   count?: number,
 *   egeNumbers?: number[],
 *   theme?: string,
 *   now?: Date | string,
 *   seed?: number,
 *   targetScore?: number,
 *   dailyGoal?: number
 * }} [options]
 */
export function selectSmartSessionTasks(allTasks, rawProgress, options = {}) {
  const progress = normalizeProgressV2(rawProgress);
  const nowDate = options.now instanceof Date ? options.now : new Date(options.now || Date.now());
  const todayKey = toDateKey(nowDate);
  const seed = Number(options.seed) || Math.floor(nowDate.getTime() / 60000);
  const count = clampInt(options.count, 5, 25, 12);
  const mode = ['optimal', 'diagnostic', 'weak_spots', 'spaced_review'].includes(options.mode)
    ? options.mode
    : 'optimal';

  // Строим индекс для evaluateLearningState
  const taskMap = new Map();
  for (const t of allTasks || []) {
    if (t && t.fipiId) taskMap.set(t.fipiId.toUpperCase(), t);
  }
  const learningState = evaluateLearningState(progress, {
    now: nowDate,
    taskIndex: taskMap,
    targetScore: options.targetScore,
    dailyGoal: options.dailyGoal,
  });

  // Автопроверяемые задания (кроме сочинения №27, если не запрошено явно)
  const requestedNumbers = Array.isArray(options.egeNumbers)
    ? options.egeNumbers.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 27)
    : [];
  const requestedTheme = typeof options.theme === 'string' ? options.theme.trim().toLowerCase() : '';
  const format22 =
    options.format22 === 'all' ||
    options.format22 === 'legacy_text' ||
    options.format22 === 'new_2027'
      ? options.format22
      : 'new_2027';

  let eligibleTasks = (allTasks || []).filter((t) => {
    if (!t || !t.fipiId) return false;
    if (requestedNumbers.length > 0 && !requestedNumbers.includes(t.egeNumber)) return false;
    if (requestedTheme) {
      const matchesTheme = (t.themes || []).some((th) =>
        String(th).toLowerCase().includes(requestedTheme)
      );
      if (!matchesTheme) return false;
    }
    // Если №27 явно не выбран, в умную автотренировку берём задания с автопроверкой (№1–26)
    if (requestedNumbers.length === 0 && t.answerType === 'extended') return false;
    return true;
  });

  if (eligibleTasks.length === 0 && (requestedNumbers.length > 0 || requestedTheme)) {
    // Откат на полный пул с автопроверкой, если по узкому фильтру пусто
    eligibleTasks = (allTasks || []).filter((t) => t && t.answerType !== 'extended');
  }

  // Для №22 по умолчанию предпочитаем актуальный формат ЕГЭ ('new_2027'), если такие задания есть в пуле
  if (format22 !== 'all') {
    const hasPreferred22 = eligibleTasks.some(
      (t) => t.egeNumber === 22 && t.taskFormat === format22
    );
    if (hasPreferred22) {
      eligibleTasks = eligibleTasks.filter(
        (t) => t.egeNumber !== 22 || t.taskFormat === format22
      );
    }
  }

  // Задания, уже верно решённые сегодня — избегаем их, пока есть другие
  const solvedCorrectToday = new Set();
  for (const [id, rec] of Object.entries(progress.tasks || {})) {
    if (isCorrectStatus(rec.status) && rec.lastCorrectAt && toDateKey(rec.lastCorrectAt) === todayKey) {
      solvedCorrectToday.add(id.toUpperCase());
    }
  }
  for (const ev of progress.attemptHistory || []) {
    if (ev.correct && toDateKey(ev.timestamp) === todayKey) {
      solvedCorrectToday.add(ev.fipiId.toUpperCase());
    }
  }

  const pickedIds = new Set();
  const selected = [];

  const isFreshEnough = (task, allowSolvedToday) =>
    !pickedIds.has(task.fipiId) && (allowSolvedToday || !solvedCorrectToday.has(task.fipiId));

  const sortCandidates = (list, salt) =>
    [...list].sort((a, b) => {
      // Сначала нерешённые или с ошибкой, потом давно решённые
      const recA = progress.tasks[a.fipiId];
      const recB = progress.tasks[b.fipiId];
      const rank = (rec) => {
        if (!rec || rec.status === 'unsolved') return 0;
        if (isWrongStatus(rec.status)) return -1;
        return 1;
      };
      const ra = rank(recA);
      const rb = rank(recB);
      if (ra !== rb) return ra - rb;
      return seededHash(a.fipiId, seed + salt) - seededHash(b.fipiId, seed + salt);
    });

  const addTask = (task, bucket, reasonBadge, reasonDetail) => {
    if (!task || pickedIds.has(task.fipiId) || selected.length >= count) return false;
    pickedIds.add(task.fipiId);
    selected.push({
      task,
      bucket,
      reasonBadge,
      reasonDetail,
    });
    return true;
  };

  // Прицельная отработка выбранной темы / номера ЕГЭ
  if (requestedNumbers.length > 0 || requestedTheme) {
    const labelSuffix = requestedTheme
      ? 'Выбранная тема КЭС'
      : requestedNumbers.length === 1
        ? `Отработка • №${requestedNumbers[0]}`
        : `Выбранные темы (${requestedNumbers.join(', ')})`;

    for (const allowSolvedToday of [false, true]) {
      if (selected.length >= count) break;
      const pool = sortCandidates(
        eligibleTasks.filter((t) => isFreshEnough(t, allowSolvedToday)),
        11
      );
      for (const task of pool) {
        if (selected.length >= count) break;
        const rec = progress.tasks[task.fipiId];
        const isMistake = rec && isWrongStatus(rec.status);
        addTask(
          task,
          isMistake ? 'mistake' : 'targeted',
          isMistake ? `Повторение ошибки • №${task.egeNumber || '?'}` : labelSuffix,
          isMistake
            ? 'Ранее в этом задании была допущена ошибка — закрепите правильный ответ.'
            : 'Прицельная тренировка по выбранной вами теме.'
        );
      }
    }

    return {
      mode: 'weak_spots',
      title: requestedTheme
        ? `Отработка темы КЭС`
        : requestedNumbers.length === 1
          ? `Отработка задания №${requestedNumbers[0]}`
          : `Тематическая отработка`,
      description: 'Фокусная тренировка с приоритетом на нерешённые задания и прошлые ошибки.',
      items: selected,
      learningState,
    };
  }

  const masteryMap = new Map(learningState.masteryByNumber.map((m) => [m.egeNumber, m]));

  // Вспомогательные пулы по номерам ЕГЭ
  const tasksByNum = new Map();
  for (const t of eligibleTasks) {
    if (!t.egeNumber) continue;
    if (!tasksByNum.has(t.egeNumber)) tasksByNum.set(t.egeNumber, []);
    tasksByNum.get(t.egeNumber).push(t);
  }

  // РЕЖИМ 1: Стартовая диагностика (разнообразные блоки, упор на непроверенные номера)
  if (mode === 'diagnostic') {
    const diagnosticOrder = [
      8, 22, 9, 12, 13, 15, 16, 17, 20, 4, 5, 7, 1, 2, 10, 11, 14, 18, 19, 21, 3, 6, 23, 24, 25, 26,
    ];
    // Сначала ставим непроверенные номера из списка диагностики
    const prioritizedOrder = [
      ...diagnosticOrder.filter((n) => masteryMap.get(n)?.statusTier === 'untested'),
      ...diagnosticOrder.filter((n) => masteryMap.get(n)?.statusTier !== 'untested'),
    ];

    for (const allowSolvedToday of [false, true]) {
      for (const num of prioritizedOrder) {
        if (selected.length >= count) break;
        const pool = sortCandidates(
          (tasksByNum.get(num) || []).filter((t) => isFreshEnough(t, allowSolvedToday)),
          num * 31
        );
        if (pool.length > 0) {
          const meta = EGE_META_BY_NUMBER[num];
          addTask(
            pool[0],
            'diagnostic',
            `Диагностика • №${num}`,
            meta
              ? `Проверка базового уровня по теме «${meta.shortTitle}».`
              : 'Диагностическое задание для карты владения темами.'
          );
        }
      }
    }

    return {
      mode: 'diagnostic',
      title: 'Стартовая диагностика',
      description:
        'Подборка разноплановых заданий из ключевых блоков ЕГЭ, чтобы быстро определить ваши сильные и слабые стороны.',
      items: selected,
      learningState,
    };
  }

  // РЕЖИМ 2: Интервальное повторение (активные ошибки + давно не повторявшиеся темы)
  if (mode === 'spaced_review') {
    const activeMistakeTasks = sortCandidates(
      eligibleTasks.filter((t) => {
        const rec = progress.tasks[t.fipiId];
        return rec && isWrongStatus(rec.status) && isFreshEnough(t, false);
      }),
      71
    );

    for (const task of activeMistakeTasks) {
      if (selected.length >= Math.ceil(count * 0.6)) break;
      addTask(
        task,
        'mistake',
        `Повторение ошибки • №${task.egeNumber || '?'}`,
        'В этом задании ранее была ошибка — проверьте, запомнилось ли правило.'
      );
    }

    const staleNumbers = [...learningState.masteryByNumber]
      .filter((m) => m.egeNumber !== 27 && m.attempts > 0)
      .sort((a, b) => (b.daysSinceLastPractice ?? 0) - (a.daysSinceLastPractice ?? 0))
      .map((m) => m.egeNumber);

    for (const allowSolvedToday of [false, true]) {
      for (const num of staleNumbers) {
        if (selected.length >= count) break;
        const days = masteryMap.get(num)?.daysSinceLastPractice ?? 0;
        const pool = sortCandidates(
          (tasksByNum.get(num) || []).filter((t) => isFreshEnough(t, allowSolvedToday)),
          num * 43
        );
        if (pool.length > 0) {
          addTask(
            pool[0],
            'spaced_review',
            `Интервальное повторение • №${num}`,
            days >= 7
              ? `Не повторяли ${days} ${pluralRu(days, 'день', 'дня', 'дней')} — освежите навык.`
              : 'Закрепление ранее пройденной темы.'
          );
        }
      }
    }

    // Добираем до count, если история ещё короткая
    for (const allowSolvedToday of [false, true]) {
      if (selected.length >= count) break;
      const fallbackPool = sortCandidates(
        eligibleTasks.filter((t) => isFreshEnough(t, allowSolvedToday)),
        97
      );
      for (const task of fallbackPool) {
        if (selected.length >= count) break;
        addTask(
          task,
          'reinforcement',
          `Закрепление • №${task.egeNumber || '?'}`,
          'Дополнительная практика для поддержания тонуса.'
        );
      }
    }

    return {
      mode: 'spaced_review',
      title: 'Интервальное повторение',
      description: 'Акцент на прошлые ошибки и темы, которые вы давно не повторяли.',
      items: selected,
      learningState,
    };
  }

  // РЕЖИМ 3: Удар по слабым местам
  if (mode === 'weak_spots') {
    const weakNumbers = [...learningState.masteryByNumber]
      .filter((m) => m.egeNumber !== 27 && (m.statusTier === 'critical' || m.statusTier === 'needs_work'))
      .sort((a, b) => b.priorityScore - a.priorityScore)
      .map((m) => m.egeNumber);

    const activeMistakes = sortCandidates(
      eligibleTasks.filter((t) => {
        const rec = progress.tasks[t.fipiId];
        return rec && isWrongStatus(rec.status) && isFreshEnough(t, false);
      }),
      53
    );

    for (const task of activeMistakes) {
      if (selected.length >= Math.ceil(count * 0.5)) break;
      addTask(
        task,
        'mistake',
        `Повторение ошибки • №${task.egeNumber || '?'}`,
        'Неотработанная ошибка — исправьте её, чтобы закрыть пробел.'
      );
    }

    const targetNums =
      weakNumbers.length > 0
        ? weakNumbers
        : [...learningState.masteryByNumber]
            .filter((m) => m.egeNumber !== 27)
            .sort((a, b) => b.priorityScore - a.priorityScore)
            .slice(0, 6)
            .map((m) => m.egeNumber);

    for (const allowSolvedToday of [false, true]) {
      let round = 0;
      while (selected.length < count && round < 4) {
        round++;
        let addedInRound = false;
        for (const num of targetNums) {
          if (selected.length >= count) break;
          const m = masteryMap.get(num);
          const pool = sortCandidates(
            (tasksByNum.get(num) || []).filter((t) => isFreshEnough(t, allowSolvedToday)),
            num * 19 + round * 7
          );
          if (pool.length > 0) {
            addedInRound = addTask(
              pool[0],
              'critical',
              `Слабая тема • №${num}`,
              m?.accuracy !== null && m?.accuracy !== undefined
                ? `Текущая точность по №${num} — ${m.accuracy}%. Отработка поможет быстро поднять балл.`
                : `Приоритетная тема ЕГЭ №${num}.`
            );
          }
        }
        if (!addedInRound) break;
      }
    }

    return {
      mode: 'weak_spots',
      title: 'Удар по слабым местам',
      description: 'Концентрированная тренировка по заданиям с самой низкой точностью и активными ошибками.',
      items: selected,
      learningState,
    };
  }

  // РЕЖИМ 4: Оптимальная тренировка (~50% critical & ошибки, ~30% needs_work/untested, ~20% закрепление)
  const quotaCritical = Math.round(count * 0.5);
  const quotaMid = Math.round(count * 0.3);

  const criticalNumbers = learningState.masteryByNumber
    .filter((m) => m.egeNumber !== 27 && m.statusTier === 'critical')
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .map((m) => m.egeNumber);

  const midNumbers = learningState.masteryByNumber
    .filter((m) => m.egeNumber !== 27 && (m.statusTier === 'needs_work' || m.statusTier === 'untested'))
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .map((m) => m.egeNumber);

  const reinforceNumbers = learningState.masteryByNumber
    .filter((m) => m.egeNumber !== 27 && m.statusTier === 'mastered')
    .sort((a, b) => (b.daysSinceLastPractice ?? 0) - (a.daysSinceLastPractice ?? 0))
    .map((m) => m.egeNumber);

  // Корзина 1 (~50%): активные ошибки + критичные номера
  const activeMistakes = sortCandidates(
    eligibleTasks.filter((t) => {
      const rec = progress.tasks[t.fipiId];
      return rec && isWrongStatus(rec.status) && isFreshEnough(t, false);
    }),
    101
  );
  for (const task of activeMistakes) {
    if (selected.length >= quotaCritical) break;
    addTask(
      task,
      'critical',
      `Повторение ошибки • №${task.egeNumber || '?'}`,
      'Возвращаем задание, в котором ранее была ошибка (интервальное повторение).'
    );
  }

  let critRound = 0;
  while (selected.length < quotaCritical && criticalNumbers.length > 0 && critRound < 3) {
    critRound++;
    let added = false;
    for (const num of criticalNumbers) {
      if (selected.length >= quotaCritical) break;
      const m = masteryMap.get(num);
      const pool = sortCandidates(
        (tasksByNum.get(num) || []).filter((t) => isFreshEnough(t, false)),
        num * 23 + critRound * 13
      );
      if (pool.length > 0) {
        added = addTask(
          pool[0],
          'critical',
          `Слабая тема • №${num}`,
          m?.accuracy !== null && m?.accuracy !== undefined
            ? `Точность по №${num} составляет ${m.accuracy}% — эта тема сейчас в приоритете.`
            : `Критически важная тема ЕГЭ №${num}.`
        );
      }
    }
    if (!added) break;
  }

  // Корзина 2 (~30%): needs_work и высокоприоритетные untested
  const targetAfterMid = Math.min(count, selected.length + quotaMid);
  let midRound = 0;
  while (selected.length < targetAfterMid && midNumbers.length > 0 && midRound < 3) {
    midRound++;
    let added = false;
    for (const num of midNumbers) {
      if (selected.length >= targetAfterMid) break;
      const m = masteryMap.get(num);
      const pool = sortCandidates(
        (tasksByNum.get(num) || []).filter((t) => isFreshEnough(t, false)),
        num * 29 + midRound * 11
      );
      if (pool.length > 0) {
        const isUntested = m?.statusTier === 'untested';
        added = addTask(
          pool[0],
          'mid',
          isUntested ? `Новая тема • №${num}` : `Закрепление • №${num}`,
          isUntested
            ? `Вы ещё не решали №${num} — проверка даст до ${m?.egePrimaryWeight || 1} перв. б.`
            : `Тема №${num} близка к уверенному уровню — закрепите результат.`
        );
      }
    }
    if (!added) break;
  }

  // Корзина 3 (~20%): свежее повторение уверенных тем и добивка до нужного количества
  const reinforceOrder = [...reinforceNumbers, ...midNumbers, ...criticalNumbers];
  for (const allowSolvedToday of [false, true]) {
    if (selected.length >= count) break;
    for (const num of reinforceOrder) {
      if (selected.length >= count) break;
      const pool = sortCandidates(
        (tasksByNum.get(num) || []).filter((t) => isFreshEnough(t, allowSolvedToday)),
        num * 37
      );
      if (pool.length > 0) {
        const m = masteryMap.get(num);
        addTask(
          pool[0],
          'reinforcement',
          m?.statusTier === 'mastered'
            ? `Поддержка навыка • №${num}`
            : m?.statusTier === 'critical'
              ? `Слабая тема • №${num}`
              : `Закрепление • №${num}`,
          m?.statusTier === 'mastered'
            ? 'Короткая проверка уверенной темы, чтобы навык не забывался.'
            : 'Сбалансированная практика для стабильного роста балла ЕГЭ.'
        );
      }
    }

    // Финальная страховка из любых оставшихся заданий
    if (selected.length < count) {
      const rest = sortCandidates(
        eligibleTasks.filter((t) => isFreshEnough(t, allowSolvedToday)),
        409
      );
      for (const task of rest) {
        if (selected.length >= count) break;
        addTask(
          task,
          'reinforcement',
          `Тренировка • №${task.egeNumber || '?'}`,
          'Дополнительное задание из открытого банка ФИПИ.'
        );
      }
    }
  }

  return {
    mode: 'optimal',
    title: 'Оптимальная тренировка',
    description:
      'Сбалансированный набор: ~50% слабые темы и ошибки, ~30% темы на закреплении, ~20% поддержание уверенных навыков.',
    items: selected,
    learningState,
  };
}
