import {
  PROGRESS_SCHEMA_VERSION,
  createDefaultProgressV2,
  normalizeProgressV2,
  mergeProgressV2,
} from '@shared/progressMerge.js';
import type { UserProgressStore } from '../types';

export const STORAGE_KEY = 'fipi_rus_progress_v1';
export const PENDING_SYNC_KEY = 'fipi_rus_pending_sync_v2';
export const CURRENT_SCHEMA_VERSION = PROGRESS_SCHEMA_VERSION;

export function createDefaultProgress(): UserProgressStore {
  return createDefaultProgressV2();
}

/**
 * Безопасная миграция и валидация данных прогресса (v1 -> v2) из localStorage или импортированного JSON.
 */
export function migrateProgressData(raw: unknown): UserProgressStore {
  return normalizeProgressV2(raw, { canonicalMode: 'client' });
}

export function mergeProgressData(
  base: unknown,
  incoming: unknown,
  options?: { unionBookmarks?: boolean }
): UserProgressStore {
  return mergeProgressV2(base, incoming, {
    canonicalMode: 'client',
    unionBookmarks: options?.unionBookmarks,
  });
}

export function loadProgress(
  storage: Storage | undefined = globalThis.localStorage
): UserProgressStore {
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

export function markPendingSync(
  pending: boolean,
  storage: Storage | undefined = globalThis.localStorage
): void {
  if (!storage) return;
  try {
    if (pending) storage.setItem(PENDING_SYNC_KEY, '1');
    else storage.removeItem(PENDING_SYNC_KEY);
  } catch {
    // Игнорируем ограничения хранилища
  }
}

export function hasPendingSync(storage: Storage | undefined = globalThis.localStorage): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(PENDING_SYNC_KEY) === '1';
  } catch {
    return false;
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
