import { describe, it, expect } from 'vitest';
import {
  evaluateLearningState,
  selectSmartSessionTasks,
} from '../shared/adaptiveEngine.js';

function makeMockTasks() {
  const tasks = [];
  for (let num = 1; num <= 26; num++) {
    for (let k = 1; k <= 4; k++) {
      const fipiId = `T${String(num).padStart(2, '0')}_${k}`;
      tasks.push({
        id: fipiId,
        fipiId,
        egeNumber: num,
        egeTitle: `Задание ${num}`,
        kesCodes: [`3.${num}`],
        themes: [`3.${num} Тема КЭС для №${num}`],
        answerType: 'short',
        html: `<p>Условие ${fipiId}</p>`,
        options: [],
        matchingSlots: [],
        sourceTextHtml: null,
        hasSourceText: false,
        plainTextPreview: `Условие ${fipiId}`,
        canAutoCheck: true,
        hasCachedAnswer: false,
      });
    }
  }
  tasks.push({
    id: 'T27_1',
    fipiId: 'T27_1',
    egeNumber: 27,
    egeTitle: 'Сочинение',
    kesCodes: ['1.4'],
    themes: ['1.4 Сочинение'],
    answerType: 'extended',
    html: '<p>Сочинение</p>',
    options: [],
    matchingSlots: [],
    sourceTextHtml: '<p>Текст</p>',
    hasSourceText: true,
    plainTextPreview: 'Сочинение',
    canAutoCheck: false,
    hasCachedAnswer: false,
  });
  return tasks;
}

describe('adaptiveEngine — оценка владения, прогноз балла и подбор умной тренировки', () => {
  const NOW = new Date('2026-12-06T15:00:00.000Z');

  it('рекомендует стартовую диагностику для нового пользователя и корректно считает нулевой прогноз', () => {
    const state = evaluateLearningState({}, { now: NOW, targetScore: 85, dailyGoal: 15 });

    expect(state.needsDiagnostic).toBe(true);
    expect(state.recommendedMode).toBe('diagnostic');
    expect(state.overview.totalSolvedUnique).toBe(0);
    expect(state.overview.untestedCount).toBe(27);
    expect(state.forecast.projectedPrimary).toBe(0);
    expect(state.forecast.projectedSecondary).toBe(0);
    expect(state.forecast.gapToTarget).toBe(85);
    expect(state.forecast.topScoreBoosters.length).toBeGreaterThanOrEqual(3);
    expect(state.recommendations.length).toBeGreaterThan(0);

    // Диагностическая сессия покрывает разнообразные номера ЕГЭ
    const tasks = makeMockTasks();
    const diag = selectSmartSessionTasks(tasks, {}, { mode: 'diagnostic', count: 12, now: NOW, seed: 42 });
    expect(diag.mode).toBe('diagnostic');
    expect(diag.items).toHaveLength(12);
    const uniqueNums = new Set(diag.items.map((i) => i.task.egeNumber));
    expect(uniqueNums.size).toBe(12);
    expect(diag.items[0].reasonBadge).toContain('Диагностика');
  });

  it('правильно классифицирует statusTier: critical, needs_work, untested и mastered с учётом уверенности и забывания', () => {
    const progress = {
      schemaVersion: 2,
      tasks: {
        // №9: 5 верных попыток сегодня -> mastered
        T09_1: { fipiId: 'T09_1', egeNumber: 9, status: 'correct', updatedAt: '2026-12-06T10:00:00.000Z' },
        T09_2: { fipiId: 'T09_2', egeNumber: 9, status: 'correct', updatedAt: '2026-12-06T10:05:00.000Z' },
        T09_3: { fipiId: 'T09_3', egeNumber: 9, status: 'correct', updatedAt: '2026-12-06T10:10:00.000Z' },
        // №10: всего 1 верная попытка -> мало для mastered -> needs_work
        T10_1: { fipiId: 'T10_1', egeNumber: 10, status: 'correct', updatedAt: '2026-12-06T10:00:00.000Z' },
        // №11: 4 верных попытки, но 15 дней назад -> затухание свежести -> needs_work
        T11_1: { fipiId: 'T11_1', egeNumber: 11, status: 'correct', updatedAt: '2026-11-20T10:00:00.000Z' },
        // №12: 3 ошибки подряд -> critical
        T12_1: { fipiId: 'T12_1', egeNumber: 12, status: 'wrong', updatedAt: '2026-12-05T10:00:00.000Z' },
        T12_2: { fipiId: 'T12_2', egeNumber: 12, status: 'wrong', updatedAt: '2026-12-05T10:05:00.000Z' },
      },
      attemptHistory: [
        { fipiId: 'T09_1', egeNumber: 9, kesCodes: ['3.9'], themes: ['3.9 Корни'], correct: true, timestamp: '2026-12-06T10:00:00.000Z', source: 'bank' },
        { fipiId: 'T09_2', egeNumber: 9, kesCodes: ['3.9'], themes: ['3.9 Корни'], correct: true, timestamp: '2026-12-06T10:05:00.000Z', source: 'bank' },
        { fipiId: 'T09_3', egeNumber: 9, kesCodes: ['3.9'], themes: ['3.9 Корни'], correct: true, timestamp: '2026-12-06T10:10:00.000Z', source: 'bank' },
        { fipiId: 'T09_4', egeNumber: 9, kesCodes: ['3.9'], themes: ['3.9 Корни'], correct: true, timestamp: '2026-12-06T10:15:00.000Z', source: 'bank' },
        { fipiId: 'T10_1', egeNumber: 10, kesCodes: ['3.10'], themes: ['3.10 Приставки'], correct: true, timestamp: '2026-12-06T10:00:00.000Z', source: 'bank' },
        { fipiId: 'T11_1', egeNumber: 11, kesCodes: ['3.11'], themes: ['3.11 Суффиксы'], correct: true, timestamp: '2026-11-20T10:00:00.000Z', source: 'bank' },
        { fipiId: 'T11_2', egeNumber: 11, kesCodes: ['3.11'], themes: ['3.11 Суффиксы'], correct: true, timestamp: '2026-11-20T10:02:00.000Z', source: 'bank' },
        { fipiId: 'T11_3', egeNumber: 11, kesCodes: ['3.11'], themes: ['3.11 Суффиксы'], correct: true, timestamp: '2026-11-20T10:05:00.000Z', source: 'bank' },
        { fipiId: 'T11_4', egeNumber: 11, kesCodes: ['3.11'], themes: ['3.11 Суффиксы'], correct: true, timestamp: '2026-11-20T10:08:00.000Z', source: 'bank' },
        { fipiId: 'T12_1', egeNumber: 12, kesCodes: ['3.12'], themes: ['3.12 Спряжение глаголов'], correct: false, timestamp: '2026-12-05T10:00:00.000Z', source: 'bank' },
        { fipiId: 'T12_2', egeNumber: 12, kesCodes: ['3.12'], themes: ['3.12 Спряжение глаголов'], correct: false, timestamp: '2026-12-05T10:05:00.000Z', source: 'bank' },
        { fipiId: 'T12_3', egeNumber: 12, kesCodes: ['3.12'], themes: ['3.12 Спряжение глаголов'], correct: false, timestamp: '2026-12-05T10:10:00.000Z', source: 'bank' },
      ],
    };

    const state = evaluateLearningState(progress, { now: NOW, targetScore: 90 });
    const byNum = Object.fromEntries(state.masteryByNumber.map((m) => [m.egeNumber, m]));

    expect(byNum[9].statusTier).toBe('mastered');
    expect(byNum[9].masteryScore).toBeGreaterThanOrEqual(85);

    expect(byNum[10].statusTier).toBe('needs_work');
    expect(byNum[10].masteryScore).toBeLessThan(85);

    expect(byNum[11].statusTier).toBe('needs_work');
    expect(byNum[11].daysSinceLastPractice).toBe(16);
    expect(byNum[11].masteryScore).toBeLessThan(byNum[9].masteryScore);

    expect(byNum[12].statusTier).toBe('critical');
    expect(byNum[12].consecutiveWrong).toBe(3);
    expect(byNum[12].priorityScore).toBeGreaterThan(byNum[10].priorityScore);

    expect(byNum[1].statusTier).toBe('untested');
    expect(byNum[1].masteryScore).toBe(0);

    // Слабые КЭС-темы ранжируются по влиянию ошибок
    expect(state.weakKesTopics[0].theme).toBe('3.12 Спряжение глаголов');
    expect(state.weakKesTopics[0].wrong).toBe(3);
    expect(state.weakKesTopics[0].accuracy).toBe(0);

    // Первая рекомендация — критичная №12
    expect(state.recommendations[0].egeNumber).toBe(12);
    expect(state.recommendations[0].reason).toContain('подряд');
  });

  it('рассчитывает реалистичный прогноз ЕГЭ и дни до экзамена', () => {
    const attemptHistory = [];
    const tasks = {};
    // Полное владение по всем 27 номерам (по 5 верных попыток на каждый)
    for (let num = 1; num <= 27; num++) {
      for (let k = 1; k <= 5; k++) {
        const id = `M${num}_${k}`;
        tasks[id] = { fipiId: id, egeNumber: num, status: 'correct', updatedAt: '2026-12-06T12:00:00.000Z' };
        attemptHistory.push({
          fipiId: id,
          egeNumber: num,
          kesCodes: [],
          themes: [],
          correct: true,
          timestamp: '2026-12-06T12:00:00.000Z',
          source: 'bank',
        });
      }
    }

    const state = evaluateLearningState(
      { schemaVersion: 2, tasks, attemptHistory },
      { now: NOW, targetScore: 95, examDate: '2027-05-25' }
    );

    expect(state.needsDiagnostic).toBe(false);
    expect(state.forecast.projectedPrimary).toBe(50);
    expect(state.forecast.projectedSecondary).toBe(100);
    expect(state.forecast.gapToTarget).toBe(0);
    expect(state.forecast.daysUntilExam).toBeGreaterThan(150);
  });

  it('формирует оптимальную тренировку (~50% слабые/ошибки, ~30% закрепление, ~20% поддержка) и избегает решённых сегодня', () => {
    const tasks = makeMockTasks();
    const attemptHistory = [];
    const taskProgress = {};

    // Делаем №8 и №12 критичными (с ошибками вчера)
    for (const num of [8, 12]) {
      for (let k = 1; k <= 2; k++) {
        const id = `T${String(num).padStart(2, '0')}_${k}`;
        taskProgress[id] = {
          fipiId: id,
          egeNumber: num,
          status: 'wrong',
          lastAttemptAt: '2026-12-05T10:00:00.000Z',
          updatedAt: '2026-12-05T10:00:00.000Z',
        };
        attemptHistory.push({
          fipiId: id,
          egeNumber: num,
          kesCodes: [`3.${num}`],
          themes: [`3.${num} Тема`],
          correct: false,
          timestamp: '2026-12-05T10:00:00.000Z',
          source: 'bank',
        });
      }
    }

    // Делаем №9 решённым верно СЕГОДНЯ (задания T09_1..T09_3 должны избегаться)
    for (let k = 1; k <= 3; k++) {
      const id = `T09_${k}`;
      taskProgress[id] = {
        fipiId: id,
        egeNumber: 9,
        status: 'correct',
        lastAttemptAt: '2026-12-06T09:00:00.000Z',
        lastCorrectAt: '2026-12-06T09:00:00.000Z',
        updatedAt: '2026-12-06T09:00:00.000Z',
      };
      attemptHistory.push({
        fipiId: id,
        egeNumber: 9,
        kesCodes: ['3.9'],
        themes: ['3.9 Тема'],
        correct: true,
        timestamp: '2026-12-06T09:00:00.000Z',
        source: 'bank',
      });
    }

    // Делаем №4, №5, №6 в статусе needs_work (1 попытка)
    for (const num of [4, 5, 6]) {
      const id = `T${String(num).padStart(2, '0')}_1`;
      taskProgress[id] = {
        fipiId: id,
        egeNumber: num,
        status: 'correct',
        lastAttemptAt: '2026-12-04T10:00:00.000Z',
        lastCorrectAt: '2026-12-04T10:00:00.000Z',
        updatedAt: '2026-12-04T10:00:00.000Z',
      };
      attemptHistory.push({
        fipiId: id,
        egeNumber: num,
        kesCodes: [`3.${num}`],
        themes: [`3.${num} Тема`],
        correct: true,
        timestamp: '2026-12-04T10:00:00.000Z',
        source: 'bank',
      });
    }

    const session = selectSmartSessionTasks(
      tasks,
      { schemaVersion: 2, tasks: taskProgress, attemptHistory },
      { mode: 'optimal', count: 12, now: NOW, seed: 123 }
    );

    expect(session.items).toHaveLength(12);
    const criticalBucket = session.items.filter((i) => i.bucket === 'critical');
    const midBucket = session.items.filter((i) => i.bucket === 'mid');
    expect(criticalBucket.length).toBeGreaterThanOrEqual(5);
    expect(midBucket.length).toBeGreaterThanOrEqual(3);

    // Задания, уже верно решённые сегодня (T09_1..3), не попали в подборку
    const pickedIds = new Set(session.items.map((i) => i.task.fipiId));
    expect(pickedIds.has('T09_1')).toBe(false);
    expect(pickedIds.has('T09_2')).toBe(false);
    expect(pickedIds.has('T09_3')).toBe(false);
  });

  describe('умный прогноз балла ЕГЭ (Smart EGE Score Forecast)', () => {
    it('возвращает forecastConfidence="none" и нулевые оценки при отсутствии попыток', () => {
      const state = evaluateLearningState({}, { now: NOW, targetScore: 85 });

      expect(state.forecast.studiedNumbersCount).toBe(0);
      expect(state.forecast.forecastConfidence).toBe('none');
      expect(state.forecast.studiedAccuracyPct).toBeNull();
      expect(state.forecast.confirmedPrimaryScore).toBe(0);
      expect(state.forecast.confirmedSecondaryScore).toBe(0);
      expect(state.forecast.estimatedPrimaryScore).toBe(0);
      expect(state.forecast.estimatedSecondaryScore).toBe(0);
      expect(state.forecast.estimatedGapToTarget).toBe(85);
      expect(state.forecast.forecastLabel).toBe(
        'Решите несколько заданий или пройдите диагностику для расчёта прогноза'
      );
    });

    it('применяет байесовское сглаживание при 1 случайном верном ответе (не обещает 100 баллов)', () => {
      const progress = {
        schemaVersion: 2,
        tasks: {
          T09_1: { fipiId: 'T09_1', egeNumber: 9, status: 'correct', updatedAt: '2026-12-06T12:00:00.000Z' },
        },
        attemptHistory: [
          {
            fipiId: 'T09_1',
            egeNumber: 9,
            kesCodes: ['3.9'],
            themes: ['3.9 Корни'],
            correct: true,
            timestamp: '2026-12-06T12:00:00.000Z',
            source: 'bank',
          },
        ],
      };

      const state = evaluateLearningState(progress, { now: NOW, targetScore: 85 });

      expect(state.forecast.studiedNumbersCount).toBe(1);
      expect(state.forecast.forecastConfidence).toBe('low');
      expect(state.forecast.studiedAccuracyPct).toBe(100);
      expect(state.forecast.confirmedPrimaryScore).toBe(state.forecast.projectedPrimary);
      expect(state.forecast.confirmedSecondaryScore).toBe(state.forecast.projectedSecondary);
      expect(state.forecast.estimatedSecondaryScore).toBeGreaterThan(50);
      expect(state.forecast.estimatedSecondaryScore).toBeLessThan(85);
      expect(state.forecast.forecastLabel).toContain('1 из 27');
      expect(state.forecast.forecastLabel).toContain('100%');
    });

    it('выдаёт реалистичный прогноз для 2 тем с точностью 80% (№9 и №10, 4/5 каждая)', () => {
      const tasks = {};
      const attemptHistory = [];
      for (const num of [9, 10]) {
        for (let k = 1; k <= 5; k++) {
          const id = `T${num}_${k}`;
          const isCorrect = k <= 4;
          tasks[id] = {
            fipiId: id,
            egeNumber: num,
            status: isCorrect ? 'correct' : 'wrong',
            updatedAt: `2026-12-06T10:0${k}:00.000Z`,
          };
          attemptHistory.push({
            fipiId: id,
            egeNumber: num,
            kesCodes: [`3.${num}`],
            themes: [`3.${num} Тема`],
            correct: isCorrect,
            timestamp: `2026-12-06T10:0${k}:00.000Z`,
            source: 'bank',
          });
        }
      }

      const state = evaluateLearningState(
        { schemaVersion: 2, tasks, attemptHistory },
        { now: NOW, targetScore: 85 }
      );

      expect(state.forecast.studiedNumbersCount).toBe(2);
      expect(state.forecast.forecastConfidence).toBe('low');
      expect(state.forecast.studiedAccuracyPct).toBe(80);
      expect(state.forecast.confirmedPrimaryScore).toBe(state.forecast.projectedPrimary);
      expect(state.forecast.confirmedPrimaryScore).toBeGreaterThanOrEqual(1);
      expect(state.forecast.confirmedPrimaryScore).toBeLessThanOrEqual(2);
      expect(state.forecast.estimatedSecondaryScore).toBeGreaterThanOrEqual(70);
      expect(state.forecast.estimatedSecondaryScore).toBeLessThanOrEqual(85);
      expect(state.forecast.estimatedGapToTarget).toBe(
        Math.max(0, 85 - state.forecast.estimatedSecondaryScore)
      );
      expect(state.forecast.forecastLabel).toContain('2 из 27');
      expect(state.forecast.forecastLabel).toContain('80%');
    });

    it('возвращает forecastConfidence="medium" при изучении от 5 до 14 тем (7 тем)', () => {
      const tasks = {};
      const attemptHistory = [];
      for (let num = 1; num <= 7; num++) {
        const id = `M${num}_1`;
        tasks[id] = { fipiId: id, egeNumber: num, status: 'correct', updatedAt: '2026-12-06T12:00:00.000Z' };
        attemptHistory.push({
          fipiId: id,
          egeNumber: num,
          kesCodes: [],
          themes: [],
          correct: true,
          timestamp: '2026-12-06T12:00:00.000Z',
          source: 'bank',
        });
      }

      const state = evaluateLearningState(
        { schemaVersion: 2, tasks, attemptHistory },
        { now: NOW, targetScore: 90 }
      );

      expect(state.forecast.studiedNumbersCount).toBe(7);
      expect(state.forecast.forecastConfidence).toBe('medium');
      expect(state.forecast.studiedAccuracyPct).toBe(100);
      expect(state.forecast.forecastLabel).toContain('7 из 27');
      expect(state.forecast.forecastLabel).toContain('средняя');
    });

    it('возвращает forecastConfidence="high" при 15+ темах и сходится к 50/100 при полном освоении всех 27 тем', () => {
      const tasks16 = {};
      const history16 = [];
      for (let num = 1; num <= 16; num++) {
        const id = `H${num}_1`;
        tasks16[id] = { fipiId: id, egeNumber: num, status: 'correct', updatedAt: '2026-12-06T12:00:00.000Z' };
        history16.push({
          fipiId: id,
          egeNumber: num,
          kesCodes: [],
          themes: [],
          correct: true,
          timestamp: '2026-12-06T12:00:00.000Z',
          source: 'bank',
        });
      }

      const state16 = evaluateLearningState(
        { schemaVersion: 2, tasks: tasks16, attemptHistory: history16 },
        { now: NOW }
      );
      expect(state16.forecast.studiedNumbersCount).toBe(16);
      expect(state16.forecast.forecastConfidence).toBe('high');
      expect(state16.forecast.forecastLabel).toContain('16 из 27');

      // Все 27 тем полностью освоены (5/5 на каждую) -> 50/100
      const tasksAll = {};
      const historyAll = [];
      for (let num = 1; num <= 27; num++) {
        for (let k = 1; k <= 5; k++) {
          const id = `ALL_${num}_${k}`;
          tasksAll[id] = { fipiId: id, egeNumber: num, status: 'correct', updatedAt: '2026-12-06T12:00:00.000Z' };
          historyAll.push({
            fipiId: id,
            egeNumber: num,
            kesCodes: [],
            themes: [],
            correct: true,
            timestamp: '2026-12-06T12:00:00.000Z',
            source: 'bank',
          });
        }
      }

      const stateAll = evaluateLearningState(
        { schemaVersion: 2, tasks: tasksAll, attemptHistory: historyAll },
        { now: NOW, targetScore: 95 }
      );
      expect(stateAll.forecast.studiedNumbersCount).toBe(27);
      expect(stateAll.forecast.forecastConfidence).toBe('high');
      expect(stateAll.forecast.studiedAccuracyPct).toBe(100);
      expect(stateAll.forecast.confirmedPrimaryScore).toBe(50);
      expect(stateAll.forecast.confirmedSecondaryScore).toBe(100);
      expect(stateAll.forecast.estimatedPrimaryScore).toBe(50);
      expect(stateAll.forecast.estimatedSecondaryScore).toBe(100);
      expect(stateAll.forecast.estimatedGapToTarget).toBe(0);
      expect(stateAll.forecast.forecastLabel).toContain('27 из 27');
    });
  });
});
