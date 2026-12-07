import type {
  AdaptiveLearningSummary,
  AttemptSource,
  AuthResponse,
  CheckAnswerResponse,
  Ege22FormatFilter,
  FipiTask,
  MetaResponse,
  ProfileProgressResponse,
  RevealCacheResponse,
  SmartSessionMode,
  SmartSessionResponse,
  TasksResponse,
  UserProfile,
  UserProgressStore,
  VariantHistoryItem,
  VariantResponse,
} from '../types';
import {
  checkAnswerOffline,
  generateOfflineQuickDrill,
  generateOfflineVariant,
  getOfflineMeta,
  getOfflineTaskById,
  queryOfflineTasks,
  revealAnswerOffline,
} from './offlineBank';

class ApiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

async function withOfflineFallback<T>(
  onlineFn: () => Promise<T>,
  offlineFn: () => Promise<T | null>
): Promise<T> {
  if (isBrowserOffline()) {
    const offlineRes = await offlineFn().catch(() => null);
    if (offlineRes !== null) return offlineRes;
  }
  try {
    return await onlineFn();
  } catch (err) {
    // Для ошибок валидации (4xx, кроме 408) не подменяем ответ офлайн-кэшем
    if (err instanceof ApiHttpError && err.status >= 400 && err.status < 500 && err.status !== 408) {
      throw err;
    }
    const offlineRes = await offlineFn().catch(() => null);
    if (offlineRes !== null) return offlineRes;
    throw err;
  }
}

function getApiBase(): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.endsWith('/') ? `${base}api` : `${base}/api`;
}

export function resolveAssetUrl(relativePath: string): string {
  if (!relativePath) return '';
  if (/^https?:\/\//i.test(relativePath)) return relativePath;
  const base = import.meta.env.BASE_URL || '/';
  const cleaned = relativePath.replace(/^\/+/, '');
  return base.endsWith('/') ? `${base}${cleaned}` : `${base}/${cleaned}`;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    let msg = `Ошибка сервера (${res.status})`;
    try {
      const errData = (await res.json()) as { error?: string; message?: string };
      if (errData.error || errData.message) {
        msg = errData.error || errData.message || msg;
      }
    } catch {
      // оставляем текст по умолчанию
    }
    throw new ApiHttpError(res.status, msg);
  }
  return (await res.json()) as T;
}

export async function fetchMeta(): Promise<MetaResponse> {
  return withOfflineFallback(
    () => fetchJson<MetaResponse>(`${getApiBase()}/meta`),
    () => getOfflineMeta()
  );
}

export interface FetchTasksQuery {
  egeNumbers?: number[];
  format22?: Ege22FormatFilter;
  theme?: string;
  answerType?: string;
  q?: string;
  ids?: string[];
  sort?: string;
  seed?: number;
  page?: number;
  limit?: number;
}

export async function fetchTasks(query: FetchTasksQuery): Promise<TasksResponse> {
  const params = new URLSearchParams();
  if (query.egeNumbers && query.egeNumbers.length > 0) {
    params.set('egeNumber', query.egeNumbers.join(','));
  }
  if (query.format22 && query.format22 !== 'all') {
    params.set('format22', query.format22);
  }
  if (query.theme) params.set('theme', query.theme);
  if (query.answerType && query.answerType !== 'all') params.set('answerType', query.answerType);
  if (query.q && query.q.trim()) params.set('q', query.q.trim());
  if (query.ids && query.ids.length > 0) params.set('ids', query.ids.join(','));
  if (query.sort) params.set('sort', query.sort);
  if (query.seed !== undefined) params.set('seed', String(query.seed));
  if (query.page !== undefined) params.set('page', String(query.page));
  if (query.limit !== undefined) params.set('limit', String(query.limit));

  return withOfflineFallback(
    () => fetchJson<TasksResponse>(`${getApiBase()}/tasks?${params.toString()}`),
    () => queryOfflineTasks(query)
  );
}

export async function fetchTaskById(fipiId: string): Promise<FipiTask> {
  return withOfflineFallback(
    () => fetchJson<FipiTask>(`${getApiBase()}/tasks/${encodeURIComponent(fipiId)}`),
    () => getOfflineTaskById(fipiId)
  );
}

export async function checkAnswer(
  fipiId: string,
  answer: string
): Promise<CheckAnswerResponse> {
  return withOfflineFallback(
    () =>
      fetchJson<CheckAnswerResponse>(`${getApiBase()}/check-answer`, {
        method: 'POST',
        body: JSON.stringify({ fipiId, answer }),
      }),
    () => checkAnswerOffline(fipiId, answer)
  );
}

export async function revealCachedAnswer(fipiId: string): Promise<RevealCacheResponse> {
  return withOfflineFallback(
    () =>
      fetchJson<RevealCacheResponse>(
        `${getApiBase()}/tasks/${encodeURIComponent(fipiId)}/reveal-cache`,
        { method: 'POST' }
      ),
    () => revealAnswerOffline(fipiId)
  );
}

export async function generateVariant(options: {
  mode: 'full' | 'custom';
  egeNumbers?: number[];
  count?: number;
  excludeIds?: string[];
  seed?: number;
  format22?: Ege22FormatFilter;
}): Promise<VariantResponse> {
  return withOfflineFallback(
    () =>
      fetchJson<VariantResponse>(`${getApiBase()}/variant/generate`, {
        method: 'POST',
        body: JSON.stringify(options),
      }),
    () => generateOfflineVariant(options)
  );
}

// --- Авторизация и профили ---

export async function fetchCurrentUser(): Promise<{ user: UserProfile | null }> {
  return fetchJson<{ user: UserProfile | null }>(`${getApiBase()}/auth/me`);
}

export async function registerUser(payload: {
  username: string;
  password: string;
  displayName?: string;
  initialProgress?: UserProgressStore;
}): Promise<AuthResponse> {
  return fetchJson<AuthResponse>(`${getApiBase()}/auth/register`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginUser(payload: {
  username: string;
  password: string;
  initialProgress?: UserProgressStore;
}): Promise<AuthResponse> {
  return fetchJson<AuthResponse>(`${getApiBase()}/auth/login`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function logoutUser(): Promise<{ ok: boolean }> {
  return fetchJson<{ ok: boolean }>(`${getApiBase()}/auth/logout`, {
    method: 'POST',
  });
}

export async function updateProfileSettings(patch: {
  displayName?: string;
  targetScore?: number;
  examDate?: string | null;
  dailyGoal?: number;
}): Promise<{ user: UserProfile; adaptive: AdaptiveLearningSummary }> {
  return fetchJson<{ user: UserProfile; adaptive: AdaptiveLearningSummary }>(
    `${getApiBase()}/profile/settings`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }
  );
}

export async function fetchProfileProgress(): Promise<ProfileProgressResponse> {
  return fetchJson<ProfileProgressResponse>(`${getApiBase()}/profile/progress`);
}

export async function syncProfileProgress(
  progress: UserProgressStore,
  unionBookmarks = true
): Promise<ProfileProgressResponse> {
  return fetchJson<ProfileProgressResponse>(`${getApiBase()}/profile/progress/sync`, {
    method: 'PUT',
    body: JSON.stringify({ progress, unionBookmarks }),
  });
}

export type IncrementalUpdatePayload =
  | {
      kind: 'attempt';
      fipiId: string;
      egeNumber: number | null;
      answer: string;
      correct: boolean | null;
      source?: AttemptSource;
      kesCodes?: string[];
      themes?: string[];
    }
  | {
      kind: 'self_check';
      fipiId: string;
      egeNumber: number | null;
      passed: boolean;
      selfScore?: number;
      source?: AttemptSource;
    }
  | {
      kind: 'bookmark';
      fipiId: string;
      bookmarked: boolean;
    }
  | {
      kind: 'note';
      fipiId: string;
      note: string;
    }
  | {
      kind: 'variant';
      variant: VariantHistoryItem;
    };

export async function postProfileAttempt(
  payload: IncrementalUpdatePayload
): Promise<{ ok: boolean; progress: UserProgressStore; adaptive: AdaptiveLearningSummary }> {
  return fetchJson<{ ok: boolean; progress: UserProgressStore; adaptive: AdaptiveLearningSummary }>(
    `${getApiBase()}/profile/attempt`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export async function createSmartSession(options: {
  mode?: SmartSessionMode;
  count?: number;
  egeNumbers?: number[];
  theme?: string;
  format22?: Ege22FormatFilter;
  progress?: UserProgressStore;
  targetScore?: number;
  dailyGoal?: number;
}): Promise<SmartSessionResponse> {
  return withOfflineFallback(
    () =>
      fetchJson<SmartSessionResponse>(`${getApiBase()}/profile/smart-session`, {
        method: 'POST',
        body: JSON.stringify(options),
      }),
    () => generateOfflineQuickDrill(options)
  );
}
