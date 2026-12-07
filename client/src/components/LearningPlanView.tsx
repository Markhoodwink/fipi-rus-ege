import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Target,
  Flame,
  Calendar,
  Play,
  Compass,
  Zap,
  RefreshCw,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Award,
  Loader2,
  BookOpen,
  SlidersHorizontal,
  CloudUpload,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  DAILY_GOAL_ERROR_MESSAGE,
  MAX_DAILY_GOAL,
  MIN_DAILY_GOAL,
  parseValidDailyGoal,
} from '@shared/progressMerge.js';
import type {
  AdaptiveLearningSummary,
  AttemptSource,
  SmartSessionMode,
  SmartSessionResponse,
  StatusTier,
  UserProfile,
  UserProgressStore,
} from '../types';
import { createSmartSession } from '../lib/api';
import { TaskCard } from './TaskCard';
import { ActivityHeatmap } from './ActivityHeatmap';
import { QuickDrillLauncher } from './QuickDrillLauncher';

interface LearningPlanViewProps {
  user: UserProfile | null;
  progress: UserProgressStore;
  adaptive: AdaptiveLearningSummary;
  onToggleFavorite: (fipiId: string) => void;
  onSaveNote: (fipiId: string, text: string) => void;
  onRecordAttempt: (
    fipiId: string,
    egeNumber: number | null,
    answer: string,
    correct: boolean | null,
    meta?: { source?: AttemptSource; kesCodes?: string[]; themes?: string[] }
  ) => void;
  onSelfCheck: (
    fipiId: string,
    egeNumber: number | null,
    passed: boolean,
    meta?: { source?: AttemptSource }
  ) => void;
  onJumpToBank: (opts: { egeNumbers?: number[]; theme?: string }) => void;
  onOpenSettings: () => void;
  onOpenAuth: () => void;
  onSaveDailyGoal: (dailyGoal: number) => Promise<void>;
  onStartBlitz: (mode: 'orthoepy' | 'paronyms') => void;
  onOpenDictionaries: (tab?: 'orthoepy' | 'paronyms') => void;
  pendingQuickDrill?: {
    egeNumber: number;
    count: number;
    format22?: 'all' | 'new_2027' | 'legacy_text';
    seq: number;
  } | null;
  onConsumePendingQuickDrill?: () => void;
}

const DAILY_GOAL_PRESETS = [5, 10, 15, 20, 30, 50];

const TIER_STYLES: Record<
  StatusTier,
  { bg: string; border: string; text: string; shortLabel: string }
> = {
  critical: {
    bg: 'var(--danger-soft)',
    border: 'var(--danger-border)',
    text: 'var(--danger)',
    shortLabel: 'Критично',
  },
  needs_work: {
    bg: 'var(--warning-soft)',
    border: 'var(--warning-border)',
    text: 'var(--warning)',
    shortLabel: 'Закрепить',
  },
  untested: {
    bg: 'var(--bg-subtle)',
    border: 'var(--border-color)',
    text: 'var(--text-muted)',
    shortLabel: 'Не проверено',
  },
  mastered: {
    bg: 'var(--success-soft)',
    border: 'var(--success-border)',
    text: 'var(--success)',
    shortLabel: 'Уверенно',
  },
};

function DailyProgressRing({ pct }: { pct: number }) {
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <svg className="h-11 w-11 shrink-0 -rotate-90 sm:h-14 sm:w-14" viewBox="0 0 54 54" aria-hidden="true">
      <circle
        cx="27"
        cy="27"
        r={radius}
        fill="none"
        stroke="var(--bg-subtle)"
        strokeWidth="5"
      />
      <circle
        cx="27"
        cy="27"
        r={radius}
        fill="none"
        stroke={clamped >= 100 ? 'var(--success)' : 'var(--accent)'}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        style={{ transition: 'stroke-dashoffset 0.35s ease' }}
      />
    </svg>
  );
}

export function LearningPlanView({
  user,
  progress,
  adaptive,
  onToggleFavorite,
  onSaveNote,
  onRecordAttempt,
  onSelfCheck,
  onJumpToBank,
  onOpenSettings,
  onOpenAuth,
  onSaveDailyGoal,
  onStartBlitz,
  onOpenDictionaries,
  pendingQuickDrill,
  onConsumePendingQuickDrill,
}: LearningPlanViewProps) {
  const [session, setSession] = useState<SmartSessionResponse | null>(null);
  const [sessionIdx, setSessionIdx] = useState(0);
  const [sessionOutcomes, setSessionOutcomes] = useState<Record<string, boolean>>({});
  const [sessionFinished, setSessionFinished] = useState(false);
  const [loadingSession, setLoadingSession] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const [goalEditorOpen, setGoalEditorOpen] = useState(false);
  const [goalInput, setGoalInput] = useState(String(adaptive.activity.dailyGoal));
  const [goalSaving, setGoalSaving] = useState(false);
  const [goalError, setGoalError] = useState<string | null>(null);

  const favSet = useMemo(() => new Set(progress.favorites), [progress.favorites]);

  const handleOpenGoalEditor = () => {
    setGoalInput(String(adaptive.activity.dailyGoal));
    setGoalError(null);
    setGoalEditorOpen((v) => !v);
  };

  const handleSubmitDailyGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseValidDailyGoal(goalInput);
    if (parsed === null) {
      setGoalError(DAILY_GOAL_ERROR_MESSAGE);
      return;
    }
    setGoalSaving(true);
    setGoalError(null);
    try {
      await onSaveDailyGoal(parsed);
      setGoalEditorOpen(false);
    } catch (err) {
      setGoalError(err instanceof Error ? err.message : 'Не удалось сохранить цель на день.');
    } finally {
      setGoalSaving(false);
    }
  };

  const startSmartSession = useCallback(
    async (opts: {
      mode?: SmartSessionMode;
      count?: number;
      egeNumbers?: number[];
      theme?: string;
      format22?: 'all' | 'new_2027' | 'legacy_text';
    }) => {
      setLoadingSession(true);
      setSessionError(null);
      try {
        const res = await createSmartSession({
          mode: opts.mode || 'optimal',
          count: opts.count || 12,
          egeNumbers: opts.egeNumbers,
          theme: opts.theme,
          format22: opts.format22,
          progress: user ? undefined : progress,
          targetScore: user?.targetScore ?? progress.preferences?.targetScore,
          dailyGoal: user?.dailyGoal ?? progress.preferences?.dailyGoal,
        });
        if (!res.items || res.items.length === 0) {
          setSessionError('Не удалось подобрать задания для выбранного режима.');
          return;
        }
        setSession(res);
        setSessionIdx(0);
        setSessionOutcomes({});
        setSessionFinished(false);
      } catch (err) {
        setSessionError(
          err instanceof Error ? err.message : 'Не удалось сформировать умную тренировку.'
        );
      } finally {
        setLoadingSession(false);
      }
    },
    [user, progress]
  );

  useEffect(() => {
    if (!pendingQuickDrill) return;
    const { egeNumber, count, format22 } = pendingQuickDrill;
    onConsumePendingQuickDrill?.();
    void startSmartSession({
      mode: 'weak_spots',
      count,
      egeNumbers: [egeNumber],
      format22,
    });
  }, [pendingQuickDrill, onConsumePendingQuickDrill, startSmartSession]);

  // Активная интерактивная умная тренировка
  if (session) {
    const items = session.items;
    const currentItem = items[sessionIdx] || items[0];
    const answeredTotal = Object.keys(sessionOutcomes).length;
    const correctTotal = Object.values(sessionOutcomes).filter(Boolean).length;
    const sessionAccuracy =
      answeredTotal > 0 ? Math.round((correctTotal / answeredTotal) * 100) : 0;

    return (
      <div className="space-y-4">
        {/* Шапка умной тренировки */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--accent-border)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Sparkles className="h-3 w-3" />
                <span>Умная тренировка</span>
              </span>
              <h2 className="font-serif-editorial text-base font-bold sm:text-lg">
                {session.title}
              </h2>
            </div>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {session.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className="font-mono-id rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
              }}
            >
              Выполнено: {answeredTotal} / {items.length}
            </span>
            {!sessionFinished && answeredTotal > 0 && (
              <button
                type="button"
                onClick={() => setSessionFinished(true)}
                className="rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Завершить и подвести итог
              </button>
            )}
            <button
              type="button"
              onClick={() => setSession(null)}
              className="flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>К плану</span>
            </button>
          </div>
        </div>

        {/* Экран завершения умной тренировки */}
        {sessionFinished ? (
          <div
            className="rounded-xl border p-6 text-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--accent-border)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              <Award className="h-6 w-6" />
            </div>
            <h3 className="mt-3 font-serif-editorial text-xl font-bold">
              Тренировка завершена!
            </h3>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Верных ответов: <strong>{correctTotal}</strong> из{' '}
              <strong>{answeredTotal}</strong> ({sessionAccuracy}%). Прогресс и прогноз балла ЕГЭ
              автоматически обновлены.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setSession(null)}
                className="rounded-lg px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Вернуться к «Моему плану»
              </button>
              <button
                type="button"
                onClick={() => void startSmartSession({ mode: session.mode, count: items.length })}
                className="flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-semibold"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Ещё одна подборка</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Навигатор по заданиям сессии (горизонтальный скролл на смартфонах) */}
            <div
              className="rounded-xl border p-2.5 sm:p-3"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-color)',
              }}
            >
              <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
                {items.map((item, idx) => {
                  const isCurrent = idx === sessionIdx;
                  const outcome = sessionOutcomes[item.task.fipiId];
                  let bg = 'var(--bg-page)';
                  let fg = 'var(--text-primary)';
                  let border = 'var(--border-color)';

                  if (outcome === true) {
                    bg = 'var(--success-soft)';
                    fg = 'var(--success)';
                    border = 'var(--success-border)';
                  } else if (outcome === false) {
                    bg = 'var(--danger-soft)';
                    fg = 'var(--danger)';
                    border = 'var(--danger-border)';
                  }
                  if (isCurrent) border = 'var(--accent)';

                  return (
                    <button
                      key={`${item.task.fipiId}-${idx}`}
                      type="button"
                      onClick={() => setSessionIdx(idx)}
                      className="font-mono-id flex h-9 min-w-9 shrink-0 items-center justify-center rounded-md border px-2 text-xs font-bold transition-all sm:h-8"
                      style={{
                        backgroundColor: bg,
                        color: fg,
                        borderColor: border,
                        boxShadow: isCurrent ? '0 0 0 2px var(--accent-soft)' : 'none',
                      }}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Причина выбора этого задания */}
            {currentItem && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs"
                style={{
                  borderColor: 'var(--accent-border)',
                  backgroundColor: 'var(--accent-soft)',
                }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 font-bold text-white"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    {currentItem.reasonBadge}
                  </span>
                  <span style={{ color: 'var(--text-primary)' }}>{currentItem.reasonDetail}</span>
                </div>
                <span className="font-mono-id font-semibold" style={{ color: 'var(--accent)' }}>
                  Задание {sessionIdx + 1} из {items.length}
                </span>
              </div>
            )}

            {/* Карточка задания */}
            {currentItem && (
              <TaskCard
                task={currentItem.task}
                indexLabel={`Шаг ${sessionIdx + 1} из ${items.length}`}
                progress={progress.tasks[currentItem.task.fipiId]}
                isFavorite={favSet.has(currentItem.task.fipiId)}
                note={progress.notes[currentItem.task.fipiId] || ''}
                onToggleFavorite={onToggleFavorite}
                onSaveNote={onSaveNote}
                onRecordAttempt={(fipiId, egeNumber, answer, correct) => {
                  onRecordAttempt(fipiId, egeNumber, answer, correct, {
                    source: 'smart',
                    kesCodes: currentItem.task.kesCodes,
                    themes: currentItem.task.themes,
                  });
                  if (typeof correct === 'boolean') {
                    setSessionOutcomes((prev) => ({ ...prev, [fipiId.toUpperCase()]: correct }));
                  }
                }}
                onSelfCheck={(fipiId, egeNumber, passed) => {
                  onSelfCheck(fipiId, egeNumber, passed, { source: 'smart' });
                  setSessionOutcomes((prev) => ({ ...prev, [fipiId.toUpperCase()]: passed }));
                }}
                onOpenDictionary={(tab) => onOpenDictionaries(tab)}
                defaultTextOpen={true}
              />
            )}

            {/* Навигация вперёд/назад (удобные кнопки 44px+ для мобильных) */}
            <div
              className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 sm:border-0 sm:bg-transparent sm:p-0"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-color)',
              }}
            >
              <button
                type="button"
                disabled={sessionIdx === 0}
                onClick={() => {
                  setSessionIdx((i) => Math.max(0, i - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="flex min-h-11 items-center gap-1 rounded-lg border px-3.5 py-2 text-xs font-semibold disabled:opacity-40 sm:px-4"
                style={{
                  borderColor: 'var(--border-color)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Назад</span>
              </button>

              <span className="font-mono-id text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                {sessionIdx + 1} / {items.length}
              </span>

              {sessionIdx < items.length - 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSessionIdx((i) => Math.min(items.length - 1, i + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex min-h-11 items-center gap-1 rounded-lg px-3.5 py-2 text-xs font-semibold text-white sm:px-4"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <span className="sm:hidden">Далее</span>
                  <span className="hidden sm:inline">Следующее задание</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setSessionFinished(true)}
                  className="flex min-h-11 items-center gap-1 rounded-lg px-3.5 py-2 text-xs font-semibold text-white sm:px-4"
                  style={{ backgroundColor: 'var(--success)' }}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Завершить</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  const { forecast, activity, overview, masteryByNumber, recommendations, weakKesTopics } = adaptive;

  return (
    <div className="space-y-5">
      {/* Баннер облачной синхронизации для гостей */}
      {!user && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
          style={{
            borderColor: 'var(--accent-border)',
            backgroundColor: 'var(--accent-soft)',
          }}
        >
          <div className="flex items-center gap-2.5 text-xs">
            <CloudUpload className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>
              <strong>Гостевой режим:</strong> ваш план уже работает на основе локальной статистики.
              Создайте профиль за 10 секунд, чтобы сохранять прогресс на всех устройствах.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Войти или создать профиль
          </button>
        </div>
      )}

      {/* Верхняя сводка: цель на день, серия, отсчёт до ЕГЭ и прогноз балла */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {/* Прогресс за сегодня */}
        <div
          className="flex flex-col justify-between rounded-xl border p-3 sm:p-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor:
              activity.solvedToday >= activity.dailyGoal
                ? 'var(--success-border)'
                : goalEditorOpen
                  ? 'var(--accent)'
                  : 'var(--border-color)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="truncate text-[11px] font-medium sm:text-xs" style={{ color: 'var(--text-muted)' }}>
              Решено сегодня
            </span>
            <button
              type="button"
              onClick={handleOpenGoalEditor}
              aria-expanded={goalEditorOpen}
              className="shrink-0 text-[10px] font-semibold underline underline-offset-2 sm:text-[11px]"
              style={{ color: 'var(--accent)' }}
            >
              Изменить
            </button>
          </div>
          <div className="mt-1.5 flex items-center gap-2.5 sm:gap-3">
            <DailyProgressRing pct={activity.dailyProgressPct} />
            <div className="min-w-0">
              <div className="font-mono-id text-lg font-bold sm:text-xl">
                {activity.solvedToday} / {activity.dailyGoal}
              </div>
              {activity.solvedToday >= activity.dailyGoal ? (
                <div
                  className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold sm:text-[11px]"
                  style={{ color: 'var(--success)' }}
                >
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                  <span className="truncate">Цель выполнена!</span>
                </div>
              ) : (
                <div className="truncate text-[10px] sm:text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  {activity.dailyProgressPct}% цели
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Серия дней */}
        <div
          className="rounded-xl border p-3 sm:p-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium sm:text-xs" style={{ color: 'var(--text-muted)' }}>
            <Flame className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" style={{ color: 'var(--warning)' }} />
            <span className="truncate">Серия занятий</span>
          </div>
          <div className="font-mono-id mt-1.5 text-xl font-bold sm:text-2xl">
            {activity.currentDayStreak} дн.
          </div>
          <div className="mt-0.5 text-[10px] leading-snug sm:text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Рекорд: {activity.bestDayStreak} дн. • Подряд: {activity.answerStreak}
          </div>
        </div>

        {/* Обратный отсчёт до ЕГЭ */}
        <div
          className="rounded-xl border p-3 sm:p-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="flex min-w-0 items-center gap-1 text-[11px] font-medium sm:gap-1.5 sm:text-xs" style={{ color: 'var(--text-muted)' }}>
              <Calendar className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" style={{ color: 'var(--accent)' }} />
              <span className="truncate">До экзамена</span>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="shrink-0 text-[10px] font-semibold underline underline-offset-2 sm:text-[11px]"
              style={{ color: 'var(--accent)' }}
            >
              Изм.
            </button>
          </div>
          {forecast.daysUntilExam !== null ? (
            <>
              <div className="font-mono-id mt-1.5 text-xl font-bold sm:text-2xl">
                {forecast.daysUntilExam > 0 ? `${forecast.daysUntilExam} дн.` : 'Сегодня'}
              </div>
              <div className="mt-0.5 truncate text-[10px] sm:text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                ЕГЭ: {forecast.examDate}
              </div>
            </>
          ) : (
            <div className="mt-1.5">
              <div className="text-xs font-semibold sm:text-sm">Дата не задана</div>
              <button
                type="button"
                onClick={onOpenSettings}
                className="mt-1 text-left text-[10px] font-medium underline underline-offset-2 sm:text-[11px]"
                style={{ color: 'var(--accent)' }}
              >
                Указать дату ЕГЭ →
              </button>
            </div>
          )}
        </div>

        {/* Прогноз балла ЕГЭ vs Цель */}
        <div
          className="rounded-xl border p-3 sm:p-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--accent-border)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="flex min-w-0 items-center gap-1 text-[11px] font-medium sm:gap-1.5 sm:text-xs" style={{ color: 'var(--text-muted)' }}>
              <Target className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" style={{ color: 'var(--accent)' }} />
              <span className="truncate">Прогноз ЕГЭ</span>
            </div>
            <div className="flex items-center gap-1">
              {forecast.forecastConfidence !== 'none' && (
                <span
                  title={forecast.forecastLabel}
                  className="rounded-full border px-1.5 py-0.5 text-[9px] font-bold sm:text-[10px]"
                  style={{
                    borderColor:
                      forecast.forecastConfidence === 'high'
                        ? 'var(--success-border)'
                        : forecast.forecastConfidence === 'medium'
                          ? 'var(--warning-border)'
                          : 'var(--border-color)',
                    backgroundColor:
                      forecast.forecastConfidence === 'high'
                        ? 'var(--success-soft)'
                        : forecast.forecastConfidence === 'medium'
                          ? 'var(--warning-soft)'
                          : 'var(--bg-subtle)',
                    color:
                      forecast.forecastConfidence === 'high'
                        ? 'var(--success)'
                        : forecast.forecastConfidence === 'medium'
                          ? 'var(--warning)'
                          : 'var(--text-secondary)',
                  }}
                >
                  {forecast.forecastConfidence === 'high'
                    ? 'Точный'
                    : forecast.forecastConfidence === 'medium'
                      ? 'Средний'
                      : 'Предв.'}
                </span>
              )}
              <button
                type="button"
                onClick={onOpenSettings}
                title="Настроить целевой балл"
                className="shrink-0 rounded p-1 hover:opacity-75"
                style={{ color: 'var(--text-muted)' }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline gap-1">
            <span className="font-mono-id text-xl font-bold sm:text-2xl" style={{ color: 'var(--accent)' }}>
              ~{forecast.estimatedSecondaryScore}
            </span>
            <span className="font-mono-id text-xs font-semibold sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              / {forecast.targetScore}
            </span>
          </div>
          <div
            title={forecast.forecastLabel}
            className="mt-0.5 text-[10px] leading-snug sm:text-[11px]"
            style={{ color: 'var(--text-secondary)' }}
          >
            {forecast.forecastConfidence === 'none'
              ? 'Нет попыток · пройдите диагностику'
              : `${forecast.studiedNumbersCount}/27 тем${forecast.studiedAccuracyPct !== null ? ` • ${forecast.studiedAccuracyPct}%` : ''} · база ${forecast.confirmedSecondaryScore} б.`}
          </div>
        </div>
      </div>

      {/* Инлайн-редактор дневной цели (1–200 заданий в день) */}
      {goalEditorOpen && (
        <form
          onSubmit={(e) => void handleSubmitDailyGoal(e)}
          className="no-scroll-anchor space-y-3 rounded-xl border p-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--accent-border)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">Дневная цель (заданий в день)</h3>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Выберите готовый темп или задайте любое число от {MIN_DAILY_GOAL} до {MAX_DAILY_GOAL}.
              </p>
            </div>
            <span className="font-mono-id text-xs font-semibold" style={{ color: 'var(--accent)' }}>
              Сейчас: {activity.dailyGoal} в день
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Готовые цели на день">
            {DAILY_GOAL_PRESETS.map((preset) => {
              const active = Number(goalInput.trim()) === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setGoalInput(String(preset));
                    setGoalError(null);
                  }}
                  className="font-mono-id min-h-10 min-w-11 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors sm:min-h-8"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-page)',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  {preset}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1 sm:max-w-56">
              <label
                htmlFor="plan-custom-daily-goal"
                className="mb-1 block text-xs font-semibold"
                style={{ color: 'var(--text-secondary)' }}
              >
                Своя цель ({MIN_DAILY_GOAL}–{MAX_DAILY_GOAL})
              </label>
              <input
                id="plan-custom-daily-goal"
                type="number"
                inputMode="numeric"
                min={MIN_DAILY_GOAL}
                max={MAX_DAILY_GOAL}
                step={1}
                value={goalInput}
                onChange={(e) => {
                  setGoalInput(e.target.value);
                  if (goalError) setGoalError(null);
                }}
                className="font-mono-id min-h-11 w-full rounded-lg border px-3 py-2 text-base font-semibold focus:outline-none sm:min-h-9 sm:text-sm"
                style={{
                  borderColor: goalError ? 'var(--danger)' : 'var(--border-strong)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={goalSaving}
                className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 sm:min-h-9 sm:flex-initial"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {goalSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Сохранить</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setGoalEditorOpen(false);
                  setGoalError(null);
                }}
                className="min-h-11 rounded-lg border px-3.5 py-2 text-xs font-semibold sm:min-h-9"
                style={{
                  borderColor: 'var(--border-color)',
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                Отмена
              </button>
            </div>
          </div>

          {goalError && (
            <p className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
              {goalError}
            </p>
          )}
        </form>
      )}

      {/* Карточки запуска умных тренировок */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Главный CTA-блок */}
        <div
          className="flex flex-col justify-between rounded-xl border p-5 lg:col-span-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--accent-border)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Sparkles className="h-3 w-3" />
                <span>Рекомендовано сейчас</span>
              </span>
              <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                Изучено номеров: {overview.testedNumbersCount} из 27 • Уверенно: {overview.masteredCount}
              </span>
            </div>

            <h2 className="mt-2.5 font-serif-editorial text-xl font-bold">
              {adaptive.needsDiagnostic
                ? 'Стартовая диагностика уровня (12 заданий)'
                : 'Оптимальная тренировка (12 заданий)'}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {adaptive.needsDiagnostic
                ? 'Пройдите короткую диагностику по ключевым блокам ЕГЭ (орфография, пунктуация, нормы речи и работа с текстом), чтобы система точно определила ваши слабые темы и составила персональный маршрут.'
                : 'Адаптивный подбор заданий на основе вашей статистики: ~50% критичных тем и прошлых ошибок, ~30% тем на закреплении и ~20% свежего повторения без уже решённых сегодня карточек.'}
            </p>

            {/* Главные точки роста балла */}
            {forecast.topScoreBoosters.length > 0 && (
              <div className="mt-3.5 flex flex-wrap items-center gap-1.5 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>Быстрее всего поднимут балл:</span>
                {forecast.topScoreBoosters.slice(0, 4).map((b) => (
                  <button
                    key={b.egeNumber}
                    type="button"
                    onClick={() =>
                      void startSmartSession({
                        mode: 'weak_spots',
                        count: 10,
                        egeNumbers: [b.egeNumber],
                      })
                    }
                    className="font-mono-id rounded-full border px-2 py-0.5 text-[11px] font-semibold transition-opacity hover:opacity-80"
                    style={{
                      borderColor: 'var(--accent-border)',
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    №{b.egeNumber} (+{b.estimatedSecondaryGain} б.)
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={loadingSession}
              onClick={() =>
                void startSmartSession({
                  mode: adaptive.needsDiagnostic ? 'diagnostic' : 'optimal',
                  count: 12,
                })
              }
              className="flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {loadingSession ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              <span>
                {adaptive.needsDiagnostic
                  ? 'Начать стартовую диагностику (12)'
                  : 'Оптимальная тренировка (12 заданий)'}
              </span>
            </button>

            {adaptive.needsDiagnostic && (
              <button
                type="button"
                disabled={loadingSession}
                onClick={() => void startSmartSession({ mode: 'optimal', count: 12 })}
                className="rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors hover:opacity-85 disabled:opacity-50"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                Оптимальная тренировка
              </button>
            )}
          </div>
        </div>

        {/* Быстрые прицельные режимы */}
        <div
          className="flex flex-col justify-between gap-2.5 rounded-xl border p-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
            Специальные режимы
          </div>

          <button
            type="button"
            disabled={loadingSession}
            onClick={() => void startSmartSession({ mode: 'weak_spots', count: 12 })}
            className="flex items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:opacity-90 disabled:opacity-50"
            style={{
              borderColor: 'var(--danger-border)',
              backgroundColor: 'var(--danger-soft)',
            }}
          >
            <Zap className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--danger)' }} />
            <div className="min-w-0">
              <div className="text-xs font-bold" style={{ color: 'var(--danger)' }}>
                Удар по слабым местам
              </div>
              <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Только задания с низкой точностью и активными ошибками ({overview.criticalCount} крит. тем)
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={loadingSession}
            onClick={() => void startSmartSession({ mode: 'spaced_review', count: 10 })}
            className="flex items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:opacity-90 disabled:opacity-50"
            style={{
              borderColor: 'var(--warning-border)',
              backgroundColor: 'var(--warning-soft)',
            }}
          >
            <RefreshCw className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--warning)' }} />
            <div className="min-w-0">
              <div className="text-xs font-bold" style={{ color: 'var(--warning)' }}>
                Интервальное повторение
              </div>
              <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Освежить забытые правила и повторно проверить прошлые ошибки
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={loadingSession}
            onClick={() => void startSmartSession({ mode: 'diagnostic', count: 15 })}
            className="flex items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:opacity-90 disabled:opacity-50"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            <Compass className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <div className="min-w-0">
              <div className="text-xs font-bold">Стартовая диагностика (15)</div>
              <div className="mt-0.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Широкий срез по основным номерам ЕГЭ №1–26
              </div>
            </div>
          </button>
        </div>
      </div>

      {sessionError && (
        <div
          className="flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium"
          style={{
            borderColor: 'var(--danger-border)',
            backgroundColor: 'var(--danger-soft)',
            color: 'var(--danger)',
          }}
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{sessionError}</span>
        </div>
      )}

      {/* Быстрая тренировка по любому номеру №1–26 и блиц-карточки */}
      <QuickDrillLauncher
        masteryByNumber={masteryByNumber}
        loading={loadingSession}
        onStartQuickDrill={(num, count, format22) =>
          void startSmartSession({
            mode: 'weak_spots',
            count,
            egeNumbers: [num],
            format22,
          })
        }
        onStartBlitz={onStartBlitz}
        onOpenDictionaries={(tab) => onOpenDictionaries(tab)}
      />

      {/* Что подтянуть в первую очередь */}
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
              Что подтянуть в первую очередь
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              Темы и подтемы КЭС, отработка которых даст максимальный прирост к результату ЕГЭ.
            </p>
          </div>
          {overview.activeMistakesTotal > 0 && (
            <span
              className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                borderColor: 'var(--danger-border)',
                backgroundColor: 'var(--danger-soft)',
                color: 'var(--danger)',
              }}
            >
              Активных ошибок: {overview.activeMistakesTotal}
            </span>
          )}
        </div>

        <div className="mt-4 space-y-2.5">
          {recommendations.map((rec) => {
            const tier = TIER_STYLES[rec.statusTier];
            const barPct = rec.accuracy !== null ? rec.accuracy : 0;
            return (
              <div
                key={rec.id}
                className="flex flex-col justify-between gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center"
                style={{
                  borderColor: 'var(--border-color)',
                  backgroundColor: 'var(--bg-page)',
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-full border px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        borderColor: tier.border,
                        backgroundColor: tier.bg,
                        color: tier.text,
                      }}
                    >
                      {tier.shortLabel}
                    </span>
                    <h3 className="text-sm font-bold">{rec.title}</h3>
                    {rec.accuracy !== null && (
                      <span
                        className="font-mono-id text-xs font-bold"
                        style={{ color: tier.text }}
                      >
                        {rec.accuracy}%
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {rec.reason}
                  </p>
                  <div
                    className="mt-2 h-1.5 w-full max-w-xs overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--bg-subtle)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: tier.text,
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:flex-wrap sm:items-center">
                  <button
                    type="button"
                    disabled={loadingSession}
                    onClick={() => {
                      if (rec.action.kind === 'filter_bank') {
                        onJumpToBank({
                          egeNumbers: rec.action.egeNumbers,
                          theme: rec.action.theme,
                        });
                      } else {
                        void startSmartSession({
                          mode: 'weak_spots',
                          count: 10,
                          egeNumbers: rec.action.egeNumbers,
                          theme: rec.action.theme,
                        });
                      }
                    }}
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 sm:min-h-0 sm:px-3.5"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Play className="h-3.5 w-3.5 shrink-0" />
                    <span>Отработать</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onJumpToBank({
                        egeNumbers: rec.action.egeNumbers,
                        theme: rec.action.theme,
                      })
                    }
                    title="Открыть задания этой темы в банке ФИПИ"
                    className="flex min-h-11 items-center justify-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium sm:min-h-0"
                    style={{
                      borderColor: 'var(--border-color)',
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0" />
                    <span>В банк</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Разбор слабых подтем КЭС */}
        {weakKesTopics.length > 0 && (
          <div className="mt-5 border-t pt-4" style={{ borderColor: 'var(--border-color)' }}>
            <h3 className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Проблемные подтемы КЭС ФИПИ
            </h3>
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              {weakKesTopics.slice(0, 6).map((kes) => (
                <button
                  key={kes.theme}
                  type="button"
                  onClick={() =>
                    void startSmartSession({
                      mode: 'weak_spots',
                      count: 10,
                      theme: kes.theme,
                    })
                  }
                  className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors hover:opacity-90"
                  style={{
                    borderColor: kes.accuracy < 60 ? 'var(--danger-border)' : 'var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{kes.theme}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Ошибок: {kes.wrong} из {kes.attempts}
                      {kes.egeNumbers.length > 0 ? ` • №${kes.egeNumbers.join(', ')}` : ''}
                    </div>
                  </div>
                  <span
                    className="font-mono-id shrink-0 text-xs font-bold"
                    style={{
                      color: kes.accuracy < 60 ? 'var(--danger)' : 'var(--warning)',
                    }}
                  >
                    {kes.accuracy}%
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Карта готовности по заданиям №1–27 */}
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
              Карта готовности по номерам ЕГЭ (№1–27)
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              Нажмите на любой номер, чтобы запустить быструю тренировку по этой теме.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {(['critical', 'needs_work', 'untested', 'mastered'] as const).map((tier) => (
              <span key={tier} className="flex items-center gap-1">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-xs border"
                  style={{
                    backgroundColor: TIER_STYLES[tier].bg,
                    borderColor: TIER_STYLES[tier].border,
                  }}
                />
                {TIER_STYLES[tier].shortLabel}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-9">
          {masteryByNumber.map((m) => {
            const tier = TIER_STYLES[m.statusTier];
            return (
              <button
                key={m.egeNumber}
                type="button"
                title={`№${m.egeNumber} ${m.shortTitle} — ${m.statusLabel}${m.accuracy !== null ? ` (${m.accuracy}%, решено ${m.attempts})` : ''}`}
                onClick={() => {
                  if (m.egeNumber === 27) {
                    onJumpToBank({ egeNumbers: [27] });
                  } else {
                    void startSmartSession({
                      mode: 'weak_spots',
                      count: 10,
                      egeNumbers: [m.egeNumber],
                    });
                  }
                }}
                className="flex flex-col items-center justify-center rounded-lg border p-2.5 text-center transition-transform hover:scale-[1.02]"
                style={{
                  backgroundColor: tier.bg,
                  borderColor: tier.border,
                  color: tier.text,
                }}
              >
                <span className="font-mono-id text-sm font-bold">№{m.egeNumber}</span>
                <span className="font-mono-id mt-0.5 text-[11px] font-semibold">
                  {m.accuracy !== null ? `${m.masteryScore}%` : '—'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 30-дневный календарь активности */}
      <ActivityHeatmap
        days={activity.last30Days}
        currentDayStreak={activity.currentDayStreak}
        bestDayStreak={activity.bestDayStreak}
        dailyGoal={activity.dailyGoal}
      />
    </div>
  );
}
