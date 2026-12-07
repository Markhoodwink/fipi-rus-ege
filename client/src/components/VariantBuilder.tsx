import { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Sliders,
  Timer,
  Play,
  CheckCheck,
  Loader2,
  RotateCcw,
  Award,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { EGE_META_BY_NUMBER } from '@shared/egeMeta.js';
import { isCorrectStatus } from '@shared/progressMerge.js';
import type {
  AttemptSource,
  CheckAnswerResponse,
  FipiTask,
  MetaResponse,
  RevealCacheResponse,
  UserProgressStore,
  VariantHistoryItem,
} from '../types';
import { checkAnswer, generateVariant, revealCachedAnswer } from '../lib/api';
import { formatDuration, primaryToTestScore } from '../lib/egeScoring';
import { TaskCard } from './TaskCard';

const FULL_EXAM_SECONDS = 3 * 3600 + 30 * 60; // 3 часа 30 минут

interface VariantBuilderProps {
  meta: MetaResponse;
  progress: UserProgressStore;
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
  onRecordVariant: (variant: VariantHistoryItem) => void;
  onOpenDictionaries?: (tab: 'orthoepy' | 'paronyms') => void;
}

export function VariantBuilder({
  meta,
  progress,
  onToggleFavorite,
  onSaveNote,
  onRecordAttempt,
  onSelfCheck,
  onRecordVariant,
  onOpenDictionaries,
}: VariantBuilderProps) {
  const [setupMode, setSetupMode] = useState<'full' | 'custom'>('full');
  const [customNumbers, setCustomNumbers] = useState<number[]>([9, 10, 11, 12]);
  const [customCount, setCustomCount] = useState(10);
  const [preferUnsolved, setPreferUnsolved] = useState(true);
  const [useTimer, setUseTimer] = useState(true);

  const [activeTasks, setActiveTasks] = useState<FipiTask[]>([]);
  const [activeMode, setActiveMode] = useState<'full' | 'custom'>('full');
  const [activeIdx, setActiveIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Record<string, CheckAnswerResponse>>({});
  const [reviewReveals, setReviewReveals] = useState<Record<string, RevealCacheResponse>>({});
  const [openExplanations, setOpenExplanations] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(FULL_EXAM_SECONDS);
  const [startedAtMs, setStartedAtMs] = useState<number>(() => Date.now());
  const [essaySelfScore, setEssaySelfScore] = useState<number>(0);

  // Обратный отсчёт экзаменационного таймера
  useEffect(() => {
    if (activeTasks.length === 0 || submitted || !useTimer || activeMode !== 'full') return;
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [activeTasks.length, submitted, useTimer, activeMode]);

  const solvedIds = useMemo(
    () =>
      Object.values(progress.tasks)
        .filter((t) => isCorrectStatus(t.status))
        .map((t) => t.fipiId),
    [progress.tasks]
  );

  const favSet = useMemo(() => new Set(progress.favorites), [progress.favorites]);

  const handleStart = async (mode: 'full' | 'custom') => {
    setLoading(true);
    setError(null);
    try {
      const res = await generateVariant({
        mode,
        egeNumbers: mode === 'custom' ? customNumbers : undefined,
        count: mode === 'custom' ? customCount : undefined,
        excludeIds: preferUnsolved ? solvedIds : [],
      });
      if (!res.tasks.length) {
        setError('Не удалось подобрать задания для выбранных параметров.');
        return;
      }
      setActiveTasks(res.tasks);
      setActiveMode(mode);
      setActiveIdx(0);
      setAnswers({});
      setResults({});
      setReviewReveals({});
      setOpenExplanations({});
      setSubmitted(false);
      setEssaySelfScore(0);
      setSecondsLeft(FULL_EXAM_SECONDS);
      setStartedAtMs(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка при сборке варианта.');
    } finally {
      setLoading(false);
    }
  };

  const handleBatchSubmit = async () => {
    setSubmitting(true);
    const nextResults: Record<string, CheckAnswerResponse> = {};

    for (const task of activeTasks) {
      if (task.answerType === 'extended' || !task.canAutoCheck) {
        nextResults[task.fipiId] = {
          correct: null,
          source: 'self_check',
          message: 'Сочинение (№27) оценивается самостоятельно по критериям К1–К10 (до 22 баллов).',
        };
        continue;
      }
      const raw = (answers[task.fipiId] || '').trim();
      if (!raw) {
        nextResults[task.fipiId] = {
          correct: false,
          source: 'validation',
          message: 'Ответ не был дан.',
        };
        continue;
      }
      try {
        const res = await checkAnswer(task.fipiId, raw);
        nextResults[task.fipiId] = res;
        onRecordAttempt(task.fipiId, task.egeNumber, raw, res.correct, {
          source: 'variant',
          kesCodes: task.kesCodes,
          themes: task.themes,
        });
      } catch {
        nextResults[task.fipiId] = {
          correct: null,
          source: 'unavailable',
          message: 'Не удалось проверить это задание через ФИПИ.',
        };
      }
    }

    // Сохраняем завершённый вариант в историю
    let correctCount = 0;
    let primaryPoints = 0;
    const perEgeBreakdown: Record<string, { total: number; correct: number }> = {};

    for (const task of activeTasks) {
      const metaItem = task.egeNumber ? EGE_META_BY_NUMBER[task.egeNumber] : null;
      const weight = metaItem?.maxScore ?? 1;
      const numKey = String(task.egeNumber || 0);
      if (task.answerType === 'extended') continue;
      if (!perEgeBreakdown[numKey]) perEgeBreakdown[numKey] = { total: 0, correct: 0 };
      perEgeBreakdown[numKey].total += 1;
      if (nextResults[task.fipiId]?.correct === true) {
        correctCount += 1;
        primaryPoints += weight;
        perEgeBreakdown[numKey].correct += 1;
      }
    }

    const durationSec = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));
    onRecordVariant({
      id: `var_${Date.now()}_${Math.random().toString(16).slice(2, 6)}`,
      completedAt: new Date().toISOString(),
      mode: activeMode,
      primaryScore: primaryPoints,
      secondaryScore: activeMode === 'full' ? primaryToTestScore(primaryPoints) : null,
      totalTasks: activeTasks.length,
      correctCount,
      durationSec,
      perEgeBreakdown,
    });

    // Подгружаем официальные ответы и разборы для ошибочных и пропущенных заданий
    const missedTasks = activeTasks.filter(
      (t) =>
        t.answerType !== 'extended' &&
        t.canAutoCheck &&
        nextResults[t.fipiId]?.correct !== true &&
        (t.hasVerifiedAnswer || t.hasCachedAnswer)
    );
    const nextReveals: Record<string, RevealCacheResponse> = {};
    if (missedTasks.length > 0) {
      await Promise.all(
        missedTasks.map(async (t) => {
          try {
            nextReveals[t.fipiId] = await revealCachedAnswer(t.fipiId);
          } catch {
            // Игнорируем ошибку отдельного разбора
          }
        })
      );
    }

    setResults(nextResults);
    setReviewReveals(nextReveals);
    setSubmitted(true);
    setSubmitting(false);
  };

  const summary = useMemo(() => {
    if (!submitted) return null;
    let correctCount = 0;
    let autoCount = 0;
    let primaryPoints = 0;
    let maxAutoPoints = 0;
    let hasEssay = false;

    for (const task of activeTasks) {
      const metaItem = task.egeNumber ? EGE_META_BY_NUMBER[task.egeNumber] : null;
      const weight = metaItem?.maxScore ?? 1;
      if (task.answerType === 'extended') {
        hasEssay = true;
        continue;
      }
      autoCount++;
      maxAutoPoints += weight;
      const r = results[task.fipiId];
      if (r?.correct === true) {
        correctCount++;
        primaryPoints += weight;
      }
    }

    const totalPrimary = primaryPoints + (hasEssay ? essaySelfScore : 0);
    const maxTotalPrimary = maxAutoPoints + (hasEssay ? 22 : 0);
    const testScore = activeMode === 'full' ? primaryToTestScore(totalPrimary) : null;

    return {
      correctCount,
      autoCount,
      primaryPoints,
      maxAutoPoints,
      hasEssay,
      totalPrimary,
      maxTotalPrimary,
      testScore,
    };
  }, [submitted, activeTasks, results, essaySelfScore, activeMode]);

  const toggleCustomNumber = (num: number) => {
    setCustomNumbers((prev) =>
      prev.includes(num) ? prev.filter((n) => n !== num) : [...prev, num].sort((a, b) => a - b)
    );
  };

  // Экран настройки варианта
  if (activeTasks.length === 0) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          {/* Карточка 1: Полный вариант ЕГЭ */}
          <div
            className="flex flex-col justify-between rounded-xl border p-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: setupMode === 'full' ? 'var(--accent)' : 'var(--border-color)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div>
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5" style={{ color: 'var(--accent)' }} />
                <h2 className="font-serif-editorial text-lg font-bold">
                  Полный вариант ЕГЭ (1–27)
                </h2>
              </div>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Полноценный КИМ из 27 заданий открытого банка ФИПИ со связными текстами,
                экзаменационным таймером и ориентировочным переводом первичных баллов в 100-балльную
                шкалу.
              </p>

              <div className="mt-4 space-y-2 text-xs">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={useTimer}
                    onChange={(e) => setUseTimer(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>Включить таймер экзамена (3 часа 30 минут)</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={preferUnsolved}
                    onChange={(e) => setPreferUnsolved(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>Подбирать в первую очередь нерешённые задания</span>
                </label>
              </div>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setSetupMode('full');
                void handleStart('full');
              }}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {loading && setupMode === 'full' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              <span>Собрать полный вариант ЕГЭ</span>
            </button>
          </div>

          {/* Карточка 2: Конструктор тренировки */}
          <div
            className="flex flex-col justify-between rounded-xl border p-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: setupMode === 'custom' ? 'var(--accent)' : 'var(--border-color)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div>
              <div className="flex items-center gap-2">
                <Sliders className="h-5 w-5" style={{ color: 'var(--accent)' }} />
                <h2 className="font-serif-editorial text-lg font-bold">
                  Конструктор тренировки
                </h2>
              </div>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Выберите нужные номера заданий ЕГЭ и количество вопросов для прицельной отработки
                сложных тем (например, орфография №9–12 или пунктуация №16–21).
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {meta.presetGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setSetupMode('custom');
                      setCustomNumbers(g.numbers);
                    }}
                    className="rounded-md border px-2 py-1 text-[11px] font-medium"
                    style={{
                      borderColor: 'var(--border-color)',
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-7 gap-1 sm:grid-cols-9">
                {meta.egeDirectory.map((item) => {
                  const selected = customNumbers.includes(item.number);
                  return (
                    <button
                      key={item.number}
                      type="button"
                      onClick={() => {
                        setSetupMode('custom');
                        toggleCustomNumber(item.number);
                      }}
                      title={`№${item.number} — ${item.shortTitle}`}
                      className="rounded border py-1 text-xs font-semibold transition-colors"
                      style={{
                        borderColor: selected ? 'var(--accent)' : 'var(--border-color)',
                        backgroundColor: selected ? 'var(--accent)' : 'var(--bg-page)',
                        color: selected ? '#FFFFFF' : 'var(--text-primary)',
                      }}
                    >
                      {item.number}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span style={{ color: 'var(--text-secondary)' }}>Количество заданий:</span>
                {[5, 10, 15, 20, 30].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => {
                      setSetupMode('custom');
                      setCustomCount(cnt);
                    }}
                    className="rounded-md border px-2.5 py-1 font-semibold"
                    style={{
                      borderColor: customCount === cnt ? 'var(--accent)' : 'var(--border-color)',
                      backgroundColor: customCount === cnt ? 'var(--accent-soft)' : 'var(--bg-page)',
                      color: customCount === cnt ? 'var(--accent)' : 'var(--text-primary)',
                    }}
                  >
                    {cnt}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={loading || customNumbers.length === 0}
              onClick={() => {
                setSetupMode('custom');
                void handleStart('custom');
              }}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50"
              style={{
                borderColor: 'var(--accent)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              {loading && setupMode === 'custom' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              <span>
                Начать тренировку ({customCount} шт. из {customNumbers.length} тем)
              </span>
            </button>
          </div>
        </div>

        {error && (
          <div
            className="rounded-xl border p-4 text-sm"
            style={{
              borderColor: 'var(--danger-border)',
              backgroundColor: 'var(--danger-soft)',
              color: 'var(--danger)',
            }}
          >
            {error}
          </div>
        )}
      </div>
    );
  }

  // Активный режим прохождения варианта
  const currentTask = activeTasks[activeIdx] || activeTasks[0];
  const answeredCount = activeTasks.filter(
    (t) => t.answerType !== 'extended' && Boolean((answers[t.fipiId] || '').trim())
  ).length;
  const totalAutoTasks = activeTasks.filter((t) => t.answerType !== 'extended').length;

  return (
    <div className="space-y-4">
      {/* Панель управления вариантом */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div>
          <h2 className="font-serif-editorial text-base font-bold sm:text-lg">
            {activeMode === 'full' ? 'Полный вариант ЕГЭ по русскому языку' : 'Тематическая тренировка'}
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Заполнено ответов: {answeredCount} из {totalAutoTasks}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeMode === 'full' && useTimer && (
            <div
              className="font-mono-id flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold"
              style={{
                borderColor: secondsLeft < 600 ? 'var(--danger-border)' : 'var(--border-color)',
                backgroundColor: secondsLeft < 600 ? 'var(--danger-soft)' : 'var(--bg-subtle)',
                color: secondsLeft < 600 ? 'var(--danger)' : 'var(--text-primary)',
              }}
            >
              <Timer className="h-4 w-4" />
              <span>{formatDuration(secondsLeft)}</span>
            </div>
          )}

          {!submitted ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleBatchSubmit()}
              className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Проверяем через ФИПИ…</span>
                </>
              ) : (
                <>
                  <CheckCheck className="h-4 w-4" />
                  <span>Завершить и проверить вариант</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTasks([])}
              className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Собрать новый вариант</span>
            </button>
          )}

          {!submitted && (
            <button
              type="button"
              onClick={() => setActiveTasks([])}
              className="rounded-lg border px-3 py-2 text-xs font-medium"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              Выйти
            </button>
          )}
        </div>
      </div>

      {/* Итоговая сводка после проверки */}
      {submitted && summary && (
        <div
          className="rounded-xl border p-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--accent-border)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className="flex h-11 w-11 items-center justify-center rounded-xl"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <Award className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-serif-editorial text-lg font-bold">Результаты проверки</h3>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Верно решено заданий части 1: {summary.correctCount} из {summary.autoCount}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="text-center">
                <div className="font-mono-id text-2xl font-bold" style={{ color: 'var(--accent)' }}>
                  {summary.totalPrimary} / {summary.maxTotalPrimary}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  первичных баллов
                </div>
              </div>

              {summary.testScore !== null && (
                <div className="text-center">
                  <div className="font-mono-id text-2xl font-bold" style={{ color: 'var(--success)' }}>
                    ~{summary.testScore}
                  </div>
                  <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    из 100 (прогноз ЕГЭ)
                  </div>
                </div>
              )}
            </div>
          </div>

          {summary.hasEssay && (
            <div
              className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3.5 text-xs"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <label htmlFor="essay-self-score" style={{ color: 'var(--text-secondary)' }}>
                Самооценка сочинения (№27, от 0 до 22 баллов) для пересчёта итогового балла:
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="essay-self-score"
                  type="range"
                  min={0}
                  max={22}
                  value={essaySelfScore}
                  onChange={(e) => setEssaySelfScore(Number(e.target.value))}
                  className="w-36 accent-[var(--accent)]"
                />
                <span className="font-mono-id w-12 text-right font-bold">
                  {essaySelfScore} / 22
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Разбор ошибок и пропущенных заданий после завершения варианта */}
      {submitted &&
        summary &&
        activeTasks.some(
          (t) => t.answerType !== 'extended' && t.canAutoCheck && results[t.fipiId]?.correct !== true
        ) && (
          <div
            className="space-y-3 rounded-xl border p-4 sm:p-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-color)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-serif-editorial text-base font-bold">
                Разбор ошибок и пропущенных заданий
              </h3>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Нажмите на номер, чтобы перейти к карточке задания
              </span>
            </div>

            <div className="space-y-2.5">
              {activeTasks.map((task, idx) => {
                if (task.answerType === 'extended' || !task.canAutoCheck) return null;
                const res = results[task.fipiId];
                if (res?.correct === true) return null;
                const userAns = (answers[task.fipiId] || '').trim();
                const rev = reviewReveals[task.fipiId];
                const isExpOpen = Boolean(openExplanations[task.fipiId]);

                return (
                  <div
                    key={`${task.fipiId}-review-${idx}`}
                    className="rounded-lg border p-3 text-xs"
                    style={{
                      borderColor: 'var(--danger-border)',
                      backgroundColor: 'var(--bg-page)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveIdx(idx)}
                          className="font-mono-id rounded px-2 py-0.5 font-bold text-white transition-opacity hover:opacity-85"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          {task.egeNumber ? `№${task.egeNumber}` : `#${idx + 1}`}
                        </button>
                        <span className="font-mono-id" style={{ color: 'var(--text-muted)' }}>
                          {task.fipiId}
                        </span>
                        <span style={{ color: 'var(--danger)' }}>
                          Ваш ответ:{' '}
                          <strong className="font-mono-id">
                            {userAns || 'пропущено'}
                          </strong>
                        </span>
                      </div>

                      {rev?.available && rev.answer ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span style={{ color: 'var(--text-secondary)' }}>
                            Верный ответ:{' '}
                            <strong className="font-mono-id text-sm" style={{ color: 'var(--success)' }}>
                              {rev.answer}
                            </strong>
                            {rev.acceptedAnswers &&
                              rev.acceptedAnswers.filter((a) => a !== rev.answer).length > 0 && (
                                <span className="ml-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                  (также: {rev.acceptedAnswers.filter((a) => a !== rev.answer).join(', ')})
                                </span>
                              )}
                          </span>
                          {rev.explanation && (
                            <button
                              type="button"
                              onClick={() =>
                                setOpenExplanations((prev) => ({
                                  ...prev,
                                  [task.fipiId]: !prev[task.fipiId],
                                }))
                              }
                              className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold"
                              style={{
                                borderColor: 'var(--border-color)',
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--accent)',
                              }}
                            >
                              {isExpOpen ? (
                                <ChevronUp className="h-3 w-3" />
                              ) : (
                                <ChevronDown className="h-3 w-3" />
                              )}
                              <span>{isExpOpen ? 'Скрыть разбор' : 'Пояснение'}</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>
                          Проверенный ответ пока не сохранён в базе
                        </span>
                      )}
                    </div>

                    {rev?.available && rev.explanation && isExpOpen && (
                      <div
                        className="mt-2.5 rounded-md border px-3 py-2 leading-relaxed"
                        style={{
                          borderColor: 'var(--border-color)',
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                          Разбор:{' '}
                        </span>
                        {rev.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

      {/* Навигатор заданий варианта (горизонтальный скролл на мобильных) */}
      <div
        className="rounded-xl border p-2.5 sm:p-3"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
        }}
      >
        <div className="mb-2 flex items-center justify-between text-[11px] sm:hidden" style={{ color: 'var(--text-muted)' }}>
          <span>Навигация по варианту (листайте влево/вправо)</span>
          <span className="font-mono-id font-bold" style={{ color: 'var(--accent)' }}>
            {activeIdx + 1} / {activeTasks.length}
          </span>
        </div>
        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {activeTasks.map((task, idx) => {
            const isCurrent = idx === activeIdx;
            const hasAns = Boolean((answers[task.fipiId] || '').trim());
            const res = results[task.fipiId];

            let bg = 'var(--bg-page)';
            let fg = 'var(--text-primary)';
            let border = 'var(--border-color)';

            if (submitted && res) {
              if (res.correct === true) {
                bg = 'var(--success-soft)';
                fg = 'var(--success)';
                border = 'var(--success-border)';
              } else if (res.correct === false) {
                bg = 'var(--danger-soft)';
                fg = 'var(--danger)';
                border = 'var(--danger-border)';
              }
            } else if (hasAns) {
              bg = 'var(--accent-soft)';
              fg = 'var(--accent)';
              border = 'var(--accent-border)';
            }

            if (isCurrent) {
              border = 'var(--accent)';
            }

            return (
              <button
                key={`${task.fipiId}-${idx}`}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className="font-mono-id flex h-9 min-w-10 shrink-0 items-center justify-center rounded-md border px-2 text-xs font-bold transition-all sm:h-8 sm:min-w-9"
                style={{
                  backgroundColor: bg,
                  color: fg,
                  borderColor: border,
                  boxShadow: isCurrent ? '0 0 0 2px var(--accent-soft)' : 'none',
                }}
              >
                {activeMode === 'full' && task.egeNumber ? `№${task.egeNumber}` : idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Текущее задание варианта */}
      {currentTask && (
        <TaskCard
          task={currentTask}
          indexLabel={`Вопрос ${activeIdx + 1} из ${activeTasks.length}`}
          progress={progress.tasks[currentTask.fipiId]}
          isFavorite={favSet.has(currentTask.fipiId)}
          note={progress.notes[currentTask.fipiId] || ''}
          onToggleFavorite={onToggleFavorite}
          onSaveNote={onSaveNote}
          onRecordAttempt={onRecordAttempt}
          onSelfCheck={onSelfCheck}
          examMode={!submitted}
          examValue={answers[currentTask.fipiId] || ''}
          onExamValueChange={(val) =>
            setAnswers((prev) => ({ ...prev, [currentTask.fipiId]: val }))
          }
          examResult={results[currentTask.fipiId] || null}
          onOpenDictionary={onOpenDictionaries}
          defaultTextOpen={true}
        />
      )}

      {/* Кнопки перехода между заданиями */}
      <div
        className="mb-4 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 sm:border-0 sm:bg-transparent sm:p-0 md:mb-0"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
        }}
      >
        <button
          type="button"
          disabled={activeIdx === 0}
          onClick={() => {
            setActiveIdx((i) => Math.max(0, i - 1));
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="min-h-11 rounded-lg border px-3.5 py-2 text-xs font-semibold disabled:opacity-40 sm:px-4"
          style={{
            borderColor: 'var(--border-color)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <span className="sm:hidden">← Назад</span>
          <span className="hidden sm:inline">← Предыдущее задание</span>
        </button>
        <span className="font-mono-id text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
          {activeIdx + 1} / {activeTasks.length}
        </span>
        <button
          type="button"
          disabled={activeIdx >= activeTasks.length - 1}
          onClick={() => {
            setActiveIdx((i) => Math.min(activeTasks.length - 1, i + 1));
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="min-h-11 rounded-lg border px-3.5 py-2 text-xs font-semibold disabled:opacity-40 sm:px-4"
          style={{
            borderColor: 'var(--border-color)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <span className="sm:hidden">Далее →</span>
          <span className="hidden sm:inline">Следующее задание →</span>
        </button>
      </div>
    </div>
  );
}
