import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { CheckCircle2, Play, Loader2, ArrowLeft, RefreshCw } from 'lucide-react';
import { isCorrectStatus } from '@shared/progressMerge.js';
import type { AttemptSource, FipiTask, UserProgressStore } from '../types';
import { fetchTasks } from '../lib/api';
import { getActiveMistakeIds } from '../lib/taskListStability';
import { TaskCard } from './TaskCard';

interface MistakesViewProps {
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
  onGoToBank: () => void;
  onOpenDictionaries?: (tab: 'orthoepy' | 'paronyms') => void;
}

export function MistakesView({
  progress,
  onToggleFavorite,
  onSaveNote,
  onRecordAttempt,
  onSelfCheck,
  onGoToBank,
  onOpenDictionaries,
}: MistakesViewProps) {
  const mistakeIds = useMemo(() => getActiveMistakeIds(progress), [progress]);

  const [tasks, setTasks] = useState<FipiTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [drillMode, setDrillMode] = useState(false);
  const [drillIdx, setDrillIdx] = useState(0);

  // Держим прогресс в ref, чтобы проверка ответа в «Работе над ошибками»
  // не вызывала повторную загрузку, не размонтировала карточки и не сбрасывала скролл.
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const requestSeqRef = useRef(0);

  const loadMistakeTasks = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    const ids = getActiveMistakeIds(progressRef.current);
    if (ids.length === 0) {
      if (seq !== requestSeqRef.current) return;
      setTasks([]);
      setDrillMode(false);
      setDrillIdx(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetchTasks({ ids, limit: 100, sort: 'ege_asc' });
      if (seq !== requestSeqRef.current) return;
      setTasks(res.items);
      setDrillIdx(0);
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadMistakeTasks();
  }, [loadMistakeTasks]);

  const favSet = useMemo(() => new Set(progress.favorites), [progress.favorites]);

  const resolvedInListCount = useMemo(
    () => tasks.filter((t) => isCorrectStatus(progress.tasks[t.fipiId]?.status)).length,
    [tasks, progress.tasks]
  );

  if (!loading && tasks.length === 0 && mistakeIds.length === 0) {
    return (
      <div
        className="flex flex-col items-center justify-center rounded-xl border px-6 py-16 text-center"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div
          className="flex h-12 w-12 items-center justify-center rounded-full"
          style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
        >
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="mt-3 font-serif-editorial text-lg font-bold">
          Неотработанных ошибок нет
        </h2>
        <p className="mt-1.5 max-w-md text-sm" style={{ color: 'var(--text-secondary)' }}>
          Все решённые задания выполнены верно — или вы ещё не приступили к решению. Любое задание с
          неверным ответом автоматически попадёт сюда, пока вы не решите его правильно.
        </p>
        <button
          type="button"
          onClick={onGoToBank}
          className="mt-5 rounded-lg px-4 py-2 text-sm font-semibold text-white"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          Перейти в банк заданий
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 sm:p-5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div>
          <h2 className="font-serif-editorial text-lg font-bold">Работа над ошибками</h2>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {mistakeIds.length > 0 ? (
              <>
                Осталось отработать: <strong>{mistakeIds.length}</strong>. Решённые задания остаются на
                месте, пока вы не нажмёте «Обновить список» или не перейдёте в другой раздел.
              </>
            ) : (
              <>
                Все задания из текущего списка отработаны верно! Нажмите «Обновить список», чтобы
                очистить решённые карточки.
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {resolvedInListCount > 0 && (
            <button
              type="button"
              onClick={() => void loadMistakeTasks()}
              className="flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-opacity hover:opacity-85"
              style={{
                borderColor: 'var(--success-border)',
                backgroundColor: 'var(--success-soft)',
                color: 'var(--success)',
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Обновить список (−{resolvedInListCount})</span>
            </button>
          )}

          {drillMode ? (
            <button
              type="button"
              onClick={() => setDrillMode(false)}
              className="flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Вернуться к списку ошибок</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDrillMode(true);
                setDrillIdx(0);
              }}
              className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Play className="h-3.5 w-3.5" />
              <span>Начать тренировку по ошибкам</span>
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div
          className="flex items-center justify-center gap-2 rounded-xl border py-14 text-sm"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
            color: 'var(--text-secondary)',
          }}
        >
          <Loader2 className="h-5 w-5 animate-spin" style={{ color: 'var(--accent)' }} />
          <span>Загружаем задания для работы над ошибками…</span>
        </div>
      ) : drillMode && tasks[drillIdx] ? (
        <div className="space-y-3">
          <div
            className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs sm:px-4 sm:py-2.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-color)',
            }}
          >
            <button
              type="button"
              disabled={drillIdx === 0}
              onClick={() => setDrillIdx((i) => Math.max(0, i - 1))}
              className="min-h-11 rounded-lg border px-3 py-2 font-semibold disabled:opacity-40 sm:min-h-0 sm:py-1.5"
              style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
            >
              ← Назад
            </button>
            <span className="font-mono-id font-bold">
              {drillIdx + 1} / {tasks.length}
            </span>
            <button
              type="button"
              disabled={drillIdx >= tasks.length - 1}
              onClick={() => setDrillIdx((i) => Math.min(tasks.length - 1, i + 1))}
              className="min-h-11 rounded-lg border px-3 py-2 font-semibold disabled:opacity-40 sm:min-h-0 sm:py-1.5"
              style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
            >
              Далее →
            </button>
          </div>
          <TaskCard
            task={tasks[drillIdx]}
            progress={progress.tasks[tasks[drillIdx].fipiId]}
            isFavorite={favSet.has(tasks[drillIdx].fipiId)}
            note={progress.notes[tasks[drillIdx].fipiId] || ''}
            onToggleFavorite={onToggleFavorite}
            onSaveNote={onSaveNote}
            onRecordAttempt={onRecordAttempt}
            onSelfCheck={onSelfCheck}
            attemptSource="mistakes"
            onOpenDictionary={onOpenDictionaries}
            defaultTextOpen={true}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {tasks.map((task, idx) => (
            <TaskCard
              key={task.fipiId}
              task={task}
              indexLabel={`#${idx + 1}`}
              progress={progress.tasks[task.fipiId]}
              isFavorite={favSet.has(task.fipiId)}
              note={progress.notes[task.fipiId] || ''}
              onToggleFavorite={onToggleFavorite}
              onSaveNote={onSaveNote}
              onRecordAttempt={onRecordAttempt}
              onSelfCheck={onSelfCheck}
              attemptSource="mistakes"
              onOpenDictionary={onOpenDictionaries}
            />
          ))}
        </div>
      )}
    </div>
  );
}
