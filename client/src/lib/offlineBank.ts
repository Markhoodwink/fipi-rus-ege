import { normalizeUserAnswer } from '@shared/answerNormalizer.js';
import { selectSmartSessionTasks } from '@shared/adaptiveEngine.js';
import type {
  CheckAnswerResponse,
  Ege22FormatFilter,
  FipiTask,
  MetaResponse,
  RevealCacheResponse,
  SmartSessionMode,
  SmartSessionResponse,
  SmartSessionTaskItem,
  TasksResponse,
  VariantResponse,
} from '../types';

const DB_NAME = 'fipi_rus_offline_db';
const DB_VERSION = 1;
const BUNDLE_STORE = 'bundle';
const ATTEMPT_QUEUE_STORE = 'attemptQueue';
const BUNDLE_KEY = 'current';
const OFFLINE_CACHE_NAME = 'fipi-rus-ege-v1.6.0';

export interface OfflineBankStatus {
  available: boolean;
  downloadedAt: string | null;
  tasksCount: number;
  answersCount: number;
  sizeMb: number;
  version: string | null;
}

export interface OfflineDownloadProgress {
  phase: 'downloading' | 'saving' | 'caching_assets' | 'done';
  loadedBytes: number;
  totalBytes: number | null;
  pct: number;
}

export interface OfflineAnswerEntry {
  primaryAnswer: string;
  acceptedAnswers: string[];
  normalizedAnswers: string[];
  explanation: string | null;
  source: string;
  verifiedAt: string | null;
}

export interface OfflineBundlePayload {
  version: string;
  generatedAt: string;
  totalTasks: number;
  totalAnswers: number;
  tasks: FipiTask[];
  answers: Record<string, OfflineAnswerEntry>;
  meta: MetaResponse;
}

interface StoredOfflineBundle {
  version: string;
  generatedAt: string;
  downloadedAt: string;
  totalTasks: number;
  totalAnswers: number;
  byteSizeEstimate: number;
  tasks: FipiTask[];
  answers: Record<string, OfflineAnswerEntry>;
  meta: MetaResponse;
}

interface QueuedAttemptRecord<T = unknown> {
  id?: number;
  payload: T;
  queuedAt: string;
}

const DEFAULT_STATUS: OfflineBankStatus = {
  available: false,
  downloadedAt: null,
  tasksCount: 0,
  answersCount: 0,
  sizeMb: 0,
  version: null,
};

function getBaseUrl(): string {
  const base =
    (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/';
  return base.endsWith('/') ? base : `${base}/`;
}

function hasIndexedDb(): boolean {
  return typeof globalThis !== 'undefined' && typeof globalThis.indexedDB !== 'undefined';
}

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    try {
      const request = globalThis.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(BUNDLE_STORE)) {
          db.createObjectStore(BUNDLE_STORE);
        }
        if (!db.objectStoreNames.contains(ATTEMPT_QUEUE_STORE)) {
          db.createObjectStore(ATTEMPT_QUEUE_STORE, { keyPath: 'id', autoIncrement: true });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      request.onerror = () => reject(request.error ?? new Error('IndexedDB open error'));
    } catch (err) {
      reject(err);
    }
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T | null> {
  const db = await openOfflineDb().catch(() => null);
  if (!db) return null;

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      const req = executor(store);
      let resultValue: T;

      req.onsuccess = () => {
        resultValue = req.result;
      };
      tx.oncomplete = () => {
        db.close();
        resolve(resultValue);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? req.error ?? new Error('IndexedDB transaction error'));
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error ?? new Error('IndexedDB transaction aborted'));
      };
    } catch (err) {
      db.close();
      reject(err);
    }
  });
}

async function readBundle(): Promise<StoredOfflineBundle | null> {
  const record = await withStore<StoredOfflineBundle | undefined>(
    BUNDLE_STORE,
    'readonly',
    (store) => store.get(BUNDLE_KEY)
  ).catch(() => null);
  if (!record || typeof record !== 'object' || !Array.isArray(record.tasks)) {
    return null;
  }
  return record;
}

/**
 * Детерминированный хеш FNV-1a (идентичен TaskStore на сервере).
 */
function seededHash(str: string, seed: number): number {
  let h = 2166136261 ^ Number(seed || 1);
  const input = `${seed}:${str}`;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getOptionCount(task: FipiTask): number | undefined {
  const withPayload = task as FipiTask & { fipiCheckPayload?: { optionCount?: number } };
  if (withPayload.fipiCheckPayload?.optionCount) {
    return withPayload.fipiCheckPayload.optionCount;
  }
  return task.options?.length ? task.options.length : undefined;
}

function extractFipiAssetUrls(tasks: FipiTask[]): string[] {
  const baseUrl = getBaseUrl();
  const assetRegex = /\/?(fipi-assets\/[^\s"'<>\\)]+)/g;
  const urls = new Set<string>();

  const scan = (html: string | null | undefined) => {
    if (!html) return;
    assetRegex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = assetRegex.exec(html)) !== null) {
      const rel = match[1];
      if (rel) {
        urls.add(`${baseUrl}${rel}`);
      }
    }
  };

  for (const task of tasks) {
    scan(task.html);
    scan(task.sourceTextHtml);
    if (Array.isArray(task.options)) {
      for (const opt of task.options) {
        scan(opt.html);
      }
    }
  }

  return Array.from(urls);
}

async function preCacheTaskAssets(tasks: FipiTask[]): Promise<void> {
  if (typeof globalThis.caches === 'undefined') return;
  const urls = extractFipiAssetUrls(tasks);
  if (urls.length === 0) return;

  try {
    const cache = await globalThis.caches.open(OFFLINE_CACHE_NAME);
    const BATCH_SIZE = 12;
    for (let i = 0; i < urls.length; i += BATCH_SIZE) {
      const batch = urls.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (url) => {
          const existing = await cache.match(url);
          if (!existing) {
            await cache.add(url);
          }
        })
      );
    }
  } catch {
    // Cache API может быть недоступен в небезопасном контексте или тестовой среде
  }
}

function concatUint8Arrays(chunks: Uint8Array[], totalLength: number): Uint8Array {
  const merged = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

export async function downloadOfflineBank(
  onProgress?: (p: OfflineDownloadProgress) => void
): Promise<OfflineBankStatus> {
  if (!hasIndexedDb()) {
    throw new Error('IndexedDB недоступен в текущем браузере.');
  }

  const bundleUrl = `${getBaseUrl()}api/offline-bundle`;
  const res = await fetch(bundleUrl, {
    credentials: 'same-origin',
    cache: 'no-cache',
  });

  if (!res.ok) {
    throw new Error(`Не удалось загрузить офлайн-базу (${res.status}).`);
  }

  const contentLengthHeader = res.headers.get('content-length');
  const totalBytes =
    contentLengthHeader && Number(contentLengthHeader) > 0 ? Number(contentLengthHeader) : null;

  let loadedBytes = 0;
  let payload: OfflineBundlePayload;

  onProgress?.({
    phase: 'downloading',
    loadedBytes: 0,
    totalBytes,
    pct: 0,
  });

  const reader = res.body?.getReader();
  if (reader) {
    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        chunks.push(value);
        loadedBytes += value.byteLength;
        const pct = totalBytes
          ? Math.min(85, Math.round((loadedBytes / totalBytes) * 85))
          : Math.min(85, Math.max(5, Math.round((1 - Math.exp(-loadedBytes / 2_500_000)) * 85)));
        onProgress?.({
          phase: 'downloading',
          loadedBytes,
          totalBytes,
          pct,
        });
      }
    }
    const merged = concatUint8Arrays(chunks, loadedBytes);
    const decoded = new TextDecoder('utf-8').decode(merged);
    payload = JSON.parse(decoded) as OfflineBundlePayload;
  } else {
    onProgress?.({
      phase: 'downloading',
      loadedBytes: 0,
      totalBytes,
      pct: 30,
    });
    payload = (await res.json()) as OfflineBundlePayload;
  }

  const tasks = Array.isArray(payload.tasks) ? payload.tasks : [];
  const answers = payload.answers && typeof payload.answers === 'object' ? payload.answers : {};
  const byteSizeEstimate =
    loadedBytes > 0
      ? loadedBytes
      : new TextEncoder().encode(JSON.stringify(payload)).byteLength;

  onProgress?.({
    phase: 'saving',
    loadedBytes: byteSizeEstimate,
    totalBytes: totalBytes ?? byteSizeEstimate,
    pct: 90,
  });

  const record: StoredOfflineBundle = {
    version: String(payload.version || '1.6.0'),
    generatedAt: payload.generatedAt || new Date().toISOString(),
    downloadedAt: new Date().toISOString(),
    totalTasks: payload.totalTasks ?? tasks.length,
    totalAnswers: payload.totalAnswers ?? Object.keys(answers).length,
    byteSizeEstimate,
    tasks,
    answers,
    meta: payload.meta,
  };

  await withStore(BUNDLE_STORE, 'readwrite', (store) => store.put(record, BUNDLE_KEY));

  onProgress?.({
    phase: 'caching_assets',
    loadedBytes: byteSizeEstimate,
    totalBytes: totalBytes ?? byteSizeEstimate,
    pct: 95,
  });

  await preCacheTaskAssets(tasks);

  onProgress?.({
    phase: 'done',
    loadedBytes: byteSizeEstimate,
    totalBytes: totalBytes ?? byteSizeEstimate,
    pct: 100,
  });

  return getOfflineBankStatus();
}

export async function getOfflineBankStatus(): Promise<OfflineBankStatus> {
  const record = await readBundle();
  if (!record) return { ...DEFAULT_STATUS };

  const tasksCount = record.totalTasks ?? record.tasks.length;
  const answersCount = record.totalAnswers ?? Object.keys(record.answers || {}).length;
  const sizeMb = Number(((record.byteSizeEstimate || 0) / (1024 * 1024)).toFixed(2));

  return {
    available: true,
    downloadedAt: record.downloadedAt || null,
    tasksCount,
    answersCount,
    sizeMb,
    version: record.version || null,
  };
}

export async function clearOfflineBank(): Promise<void> {
  await withStore(BUNDLE_STORE, 'readwrite', (store) => store.delete(BUNDLE_KEY)).catch(() => null);
}

export async function getOfflineMeta(): Promise<MetaResponse | null> {
  const record = await readBundle();
  return record?.meta ?? null;
}

export async function queryOfflineTasks(query: {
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
}): Promise<TasksResponse | null> {
  const record = await readBundle();
  if (!record) return null;

  let list = record.tasks;

  if (query.ids && query.ids.length > 0) {
    const idSet = new Set(query.ids.map((id) => String(id).trim().toUpperCase()).filter(Boolean));
    list = list.filter((t) => idSet.has(t.fipiId.toUpperCase()));
  }

  if (query.egeNumbers && query.egeNumbers.length > 0) {
    const nums = query.egeNumbers
      .map(Number)
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 27);
    if (nums.length > 0) {
      const numSet = new Set(nums);
      list = list.filter((t) => t.egeNumber !== null && numSet.has(t.egeNumber));
    }
  }

  if (query.format22 && query.format22 !== 'all') {
    const fmt22 = query.format22;
    list = list.filter((t) => t.egeNumber !== 22 || t.taskFormat === fmt22);
  }

  if (query.theme && query.theme.trim()) {
    const themeQuery = query.theme.trim().toLowerCase();
    list = list.filter((t) =>
      (t.themes || []).some((th) => th.toLowerCase().includes(themeQuery))
    );
  }

  if (query.answerType && query.answerType !== 'all') {
    const at = String(query.answerType).trim();
    if (at === 'short') {
      list = list.filter((t) => t.answerType !== 'extended');
    } else if (at === 'extended') {
      list = list.filter((t) => t.answerType === 'extended');
    } else {
      list = list.filter((t) => t.answerType === at);
    }
  }

  if (query.q && query.q.trim()) {
    const tokens = query.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length > 0) {
      list = list.filter((t) => {
        const searchText = `${t.fipiId} ${t.plainTextPreview || ''} ${(t.themes || []).join(' ')}`.toLowerCase();
        return tokens.every((tok) => searchText.includes(tok));
      });
    }
  }

  const sort = String(query.sort || 'ege_asc');
  const seed = Number(query.seed) || 1;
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
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(totalPages, Math.max(1, Number(query.page) || 1));
  const offset = (page - 1) * limit;

  return {
    items: sorted.slice(offset, offset + limit),
    pagination: {
      total,
      page,
      limit,
      totalPages,
    },
  };
}

export async function getOfflineTaskById(fipiId: string): Promise<FipiTask | null> {
  const record = await readBundle();
  if (!record) return null;
  const key = String(fipiId || '').trim().toUpperCase();
  if (!key) return null;
  return record.tasks.find((t) => t.fipiId.toUpperCase() === key) ?? null;
}

export async function checkAnswerOffline(
  fipiId: string,
  answer: string
): Promise<CheckAnswerResponse | null> {
  const record = await readBundle();
  if (!record) return null;

  const key = String(fipiId || '').trim().toUpperCase();
  const task = record.tasks.find((t) => t.fipiId.toUpperCase() === key);
  if (!task) return null;

  if (task.answerType === 'extended' || !task.canAutoCheck) {
    return {
      correct: null,
      source: 'self_check',
      hasCachedAnswer: false,
      message:
        'Это задание требует развёрнутого ответа или самопроверки. Оцените работу самостоятельно по критериям ЕГЭ.',
    };
  }

  const rawAnswer = String(answer ?? '').trim();
  if (!rawAnswer) {
    return {
      correct: null,
      source: 'validation',
      message: 'Введите ответ перед проверкой.',
    };
  }

  const optionCount = getOptionCount(task);
  const normalized = normalizeUserAnswer(rawAnswer, {
    answerType: task.answerType,
    optionCount,
  });

  if (!normalized) {
    return {
      correct: null,
      source: 'validation',
      message: 'Некорректный формат ответа. Проверьте введённые символы.',
    };
  }

  const entry = record.answers?.[task.fipiId] ?? record.answers?.[key];
  if (!entry) {
    return {
      correct: null,
      source: 'unavailable',
      hasCachedAnswer: false,
      hasVerifiedAnswer: false,
      message:
        'Для этого задания нет ответа в офлайн-базе. Подключитесь к сети для проверки через ФИПИ.',
    };
  }

  const normalizedSet = new Set<string>(
    Array.isArray(entry.normalizedAnswers) ? entry.normalizedAnswers.filter(Boolean) : []
  );

  if (entry.primaryAnswer) {
    const normPrimary = normalizeUserAnswer(entry.primaryAnswer, {
      answerType: task.answerType,
      optionCount,
    });
    if (normPrimary) normalizedSet.add(normPrimary);
  }

  if (Array.isArray(entry.acceptedAnswers)) {
    for (const acc of entry.acceptedAnswers) {
      const normAcc = normalizeUserAnswer(acc, {
        answerType: task.answerType,
        optionCount,
      });
      if (normAcc) normalizedSet.add(normAcc);
    }
  }

  if (normalizedSet.size === 0) {
    return {
      correct: null,
      source: 'unavailable',
      hasCachedAnswer: false,
      hasVerifiedAnswer: false,
      message:
        'Для этого задания нет ответа в офлайн-базе. Подключитесь к сети для проверки через ФИПИ.',
    };
  }

  if (normalizedSet.has(normalized)) {
    return {
      correct: true,
      source: 'offline_cache' as CheckAnswerResponse['source'],
      normalizedAnswer: normalized,
      hasCachedAnswer: true,
      hasVerifiedAnswer: true,
      explanation: entry.explanation || null,
      message: 'Верно! Подтверждено локальной офлайн-базой ФИПИ.',
    };
  }

  return {
    correct: false,
    source: 'offline_cache' as CheckAnswerResponse['source'],
    normalizedAnswer: normalized,
    hasCachedAnswer: true,
    hasVerifiedAnswer: true,
    message: 'Ответ неверный (офлайн-проверка). Проверьте формулировку задания и попробуйте ещё раз.',
  };
}

export async function revealAnswerOffline(fipiId: string): Promise<RevealCacheResponse | null> {
  const record = await readBundle();
  if (!record) return null;

  const key = String(fipiId || '').trim().toUpperCase();
  const entry = record.answers?.[key];
  if (!entry || !entry.primaryAnswer) {
    return {
      available: false,
      answer: null,
      acceptedAnswers: [],
      explanation: null,
      source: null,
      message: 'Проверенный ответ для этого задания отсутствует в локальной офлайн-базе.',
    };
  }

  return {
    available: true,
    answer: entry.primaryAnswer,
    acceptedAnswers: entry.acceptedAnswers || [entry.primaryAnswer],
    explanation: entry.explanation || null,
    source: entry.source || 'offline_cache',
    updatedAt: entry.verifiedAt || undefined,
    message: 'Показан ответ из локальной офлайн-базы ФИПИ.',
  };
}

export async function generateOfflineVariant(options: {
  mode: 'full' | 'custom';
  egeNumbers?: number[];
  count?: number;
  excludeIds?: string[];
  seed?: number;
  format22?: Ege22FormatFilter;
}): Promise<VariantResponse | null> {
  const record = await readBundle();
  if (!record) return null;

  const mode: 'full' | 'custom' = options.mode === 'custom' ? 'custom' : 'full';
  const excludeSet = new Set(
    (Array.isArray(options.excludeIds) ? options.excludeIds : []).map((id) =>
      String(id).toUpperCase()
    )
  );
  const seed = Number(options.seed) || Math.floor(Math.random() * 1e9);
  const format22: Ege22FormatFilter =
    options.format22 === 'all' ||
    options.format22 === 'legacy_text' ||
    options.format22 === 'new_2027'
      ? options.format22
      : 'new_2027';

  const byEgeNumber = new Map<number, FipiTask[]>();
  for (let i = 1; i <= 27; i++) {
    byEgeNumber.set(i, []);
  }
  for (const task of record.tasks) {
    if (task.egeNumber && byEgeNumber.has(task.egeNumber)) {
      byEgeNumber.get(task.egeNumber)?.push(task);
    }
  }

  const pickOne = (candidates: FipiTask[], salt: number): FipiTask | null => {
    if (candidates.length === 0) return null;
    const fresh = candidates.filter((t) => !excludeSet.has(t.fipiId.toUpperCase()));
    const pool = fresh.length > 0 ? fresh : candidates;
    const ordered = [...pool].sort(
      (a, b) => seededHash(a.fipiId, seed + salt) - seededHash(b.fipiId, seed + salt)
    );
    return ordered[0] ?? null;
  };

  const pickEge22 = (candidates: FipiTask[], salt: number): FipiTask | null => {
    if (candidates.length === 0) return null;
    if (format22 === 'all') return pickOne(candidates, salt);
    const preferred = candidates.filter((t) => t.taskFormat === format22);
    if (preferred.length === 0) return pickOne(candidates, salt);
    const freshPreferred = preferred.filter((t) => !excludeSet.has(t.fipiId.toUpperCase()));
    if (freshPreferred.length > 0) {
      return pickOne(freshPreferred, salt);
    }
    const freshOther = candidates.filter(
      (t) => t.taskFormat !== format22 && !excludeSet.has(t.fipiId.toUpperCase())
    );
    if (freshOther.length > 0) {
      return pickOne(freshOther, salt);
    }
    return pickOne(preferred, salt);
  };

  if (mode === 'full') {
    const selected: FipiTask[] = [];
    const missingNumbers: number[] = [];
    const pickedByNum = new Map<number, FipiTask>();

    const pickGroupCluster = (targetNums: number[], salt: number) => {
      const groupMap = new Map<string, Map<number, FipiTask>>();
      for (const num of targetNums) {
        for (const task of byEgeNumber.get(num) || []) {
          if (!task.groupId) continue;
          let g = groupMap.get(task.groupId);
          if (!g) {
            g = new Map<number, FipiTask>();
            groupMap.set(task.groupId, g);
          }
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
      const candidates = byEgeNumber.get(num) || [];
      const task =
        pickedByNum.get(num) ??
        (num === 22 ? pickEge22(candidates, num * 17) : pickOne(candidates, num * 17));
      if (task) {
        selected.push(task);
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

  const requestedNums = Array.isArray(options.egeNumbers)
    ? options.egeNumbers.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 27)
    : [];
  const targetCount = Math.min(50, Math.max(1, Number(options.count) || 10));

  let pool: FipiTask[] = [];
  if (requestedNums.length > 0) {
    for (const n of requestedNums) {
      pool.push(...(byEgeNumber.get(n) || []));
    }
  } else {
    pool = [...record.tasks];
  }

  const isPreferred = (t: FipiTask) =>
    format22 === 'all' || t.egeNumber !== 22 || t.taskFormat === format22;
  const preferredPool = pool.filter(isPreferred);
  const fallback22Pool = pool.filter((t) => !isPreferred(t));

  const freshPreferred = preferredPool
    .filter((t) => !excludeSet.has(t.fipiId.toUpperCase()))
    .sort((a, b) => seededHash(a.fipiId, seed) - seededHash(b.fipiId, seed));
  const freshFallback22 = fallback22Pool
    .filter((t) => !excludeSet.has(t.fipiId.toUpperCase()))
    .sort((a, b) => seededHash(a.fipiId, seed + 47) - seededHash(b.fipiId, seed + 47));
  const seenPreferred = preferredPool
    .filter((t) => excludeSet.has(t.fipiId.toUpperCase()))
    .sort((a, b) => seededHash(a.fipiId, seed + 99) - seededHash(b.fipiId, seed + 99));
  const seenFallback22 = fallback22Pool
    .filter((t) => excludeSet.has(t.fipiId.toUpperCase()))
    .sort((a, b) => seededHash(a.fipiId, seed + 131) - seededHash(b.fipiId, seed + 131));

  return {
    mode: 'custom',
    seed,
    tasks: [...freshPreferred, ...freshFallback22, ...seenPreferred, ...seenFallback22].slice(
      0,
      targetCount
    ),
    missingNumbers: [],
  };
}

export async function generateOfflineQuickDrill(options: {
  mode?: SmartSessionMode;
  egeNumbers?: number[];
  count?: number;
  theme?: string;
  format22?: Ege22FormatFilter;
  progress?: unknown;
  targetScore?: number;
  dailyGoal?: number;
}): Promise<SmartSessionResponse | null> {
  const record = await readBundle();
  if (!record) return null;

  const result = selectSmartSessionTasks<FipiTask>(record.tasks, options.progress || {}, {
    mode: options.mode,
    count: options.count,
    egeNumbers: options.egeNumbers,
    theme: options.theme,
    format22: options.format22 ?? 'new_2027',
    targetScore: options.targetScore,
    dailyGoal: options.dailyGoal,
  });

  return {
    mode: result.mode,
    title: result.title,
    description: result.description,
    items: result.items as SmartSessionTaskItem[],
    adaptive: result.learningState,
  };
}

export async function enqueueOfflineAttempt(payload: unknown): Promise<number> {
  if (!hasIndexedDb()) return 0;
  const entry: QueuedAttemptRecord = {
    payload,
    queuedAt: new Date().toISOString(),
  };
  await withStore(ATTEMPT_QUEUE_STORE, 'readwrite', (store) => store.add(entry));
  return getPendingOfflineAttemptsCount();
}

export async function getPendingOfflineAttemptsCount(): Promise<number> {
  const count = await withStore<number>(ATTEMPT_QUEUE_STORE, 'readonly', (store) =>
    store.count()
  ).catch(() => 0);
  return typeof count === 'number' ? count : 0;
}

export async function flushOfflineAttempts<T = unknown>(
  syncFn: (payload: T) => Promise<void>
): Promise<{ flushed: number; remaining: number }> {
  if (!hasIndexedDb()) {
    return { flushed: 0, remaining: 0 };
  }

  const items = await withStore<QueuedAttemptRecord<T>[]>(
    ATTEMPT_QUEUE_STORE,
    'readonly',
    (store) => store.getAll()
  ).catch(() => []);

  if (!items || items.length === 0) {
    return { flushed: 0, remaining: 0 };
  }

  const ordered = [...items].sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
  let flushed = 0;

  for (const item of ordered) {
    try {
      await syncFn(item.payload);
      if (item.id !== undefined) {
        await withStore(ATTEMPT_QUEUE_STORE, 'readwrite', (store) =>
          store.delete(item.id as number)
        );
      }
      flushed++;
    } catch {
      break;
    }
  }

  const remaining = await getPendingOfflineAttemptsCount();
  return { flushed, remaining };
}
