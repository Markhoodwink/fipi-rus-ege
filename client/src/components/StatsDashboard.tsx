import { useState, useRef, useMemo } from 'react';
import {
  CheckCircle2,
  Flame,
  Star,
  AlertTriangle,
  Target,
  Download,
  Upload,
  Trash2,
  ClipboardCheck,
} from 'lucide-react';
import { isCorrectStatus, isWrongStatus } from '@shared/progressMerge.js';
import type { AdaptiveLearningSummary, MetaResponse, UserProgressStore } from '../types';
import { exportProgressJson, parseImportedProgress } from '../lib/storage';
import { formatDuration, formatShortRussianDate } from '../lib/egeScoring';
import { ActivityHeatmap } from './ActivityHeatmap';

interface StatsDashboardProps {
  meta: MetaResponse;
  progress: UserProgressStore;
  adaptive: AdaptiveLearningSummary;
  onJumpToEgeNumber: (num: number) => void;
  onImportProgress: (data: UserProgressStore) => void;
  onResetProgress: () => void;
}

export function StatsDashboard({
  meta,
  progress,
  adaptive,
  onJumpToEgeNumber,
  onImportProgress,
  onResetProgress,
}: StatsDashboardProps) {
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stats = useMemo(() => {
    const records = Object.values(progress.tasks);
    const solvedTotal = records.filter(
      (r) => isCorrectStatus(r.status) || isWrongStatus(r.status)
    ).length;
    const correctTotal = records.filter((r) => isCorrectStatus(r.status)).length;
    const mistakeTotal = records.filter((r) => isWrongStatus(r.status)).length;
    const accuracy = solvedTotal > 0 ? Math.round((correctTotal / solvedTotal) * 100) : 0;

    const byNumber = meta.egeDirectory.map((item) => {
      const numRecords = records.filter((r) => r.egeNumber === item.number);
      const correct = numRecords.filter((r) => isCorrectStatus(r.status)).length;
      const mistake = numRecords.filter((r) => isWrongStatus(r.status)).length;
      const attempted = correct + mistake;
      const ratio = attempted > 0 ? Math.round((correct / attempted) * 100) : null;
      return {
        ...item,
        correct,
        mistake,
        attempted,
        ratio,
      };
    });

    return {
      solvedTotal,
      correctTotal,
      mistakeTotal,
      accuracy,
      byNumber,
    };
  }, [meta.egeDirectory, progress.tasks]);

  const handleExport = () => {
    const json = exportProgressJson(progress);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fipi-rus-ege-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedProgress(text);
      if (parsed.ok && parsed.data) {
        onImportProgress(parsed.data);
        setImportFeedback({
          ok: true,
          text: `Прогресс успешно загружен (${Object.keys(parsed.data.tasks).length} записей).`,
        });
      } else {
        setImportFeedback({
          ok: false,
          text: parsed.error || 'Не удалось импортировать файл.',
        });
      }
    } catch {
      setImportFeedback({ ok: false, text: 'Ошибка чтения выбранного файла.' });
    }
    e.target.value = '';
  };

  const verifiedAnswersCount = meta.verifiedAnswersCount ?? meta.verifiedCacheCount ?? 0;
  const autoCheckableTotal = meta.autoCheckableTasksCount ?? 2019;
  const verifiedPct =
    autoCheckableTotal > 0 ? Math.round((verifiedAnswersCount / autoCheckableTotal) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Покрытие базы проверенных ответов */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <span>
            Проверенных ответов в базе:{' '}
            <strong className="font-mono-id">
              {verifiedAnswersCount.toLocaleString('ru-RU')} из{' '}
              {autoCheckableTotal.toLocaleString('ru-RU')}
            </strong>
          </span>
        </div>
        <span className="font-mono-id font-semibold" style={{ color: 'var(--accent)' }}>
          {verifiedPct}% (часть 1)
        </span>
      </div>

      {/* Ключевые показатели */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
        <div
          className="rounded-xl border p-3 sm:p-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--success)' }} />
            <span>Решено всего</span>
          </div>
          <div className="font-mono-id mt-2 text-2xl font-bold">{stats.solvedTotal}</div>
          <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            из {meta.totalTasks.toLocaleString('ru-RU')} в банке
          </div>
        </div>

        <div
          className="rounded-xl border p-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            <Target className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <span>Точность</span>
          </div>
          <div className="font-mono-id mt-2 text-2xl font-bold">{stats.accuracy}%</div>
          <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            верно: {stats.correctTotal}
          </div>
        </div>

        <div
          className="rounded-xl border p-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            <Flame className="h-4 w-4" style={{ color: 'var(--warning)' }} />
            <span>Текущая серия</span>
          </div>
          <div className="font-mono-id mt-2 text-2xl font-bold">{progress.streak}</div>
          <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            рекорд: {progress.bestStreak} подряд
          </div>
        </div>

        <div
          className="rounded-xl border p-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            <Star className="h-4 w-4" style={{ color: 'var(--warning)' }} />
            <span>В избранном</span>
          </div>
          <div className="font-mono-id mt-2 text-2xl font-bold">{progress.favorites.length}</div>
          <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            отложенных заданий
          </div>
        </div>

        <div
          className="col-span-2 rounded-xl border p-4 sm:col-span-1"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
            <AlertTriangle className="h-4 w-4" style={{ color: 'var(--danger)' }} />
            <span>На отработке</span>
          </div>
          <div className="font-mono-id mt-2 text-2xl font-bold">{stats.mistakeTotal}</div>
          <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            заданий с ошибками
          </div>
        </div>
      </div>

      {/* Матрица владения заданиями 1–27 */}
      <section
        className="rounded-xl border p-4 sm:p-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-serif-editorial text-lg font-bold">
              Уровень владения по номерам ЕГЭ (1–27)
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              Нажмите на любую строку, чтобы сразу перейти к отработке этого задания в банке ФИПИ.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span className="flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--success)' }} />
              Верно
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--danger)' }} />
              Ошибки
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {stats.byNumber.map((item) => {
            const correctPct = item.attempted > 0 ? (item.correct / item.attempted) * 100 : 0;
            const mistakePct = item.attempted > 0 ? (item.mistake / item.attempted) * 100 : 0;
            return (
              <button
                key={item.number}
                type="button"
                onClick={() => onJumpToEgeNumber(item.number)}
                className="flex flex-col rounded-lg border p-3 text-left transition-colors hover:opacity-90"
                style={{
                  borderColor: item.mistake > 0 ? 'var(--danger-border)' : 'var(--border-color)',
                  backgroundColor: 'var(--bg-page)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 truncate text-xs font-semibold">
                    <span className="font-mono-id mr-1.5 font-bold" style={{ color: 'var(--accent)' }}>
                      №{item.number}
                    </span>
                    <span>{item.shortTitle}</span>
                  </div>
                  <span
                    className="font-mono-id shrink-0 text-[11px] font-semibold"
                    style={{
                      color:
                        item.ratio === null
                          ? 'var(--text-muted)'
                          : item.ratio >= 80
                            ? 'var(--success)'
                            : item.ratio >= 50
                              ? 'var(--warning)'
                              : 'var(--danger)',
                    }}
                  >
                    {item.ratio === null ? '—' : `${item.ratio}%`}
                  </span>
                </div>

                {/* Полоса соотношения верно / ошибки */}
                <div
                  className="mt-2 flex h-2 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  {correctPct > 0 && (
                    <div style={{ width: `${correctPct}%`, backgroundColor: 'var(--success)' }} />
                  )}
                  {mistakePct > 0 && (
                    <div style={{ width: `${mistakePct}%`, backgroundColor: 'var(--danger)' }} />
                  )}
                </div>

                <div
                  className="mt-1.5 flex items-center justify-between text-[11px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span>
                    Решено: {item.correct} • Ошибок: {item.mistake}
                  </span>
                  <span>всего {item.count}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Календарь активности за 30 дней */}
      <ActivityHeatmap
        days={adaptive.activity.last30Days}
        currentDayStreak={adaptive.activity.currentDayStreak}
        bestDayStreak={adaptive.activity.bestDayStreak}
        dailyGoal={adaptive.activity.dailyGoal}
      />

      {/* История завершённых вариантов ЕГЭ и тренировок */}
      <section
        className="rounded-xl border p-4 sm:p-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5" style={{ color: 'var(--accent)' }} />
          <h2 className="font-serif-editorial text-lg font-bold">
            История завершённых вариантов и тренировок
          </h2>
        </div>

        {progress.variantHistory.length === 0 ? (
          <p className="mt-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Вы ещё не завершили ни одного варианта. Соберите полный вариант ЕГЭ или тренировку во
            вкладке «Собрать вариант» — результаты появятся здесь для отслеживания динамики.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-color)', color: 'var(--text-muted)' }}>
                  <th className="py-2 pr-3 font-semibold">Дата</th>
                  <th className="py-2 pr-3 font-semibold">Режим</th>
                  <th className="py-2 pr-3 font-semibold">Верно</th>
                  <th className="py-2 pr-3 font-semibold">Первичный</th>
                  <th className="py-2 pr-3 font-semibold">Тестовый</th>
                  <th className="py-2 font-semibold">Время</th>
                </tr>
              </thead>
              <tbody>
                {progress.variantHistory.slice(0, 15).map((vh) => (
                  <tr
                    key={vh.id}
                    className="border-b last:border-b-0"
                    style={{ borderColor: 'var(--border-color)' }}
                  >
                    <td className="py-2.5 pr-3 font-medium">
                      {formatShortRussianDate(vh.completedAt)}
                    </td>
                    <td className="py-2.5 pr-3">
                      {vh.mode === 'full'
                        ? 'Полный вариант ЕГЭ'
                        : vh.mode === 'diagnostic'
                          ? 'Диагностика'
                          : vh.mode === 'smart'
                            ? 'Умная тренировка'
                            : 'Тематическая тренировка'}
                    </td>
                    <td className="font-mono-id py-2.5 pr-3 font-semibold">
                      {vh.correctCount} / {vh.totalTasks}
                    </td>
                    <td className="font-mono-id py-2.5 pr-3 font-bold" style={{ color: 'var(--accent)' }}>
                      {vh.primaryScore}
                    </td>
                    <td className="font-mono-id py-2.5 pr-3 font-bold" style={{ color: 'var(--success)' }}>
                      {vh.secondaryScore !== null ? `~${vh.secondaryScore}` : '—'}
                    </td>
                    <td className="font-mono-id py-2.5" style={{ color: 'var(--text-muted)' }}>
                      {formatDuration(vh.durationSec)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Резервное копирование и сброс прогресса */}
      <section
        className="rounded-xl border p-4 sm:p-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <h3 className="font-serif-editorial text-base font-bold">
          Управление локальным прогрессом
        </h3>
        <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
          Ваши решения, ошибки, избранное и личные заметки хранятся в браузере. Вы можете сохранить
          резервную копию в файл JSON и перенести её на другое устройство.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors hover:opacity-85"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Экспорт прогресса</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors hover:opacity-85"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Импорт прогресса</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors hover:opacity-85 sm:ml-auto"
            style={{
              borderColor: 'var(--danger-border)',
              backgroundColor: 'var(--danger-soft)',
              color: 'var(--danger)',
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Сбросить прогресс</span>
          </button>
        </div>

        {importFeedback && (
          <p
            className="mt-3 text-xs font-medium"
            style={{ color: importFeedback.ok ? 'var(--success)' : 'var(--danger)' }}
          >
            {importFeedback.text}
          </p>
        )}
      </section>

      {/* Модальное окно подтверждения сброса */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmResetOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border p-5 shadow-xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-color)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-serif-editorial text-lg font-bold">Сбросить весь прогресс?</h3>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Будут безвозвратно удалены все отметки о решённых заданиях, список ошибок, избранное и
              личные заметки. Перед сбросом можно скачать резервную копию.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="rounded-lg border px-4 py-2 text-xs font-semibold"
                style={{
                  borderColor: 'var(--border-color)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmResetOpen(false);
                }}
                className="rounded-lg px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--danger)' }}
              >
                Да, сбросить всё
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
