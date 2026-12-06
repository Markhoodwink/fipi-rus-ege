import type { TaskProgress, TaskStatus, UserProgressStore } from '../types';

export const STORAGE_KEY = 'fipi_rus_progress_v1';
export const CURRENT_SCHEMA_VERSION = 1;

export function createDefaultProgress(): UserProgressStore {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    theme: 'light',
    streak: 0,
    bestStreak: 0,
    favorites: [],
    notes: {},
    tasks: {},
  };
}

/**
 * Безопасная миграция и валидация данных прогресса из localStorage или импортированного JSON.
 */
export function migrateProgressData(raw: unknown): UserProgressStore {
  const fallback = createDefaultProgress();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const obj = raw as Record<string, unknown>;
  const theme = obj.theme === 'dark' ? 'dark' : 'light';
  const streak = typeof obj.streak === 'number' && Number.isFinite(obj.streak) && obj.streak >= 0 ? Math.floor(obj.streak) : 0;
  const bestStreak =
    typeof obj.bestStreak === 'number' && Number.isFinite(obj.bestStreak) && obj.bestStreak >= streak
      ? Math.floor(obj.bestStreak)
      : streak;

  const favorites = Array.isArray(obj.favorites)
    ? Array.from(
        new Set(
          obj.favorites
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            .map((item) => item.trim().toUpperCase())
        )
      )
    : [];

  const notes: Record<string, string> = {};
  if (obj.notes && typeof obj.notes === 'object') {
    for (const [k, v] of Object.entries(obj.notes as Record<string, unknown>)) {
      if (typeof v === 'string' && v.trim()) {
        notes[k.toUpperCase()] = v;
      }
    }
  }

  const tasks: Record<string, TaskProgress> = {};
  if (obj.tasks && typeof obj.tasks === 'object') {
    for (const [k, v] of Object.entries(obj.tasks as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const rec = v as Record<string, unknown>;
      const fipiId = k.toUpperCase();
      const status: TaskStatus =
        rec.status === 'correct' || rec.status === 'mistake' ? rec.status : 'unsolved';
      const egeNumber =
        typeof rec.egeNumber === 'number' && rec.egeNumber >= 1 && rec.egeNumber <= 27
          ? rec.egeNumber
          : null;
      const attempts = Array.isArray(rec.attempts)
        ? rec.attempts
            .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
            .slice(-20)
            .map((a) => ({
              answer: String(a.answer ?? ''),
              correct: typeof a.correct === 'boolean' ? a.correct : null,
              at: typeof a.at === 'string' ? a.at : new Date().toISOString(),
            }))
        : [];
      tasks[fipiId] = {
        fipiId,
        egeNumber,
        status,
        attempts,
        lastAnswer: typeof rec.lastAnswer === 'string' ? rec.lastAnswer : undefined,
        selfScore: typeof rec.selfScore === 'number' ? rec.selfScore : undefined,
        updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : new Date().toISOString(),
      };
    }
  }

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    theme,
    streak,
    bestStreak,
    favorites,
    notes,
    tasks,
  };
}

export function loadProgress(storage: Storage | undefined = globalThis.localStorage): UserProgressStore {
  if (!storage) return createDefaultProgress();
  try {
    const serialized = storage.getItem(STORAGE_KEY);
    if (!serialized) return createDefaultProgress();
    return migrateProgressData(JSON.parse(serialized));
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(
  data: UserProgressStore,
  storage: Storage | undefined = globalThis.localStorage
): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Квота localStorage исчерпана — игнорируем без падения интерфейса
  }
}

export function exportProgressJson(data: UserProgressStore): string {
  return JSON.stringify(
    {
      ...data,
      exportedAt: new Date().toISOString(),
    },
    null,
    2
  );
}

export function parseImportedProgress(jsonText: string): {
  ok: boolean;
  data?: UserProgressStore;
  error?: string;
} {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Файл не содержит корректного объекта прогресса.' };
    }
    const migrated = migrateProgressData(parsed);
    return { ok: true, data: migrated };
  } catch {
    return { ok: false, error: 'Не удалось прочитать JSON-файл. Проверьте формат резервной копии.' };
  }
}
