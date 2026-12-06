import { describe, it, expect } from 'vitest';
import {
  STORAGE_KEY,
  CURRENT_SCHEMA_VERSION,
  createDefaultProgress,
  migrateProgressData,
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

describe('storage — версионированное хранение и миграция прогресса (schemaVersion: 1)', () => {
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

    expect(migrated.schemaVersion).toBe(1);
    expect(migrated.bestStreak).toBe(5);
    expect(migrated.favorites).toEqual(['DFB145']);
    expect(migrated.notes).toEqual({ DFB145: 'Запомнить правило!' });
    expect(migrated.tasks.DFB145.status).toBe('correct');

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
});
