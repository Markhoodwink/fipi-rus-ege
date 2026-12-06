import type {
  CheckAnswerResponse,
  FipiTask,
  MetaResponse,
  RevealCacheResponse,
  TasksResponse,
  VariantResponse,
} from '../types';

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
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export async function fetchMeta(): Promise<MetaResponse> {
  return fetchJson<MetaResponse>(`${getApiBase()}/meta`);
}

export interface FetchTasksQuery {
  egeNumbers?: number[];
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
  if (query.theme) params.set('theme', query.theme);
  if (query.answerType && query.answerType !== 'all') params.set('answerType', query.answerType);
  if (query.q && query.q.trim()) params.set('q', query.q.trim());
  if (query.ids && query.ids.length > 0) params.set('ids', query.ids.join(','));
  if (query.sort) params.set('sort', query.sort);
  if (query.seed !== undefined) params.set('seed', String(query.seed));
  if (query.page !== undefined) params.set('page', String(query.page));
  if (query.limit !== undefined) params.set('limit', String(query.limit));

  return fetchJson<TasksResponse>(`${getApiBase()}/tasks?${params.toString()}`);
}

export async function fetchTaskById(fipiId: string): Promise<FipiTask> {
  return fetchJson<FipiTask>(`${getApiBase()}/tasks/${encodeURIComponent(fipiId)}`);
}

export async function checkAnswer(
  fipiId: string,
  answer: string
): Promise<CheckAnswerResponse> {
  return fetchJson<CheckAnswerResponse>(`${getApiBase()}/check-answer`, {
    method: 'POST',
    body: JSON.stringify({ fipiId, answer }),
  });
}

export async function revealCachedAnswer(fipiId: string): Promise<RevealCacheResponse> {
  return fetchJson<RevealCacheResponse>(
    `${getApiBase()}/tasks/${encodeURIComponent(fipiId)}/reveal-cache`,
    { method: 'POST' }
  );
}

export async function generateVariant(options: {
  mode: 'full' | 'custom';
  egeNumbers?: number[];
  count?: number;
  excludeIds?: string[];
  seed?: number;
}): Promise<VariantResponse> {
  return fetchJson<VariantResponse>(`${getApiBase()}/variant/generate`, {
    method: 'POST',
    body: JSON.stringify(options),
  });
}
