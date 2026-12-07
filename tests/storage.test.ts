import { describe, it, expect } from 'vitest';
import {
  STORAGE_KEY,
  CURRENT_SCHEMA_VERSION,
  createDefaultProgress,
  migrateProgressData,
  mergeProgressData,
  loadProgress,
  saveProgress,
  exportProgressJson,
  parseImportedProgress,
} from '../client/src/lib/storage.ts';
import { primaryToTestScore } from '../client/src/lib/egeScoring.ts';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('storage — версионированное хранение и миграция прогресса (v1 -> schemaVersion: 2)', () => {
  it('возвращает корректное начальное состояние при пустом или битом localStorage', () => {
    const mem = createMemoryStorage();
    const initial = loadProgress(mem);
    expect(initial.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(initial.theme).toBe('light');
    expect(initial.favorites).toEqual([]);

    mem.setItem(STORAGE_KEY, '{broken json');
    const recovered = loadProgress(mem);
    expect(recovered).toEqual(createDefaultProgress());
  });

  it('сохраняет, загружает и мигрирует данные с нормализацией ID и валидацией полей', () => {
    const mem = createMemoryStorage();
    const migrated = migrateProgressData({
      theme: 'dark',
      streak: 5,
      bestStreak: 3, // меньше streak -> должен подняться до 5
      favorites: ['dfb145', 'DFB145', ''],
      notes: { dfb145: 'Запомнить правило!', empty: '   ' },
      tasks: {
        dfb145: {
          egeNumber: 13,
          status: 'correct',
          attempts: [{ answer: 'незачем', correct: true, at: '2026-12-06T12:00:00Z' }],
        },
      },
    });

    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.bestStreak).toBe(5);
    expect(migrated.favorites).toEqual(['DFB145']);
    expect(migrated.notes).toEqual({ DFB145: 'Запомнить правило!' });
    expect(migrated.tasks.DFB145.status).toBe('correct');
    expect(migrated.tasks.DFB145.bookmarked).toBe(true);
    expect(migrated.tasks.DFB145.note).toBe('Запомнить правило!');

    saveProgress(migrated, mem);
    const loaded = loadProgress(mem);
    expect(loaded).toEqual(migrated);
  });

  it('корректно экспортирует и импортирует резервную копию JSON', () => {
    const sample = migrateProgressData({
      theme: 'light',
      streak: 2,
      favorites: ['A1B2C3'],
      notes: { A1B2C3: 'Повторить ударение' },
      tasks: {
        A1B2C3: { egeNumber: 4, status: 'mistake', attempts: [] },
      },
    });

    const json = exportProgressJson(sample);
    const imported = parseImportedProgress(json);
    expect(imported.ok).toBe(true);
    expect(imported.data?.favorites).toEqual(['A1B2C3']);
    expect(imported.data?.tasks.A1B2C3.status).toBe('mistake');

    const bad = parseImportedProgress('not-json');
    expect(bad.ok).toBe(false);
    expect(bad.error).toBeTruthy();
  });

  it('переводит первичные баллы ЕГЭ (0–50) в тестовые (0–100)', () => {
    expect(primaryToTestScore(0)).toBe(0);
    expect(primaryToTestScore(50)).toBe(100);
    expect(primaryToTestScore(28)).toBeGreaterThan(50);
  });

  it('бесшовно обновляет данные v1 из localStorage до v2 с восстановлением attemptHistory и dailyActivity', () => {
    const mem = createMemoryStorage();
    const legacyV1 = {
      schemaVersion: 1,
      theme: 'light',
      streak: 2,
      bestStreak: 7,
      favorites: ['F1001'],
      notes: { F1001: 'Исключение: стеклянный, оловянный, деревянный' },
      tasks: {
        F1001: {
          fipiId: 'F1001',
          egeNumber: 15,
          status: 'correct',
          attempts: [
            { answer: '12', correct: false, at: '2026-12-04T10:00:00.000Z' },
            { answer: '123', correct: true, at: '2026-12-05T11:00:00.000Z' },
          ],
          lastAnswer: '123',
          updatedAt: '2026-12-05T11:00:00.000Z',
        },
        F1002: {
          fipiId: 'F1002',
          egeNumber: 9,
          status: 'mistake',
          attempts: [{ answer: '14', correct: false, at: '2026-12-05T12:00:00.000Z' }],
          lastAnswer: '14',
          updatedAt: '2026-12-05T12:00:00.000Z',
        },
      },
    };

    mem.setItem(STORAGE_KEY, JSON.stringify(legacyV1));
    const upgraded = loadProgress(mem);

    expect(upgraded.schemaVersion).toBe(2);
    expect(upgraded.tasks.F1001.attemptsCount).toBe(2);
    expect(upgraded.tasks.F1001.correctCount).toBe(1);
    expect(upgraded.tasks.F1001.wrongCount).toBe(1);
    expect(upgraded.tasks.F1001.lastCorrectAt).toBe('2026-12-05T11:00:00.000Z');
    expect(upgraded.tasks.F1001.bookmarked).toBe(true);
    expect(upgraded.tasks.F1001.note).toContain('стеклянный');
    expect(upgraded.attemptHistory).toHaveLength(3);
    expect(upgraded.dailyActivity['2026-12-04']).toEqual({ solved: 1, correct: 0 });
    expect(upgraded.dailyActivity['2026-12-05']).toEqual({ solved: 2, correct: 1 });
    expect(upgraded.preferences.targetScore).toBe(85);
    expect(upgraded.preferences.dailyGoal).toBe(15);
  });

  it('безопасно объединяет прогресс с двух устройств без потери задач, заметок и истории вариантов', () => {
    const serverState = migrateProgressData({
      schemaVersion: 2,
      streak: 1,
      bestStreak: 4,
      favorites: ['A1'],
      notes: { A1: 'Заметка с сервера' },
      tasks: {
        A1: { fipiId: 'A1', egeNumber: 4, status: 'correct', updatedAt: '2026-12-05T10:00:00.000Z' },
      },
      variantHistory: [
        {
          id: 'v1',
          completedAt: '2026-12-05T10:30:00.000Z',
          mode: 'full',
          primaryScore: 40,
          secondaryScore: 78,
          totalTasks: 27,
          correctCount: 22,
          durationSec: 3600,
          perEgeBreakdown: {},
        },
      ],
    });

    const localState = migrateProgressData({
      schemaVersion: 2,
      streak: 3,
      bestStreak: 5,
      favorites: ['B2'],
      notes: { B2: 'Заметка с телефона' },
      tasks: {
        B2: { fipiId: 'B2', egeNumber: 12, status: 'wrong', updatedAt: '2026-12-06T09:00:00.000Z' },
      },
      variantHistory: [
        {
          id: 'v2',
          completedAt: '2026-12-06T09:30:00.000Z',
          mode: 'custom',
          primaryScore: 8,
          secondaryScore: null,
          totalTasks: 10,
          correctCount: 8,
          durationSec: 600,
          perEgeBreakdown: {},
        },
      ],
    });

    const merged = mergeProgressData(serverState, localState);
    expect(merged.tasks.A1.status).toBe('correct');
    expect(merged.tasks.B2.status).toBe('wrong');
    expect(merged.favorites).toEqual(expect.arrayContaining(['A1', 'B2']));
    expect(merged.notes.A1).toBe('Заметка с сервера');
    expect(merged.notes.B2).toBe('Заметка с телефона');
    expect(merged.variantHistory).toHaveLength(2);
    expect(merged.bestStreak).toBe(5);
  });

  it('сохраняет пользовательскую дневную цель (1–200) в localStorage в гостевом режиме', () => {
    const mem = createMemoryStorage();
    for (const goal of [1, 12, 45, 200]) {
      const next = migrateProgressData({
        schemaVersion: 2,
        preferences: { targetScore: 90, examDate: null, dailyGoal: goal },
      });
      saveProgress(next, mem);
      const loaded = loadProgress(mem);
      expect(loaded.preferences.dailyGoal).toBe(goal);
    }

    const clampedHigh = migrateProgressData({
      schemaVersion: 2,
      preferences: { dailyGoal: 350 },
    });
    expect(clampedHigh.preferences.dailyGoal).toBe(200);

    const clampedLow = migrateProgressData({
      schemaVersion: 2,
      preferences: { dailyGoal: 0 },
    });
    expect(clampedLow.preferences.dailyGoal).toBe(1);
  });
});
