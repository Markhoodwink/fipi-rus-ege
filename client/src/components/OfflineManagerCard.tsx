import { useState, useEffect, useCallback } from 'react';
import {
  HardDrive,
  Download,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  WifiOff,
} from 'lucide-react';
import {
  clearOfflineBank,
  downloadOfflineBank,
  getOfflineBankStatus,
  getPendingOfflineAttemptsCount,
  type OfflineBankStatus,
  type OfflineDownloadProgress,
} from '../lib/offlineBank';

export interface OfflineManagerCardProps {
  onStatusChange?: (available: boolean) => void;
}

const PHASE_LABELS: Record<OfflineDownloadProgress['phase'], string> = {
  downloading: 'Загрузка базы заданий…',
  saving: 'Сохранение в IndexedDB…',
  caching_assets: 'Кэширование изображений…',
  done: 'Готово!',
};

function formatDownloadedAt(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatAttemptsCount(count: number): string {
  const mod100 = count % 100;
  const mod10 = count % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${count} попыток`;
  if (mod10 === 1) return `${count} попытка`;
  if (mod10 >= 2 && mod10 <= 4) return `${count} попытки`;
  return `${count} попыток`;
}

function formatMegabytes(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

export function OfflineManagerCard({ onStatusChange }: OfflineManagerCardProps) {
  const [status, setStatus] = useState<OfflineBankStatus | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [progress, setProgress] = useState<OfflineDownloadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshState = useCallback(async () => {
    const [nextStatus, nextPending] = await Promise.all([
      getOfflineBankStatus(),
      getPendingOfflineAttemptsCount(),
    ]);
    setStatus(nextStatus);
    setPendingCount(nextPending);
    return nextStatus;
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingInitial(true);
    Promise.all([getOfflineBankStatus(), getPendingOfflineAttemptsCount()])
      .then(([nextStatus, nextPending]) => {
        if (!active) return;
        setStatus(nextStatus);
        setPendingCount(nextPending);
      })
      .catch(() => {
        if (!active) return;
        setStatus({
          available: false,
          downloadedAt: null,
          tasksCount: 0,
          answersCount: 0,
          sizeMb: 0,
          version: null,
        });
      })
      .finally(() => {
        if (active) setLoadingInitial(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleDownload = async () => {
    if (downloading || clearing) return;
    setError(null);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setError('Нет подключения к интернету. Подключитесь к сети и повторите загрузку.');
      return;
    }

    setDownloading(true);
    setProgress({
      phase: 'downloading',
      loadedBytes: 0,
      totalBytes: null,
      pct: 0,
    });

    try {
      const nextStatus = await downloadOfflineBank((p) => {
        setProgress(p);
      });
      setStatus(nextStatus);
      setPendingCount(await getPendingOfflineAttemptsCount());
      onStatusChange?.(nextStatus.available);
    } catch (err) {
      const message =
        typeof navigator !== 'undefined' && navigator.onLine === false
          ? 'Потеряно подключение к интернету. Повторите загрузку позже.'
          : err instanceof Error && err.message
            ? err.message
            : 'Не удалось загрузить офлайн-базу.';
      setError(message);
    } finally {
      setDownloading(false);
    }
  };

  const handleClear = async () => {
    if (downloading || clearing) return;
    setError(null);
    setClearing(true);
    try {
      await clearOfflineBank();
      setProgress(null);
      const nextStatus = await refreshState();
      onStatusChange?.(nextStatus.available);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось очистить офлайн-кэш.');
    } finally {
      setClearing(false);
    }
  };

  const available = Boolean(status?.available);
  const formattedDate = formatDownloadedAt(status?.downloadedAt ?? null);
  const isBusy = downloading || clearing;

  return (
    <div
      className="rounded-lg border p-3.5"
      style={{
        borderColor: 'var(--border-color)',
        backgroundColor: 'var(--bg-subtle)',
      }}
    >
      {/* Заголовок и бейдж статуса */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <HardDrive className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
            Офлайн-режим (вся база без интернета)
          </span>
        </div>

        {!loadingInitial && (
          <span
            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold"
            style={{
              borderColor: available ? 'var(--success-border)' : 'var(--border-strong)',
              backgroundColor: available ? 'var(--success-soft)' : 'var(--bg-surface)',
              color: available ? 'var(--success)' : 'var(--text-secondary)',
            }}
          >
            {available ? (
              <>
                <CheckCircle2 className="h-3 w-3" />
                <span>База загружена офлайн</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3" />
                <span>Не загружено</span>
              </>
            )}
          </span>
        )}
      </div>

      {/* Описание или статистика загруженной базы */}
      {loadingInitial ? (
        <div
          className="mt-2.5 flex items-center gap-2 text-xs"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Проверка локального кэша…</span>
        </div>
      ) : available && status ? (
        <div
          className="mt-2.5 rounded-lg border px-3 py-2 text-xs"
          style={{
            borderColor: 'var(--border-color)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium">
            <span>{status.tasksCount.toLocaleString('ru-RU')} заданий</span>
            <span style={{ color: 'var(--text-muted)' }}>•</span>
            <span>{status.answersCount.toLocaleString('ru-RU')} ответов</span>
            <span style={{ color: 'var(--text-muted)' }}>•</span>
            <span className="font-mono-id">~{status.sizeMb.toFixed(1)} МБ</span>
            {status.version && (
              <>
                <span style={{ color: 'var(--text-muted)' }}>•</span>
                <span className="font-mono-id" style={{ color: 'var(--text-secondary)' }}>
                  v{status.version}
                </span>
              </>
            )}
          </div>
          {formattedDate && (
            <div
              className="mt-1 flex items-center gap-1.5 text-[11px]"
              style={{ color: 'var(--text-muted)' }}
            >
              <Clock className="h-3 w-3 shrink-0" />
              <span>Обновлено: {formattedDate}</span>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Скачайте все задания и проверенные ответы в память устройства, чтобы решать тесты в
          дороге, в метро или в авиарежиме.
        </p>
      )}

      {/* Очередь попыток, ожидающих синхронизации */}
      {pendingCount > 0 && (
        <div
          className="mt-2.5 rounded-lg border px-3 py-2 text-xs"
          style={{
            borderColor: 'var(--warning-border)',
            backgroundColor: 'var(--warning-soft)',
            color: 'var(--warning)',
          }}
        >
          <p className="font-semibold">
            Ожидают синхронизации с сервером: {formatAttemptsCount(pendingCount)}
          </p>
          <p className="mt-0.5 text-[11px] opacity-90">
            Они отправятся автоматически, как только восстановится подключение к сети.
          </p>
        </div>
      )}

      {/* Прогресс загрузки */}
      {downloading && progress && (
        <div
          className="mt-2.5 rounded-lg border px-3 py-2"
          style={{
            borderColor: 'var(--border-color)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium">
              <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: 'var(--accent)' }} />
              <span>{PHASE_LABELS[progress.phase]}</span>
            </span>
            <span className="font-mono-id text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
              {progress.phase === 'downloading' && progress.loadedBytes > 0
                ? `${formatMegabytes(progress.loadedBytes)} МБ${
                    progress.totalBytes ? ` / ${formatMegabytes(progress.totalBytes)} МБ` : ''
                  } · ${progress.pct}%`
                : `${progress.pct}%`}
            </span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
            role="progressbar"
            aria-valuenow={progress.pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={PHASE_LABELS[progress.phase]}
          >
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${Math.max(4, Math.min(100, progress.pct))}%`,
                backgroundColor: 'var(--accent)',
              }}
            />
          </div>
        </div>
      )}

      {/* Сообщение об ошибке */}
      {error && (
        <div
          className="mt-2.5 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs font-medium"
          style={{
            borderColor: 'var(--danger-border)',
            backgroundColor: 'var(--danger-soft)',
            color: 'var(--danger)',
          }}
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Кнопки управления */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!available ? (
          <button
            type="button"
            disabled={loadingInitial || isBusy}
            onClick={() => void handleDownload()}
            className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>Скачать всю базу офлайн</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={loadingInitial || isBusy}
              onClick={() => void handleDownload()}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>Обновить базу</span>
            </button>
            <button
              type="button"
              disabled={loadingInitial || isBusy}
              onClick={() => void handleClear()}
              className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors hover:opacity-85 disabled:opacity-50"
              style={{
                borderColor: 'var(--danger-border)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--danger)',
              }}
            >
              {clearing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              <span>Удалить кэш</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
