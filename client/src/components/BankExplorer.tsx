import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Inbox, RefreshCw, Zap } from 'lucide-react';
import type {
  AttemptSource,
  Ege22FormatFilter,
  EgeMasteryItem,
  FipiTask,
  MetaResponse,
  SortMode,
  StatusFilter,
  UserProgressStore,
} from '../types';
import { fetchTasks } from '../lib/api';
import {
  applyClientStatusAndSort,
  getClientFilterIds,
  isProgressDependentBankView,
} from '../lib/taskListStability';
import { EgeNumberStrip } from './EgeNumberStrip';
import { FilterPanel } from './FilterPanel';
import { QuickDrillLauncher } from './QuickDrillLauncher';
import { TaskCard } from './TaskCard';

interface BankExplorerProps {
  meta: MetaResponse;
  progress: UserProgressStore;
  masteryByNumber?: EgeMasteryItem[];
  initialEgeNumbers?: number[];
  initialTheme?: string;
  onClearInitialFilter?: () => void;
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
  onStartQuickDrill?: (egeNumber: number, count: number, format22?: Ege22FormatFilter) => void;
  onStartBlitz?: (mode: 'orthoepy' | 'paronyms') => void;
  onOpenDictionaries?: (tab: 'orthoepy' | 'paronyms') => void;
}

const FORMAT22_STORAGE_KEY = 'fipi_rus_ege_format22';

function loadStoredFormat22(): Ege22FormatFilter {
  if (typeof window === 'undefined') return 'new_2027';
  try {
    const raw = window.localStorage.getItem(FORMAT22_STORAGE_KEY);
    if (raw === 'new_2027' || raw === 'legacy_text' || raw === 'all') {
      return raw;
    }
  } catch {
    // Игнорируем недоступность localStorage
  }
  return 'new_2027';
}

export function BankExplorer({
  meta,
  progress,
  masteryByNumber,
  initialEgeNumbers,
  initialTheme,
  onClearInitialFilter,
  onToggleFavorite,
  onSaveNote,
  onRecordAttempt,
  onSelfCheck,
  onStartQuickDrill,
  onStartBlitz,
  onOpenDictionaries,
}: BankExplorerProps) {
  const [selectedNumbers, setSelectedNumbers] = useState<number[]>(initialEgeNumbers || []);
  const [format22, setFormat22] = useState<Ege22FormatFilter>(() => loadStoredFormat22());
  const [selectedTheme, setSelectedTheme] = useState(initialTheme || '');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [answerType, setAnswerType] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('ege_asc');
  const [shuffleSeed, setShuffleSeed] = useState<number>(() => Math.floor(Math.random() * 100000));
  const [viewMode, setViewMode] = useState<'list' | 'focus'>('list');
  const [page, setPage] = useState(1);
  const [focusIdx, setFocusIdx] = useState(0);
  const [quickOpen, setQuickOpen] = useState(false);

  const [tasks, setTasks] = useState<FipiTask[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedFilterStamp, setLoadedFilterStamp] = useState('');

  // Всегда держим актуальный прогресс в ref, чтобы ответы, заметки и закладки
  // НИКОГДА не перезапускали загрузку списка и не сбрасывали прокрутку страницы.
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const requestSeqRef = useRef(0);

  useEffect(() => {
    const hasNums = Boolean(initialEgeNumbers && initialEgeNumbers.length > 0);
    const hasTheme = Boolean(initialTheme);
    if (hasNums || hasTheme) {
      if (hasNums) setSelectedNumbers(initialEgeNumbers || []);
      if (hasTheme) setSelectedTheme(initialTheme || '');
      setPage(1);
      onClearInitialFilter?.();
    }
  }, [initialEgeNumbers, initialTheme, onClearInitialFilter]);

  // Дебаунс строки поиска (300 мс) — не дёргаем на первом рендере, если текст не менялся
  useEffect(() => {
    if (searchInput === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  const isProgressDependent = isProgressDependentBankView(statusFilter, sortMode);

  const progressFilterStamp = useMemo(() => {
    if (!isProgressDependent) return '';
    const statusParts: string[] = [];
    for (const [id, entry] of Object.entries(progress.tasks)) {
      statusParts.push(`${id}:${entry.status}`);
    }
    return `${statusParts.join(',')}|${progress.favorites.join(',')}`;
  }, [isProgressDependent, progress.tasks, progress.favorites]);

  const progressFilterStampRef = useRef(progressFilterStamp);
  progressFilterStampRef.current = progressFilterStamp;

  const needsClientPostSort =
    statusFilter === 'unsolved' ||
    sortMode === 'unsolved_first' ||
    sortMode === 'mistakes_first';

  const isEge22Selected = selectedNumbers.includes(22);

  const handleFormat22Change = (next: Ege22FormatFilter) => {
    setFormat22(next);
    setPage(1);
    try {
      window.localStorage.setItem(FORMAT22_STORAGE_KEY, next);
    } catch {
      // Игнорируем ошибку записи в localStorage
    }
  };

  const loadTasks = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    const snapshot = progressRef.current;
    const stampAtRequest = progressFilterStampRef.current;
    const clientFilterIds = getClientFilterIds(statusFilter, snapshot);

    // Если выбран фильтр по сохранённым ID (например «В избранном»), но список пуст — сразу пустой ответ
    if (clientFilterIds && clientFilterIds.length === 0) {
      if (seq !== requestSeqRef.current) return;
      setTasks([]);
      setTotal(0);
      setTotalPages(1);
      setLoadedFilterStamp(stampAtRequest);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const serverSort =
        sortMode === 'unsolved_first' || sortMode === 'mistakes_first' ? 'ege_asc' : sortMode;
      const limit = needsClientPostSort ? 100 : 20;
      const res = await fetchTasks({
        egeNumbers: selectedNumbers,
        format22: isEge22Selected ? format22 : undefined,
        theme: selectedTheme,
        answerType,
        q: debouncedSearch,
        ids: clientFilterIds || undefined,
        sort: serverSort,
        seed: sortMode === 'random' ? shuffleSeed : undefined,
        page,
        limit,
      });

      if (seq !== requestSeqRef.current) return;

      const list = applyClientStatusAndSort(res.items, statusFilter, sortMode, snapshot);

      setTasks(list);
      setTotal(statusFilter === 'unsolved' ? list.length : res.pagination.total);
      setTotalPages(res.pagination.totalPages);
      setFocusIdx(0);
      setLoadedFilterStamp(stampAtRequest);
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      setError(err instanceof Error ? err.message : 'Не удалось загрузить задания.');
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [
    selectedNumbers,
    isEge22Selected,
    format22,
    selectedTheme,
    answerType,
    debouncedSearch,
    sortMode,
    shuffleSeed,
    page,
    needsClientPostSort,
    statusFilter,
  ]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  // Навигация стрелками ← / → в режиме фокуса (когда фокус не в поле ввода)
  useEffect(() => {
    if (viewMode !== 'focus' || tasks.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setFocusIdx((i) => Math.min(tasks.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setFocusIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, tasks.length]);

  const handleToggleNumber = (num: number) => {
    setSelectedNumbers((prev) =>
      prev.includes(num) ? prev.filter((n) => n !== num) : [...prev, num].sort((a, b) => a - b)
    );
    setPage(1);
  };

  const handleSelectNumbers = (nums: number[]) => {
    setSelectedNumbers(nums);
    setPage(1);
  };

  const handleResetAll = () => {
    setSelectedNumbers([]);
    setSelectedTheme('');
    setStatusFilter('all');
    setAnswerType('all');
    setSearchInput('');
    setDebouncedSearch('');
    setSortMode('ege_asc');
    setPage(1);
  };

  const hasActiveFilters =
    selectedNumbers.length > 0 ||
    Boolean(selectedTheme) ||
    statusFilter !== 'all' ||
    answerType !== 'all' ||
    Boolean(searchInput.trim());

  const favSet = useMemo(() => new Set(progress.favorites), [progress.favorites]);
  const focusedTask = tasks[focusIdx] || tasks[0];

  return (
    <div className="space-y-4">
      <EgeNumberStrip
        directory={meta.egeDirectory}
        presetGroups={meta.presetGroups}
        selectedNumbers={selectedNumbers}
        onToggleNumber={handleToggleNumber}
        onSelectNumbers={handleSelectNumbers}
      />

      {isEge22Selected && (
        <div
          className="flex flex-col gap-2 rounded-xl border px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
          }}
          role="region"
          aria-label="Фильтр формата задания №22"
        >
          <span
            className="shrink-0 text-xs font-semibold"
            style={{ color: 'var(--text-secondary)' }}
          >
            Формат задания №22:
          </span>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Формат задания №22">
            {(
              [
                {
                  id: 'new_2027' as const,
                  label: 'Актуальный ЕГЭ (А–Д, без текста)',
                  count: meta.ege22FormatCounts?.new_2027 ?? 0,
                },
                {
                  id: 'legacy_text' as const,
                  label: 'Старый с текстом (А–Г)',
                  count: meta.ege22FormatCounts?.legacy_text ?? 0,
                },
                {
                  id: 'all' as const,
                  label: 'Все форматы',
                  count:
                    (meta.ege22FormatCounts?.new_2027 ?? 0) +
                    (meta.ege22FormatCounts?.legacy_text ?? 0),
                },
              ]
            ).map((opt) => {
              const active = format22 === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleFormat22Change(opt.id)}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                    color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <span>{opt.label}</span>
                  <span
                    className="font-mono-id rounded-full px-1.5 py-0.2 text-[10px] font-semibold"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                      color: active ? '#FFFFFF' : 'var(--text-muted)',
                    }}
                  >
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <FilterPanel
        searchQuery={searchInput}
        onSearchChange={setSearchInput}
        themes={meta.themes}
        selectedTheme={selectedTheme}
        onThemeChange={(v) => {
          setSelectedTheme(v);
          setPage(1);
        }}
        statusFilter={statusFilter}
        onStatusFilterChange={(v) => {
          setStatusFilter(v);
          setPage(1);
        }}
        answerType={answerType}
        onAnswerTypeChange={(v) => {
          setAnswerType(v);
          setPage(1);
        }}
        sortMode={sortMode}
        onSortModeChange={(v) => {
          setSortMode(v);
          setPage(1);
        }}
        onShuffle={() => {
          setShuffleSeed(Math.floor(Math.random() * 1000000));
          setPage(1);
        }}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onResetAll={handleResetAll}
        hasActiveFilters={hasActiveFilters}
      />

      {/* Строка сводки результатов */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
        <div className="flex flex-wrap items-center gap-2">
          <span>
            Найдено заданий:{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{total.toLocaleString('ru-RU')}</strong>
            {totalPages > 1 && ` • Страница ${page} из ${totalPages}`}
          </span>
          {isProgressDependent && !loading && loadedFilterStamp !== progressFilterStamp && (
            <button
              type="button"
              onClick={() => void loadTasks()}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-opacity hover:opacity-85"
              style={{
                borderColor: 'var(--accent-border)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <RefreshCw className="h-3 w-3" />
              <span>Обновить список</span>
            </button>
          )}
          {onStartQuickDrill && onStartBlitz && (
            <button
              type="button"
              onClick={() => setQuickOpen((v) => !v)}
              aria-expanded={quickOpen}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-opacity hover:opacity-85"
              style={{
                borderColor: quickOpen ? 'var(--accent)' : 'var(--accent-border)',
                backgroundColor: quickOpen ? 'var(--accent)' : 'var(--accent-soft)',
                color: quickOpen ? '#FFFFFF' : 'var(--accent)',
              }}
            >
              <Zap className="h-3 w-3" />
              <span>Быстро</span>
            </button>
          )}
        </div>
        {viewMode === 'focus' && tasks.length > 0 && (
          <span className="hidden md:inline" style={{ color: 'var(--text-muted)' }}>
            Подсказка: клавиши ← и → переключают задания, Enter отправляет ответ
          </span>
        )}
      </div>

      {quickOpen && onStartQuickDrill && onStartBlitz && (
        <QuickDrillLauncher
          compact
          masteryByNumber={masteryByNumber}
          onStartQuickDrill={(num, count, fmt22) => {
            setQuickOpen(false);
            onStartQuickDrill(num, count, fmt22);
          }}
          onStartBlitz={(mode) => {
            setQuickOpen(false);
            onStartBlitz(mode);
          }}
          onOpenDictionaries={onOpenDictionaries}
        />
      )}

      {/* Содержимое */}
      {loading ? (
        <div
          className="flex items-center justify-center gap-2 rounded-xl border py-16 text-sm"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
            color: 'var(--text-secondary)',
          }}
        >
          <Loader2 className="h-5 w-5 animate-spin" style={{ color: 'var(--accent)' }} />
          <span>Загружаем задания из архива ФИПИ…</span>
        </div>
      ) : error ? (
        <div
          className="rounded-xl border p-6 text-center text-sm"
          style={{
            borderColor: 'var(--danger-border)',
            backgroundColor: 'var(--danger-soft)',
            color: 'var(--danger)',
          }}
        >
          {error}
        </div>
      ) : tasks.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center rounded-xl border px-6 py-14 text-center"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
          }}
        >
          <Inbox className="h-10 w-10" style={{ color: 'var(--text-muted)' }} />
          <h3 className="mt-3 font-serif-editorial text-base font-bold">
            По заданным условиям заданий не найдено
          </h3>
          <p className="mt-1 max-w-md text-xs" style={{ color: 'var(--text-secondary)' }}>
            Попробуйте ослабить фильтры, выбрать другой статус решения или очистить строку поиска.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetAll}
              className="mt-4 rounded-lg px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Сбросить все фильтры
            </button>
          )}
        </div>
      ) : viewMode === 'focus' && focusedTask ? (
        <div className="space-y-3">
          <div
            className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 sm:px-4 sm:py-2.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-color)',
            }}
          >
            <button
              type="button"
              disabled={focusIdx === 0}
              onClick={() => setFocusIdx((i) => Math.max(0, i - 1))}
              className="flex min-h-11 items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-40 sm:min-h-0 sm:py-1.5"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
              }}
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Назад</span>
            </button>
            <span className="font-mono-id text-xs font-bold">
              {focusIdx + 1} / {tasks.length}
            </span>
            <button
              type="button"
              disabled={focusIdx >= tasks.length - 1}
              onClick={() => setFocusIdx((i) => Math.min(tasks.length - 1, i + 1))}
              className="flex min-h-11 items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-40 sm:min-h-0 sm:py-1.5"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
              }}
            >
              <span>Далее</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <TaskCard
            task={focusedTask}
            progress={progress.tasks[focusedTask.fipiId]}
            isFavorite={favSet.has(focusedTask.fipiId)}
            note={progress.notes[focusedTask.fipiId] || ''}
            onToggleFavorite={onToggleFavorite}
            onSaveNote={onSaveNote}
            onRecordAttempt={onRecordAttempt}
            onSelfCheck={onSelfCheck}
            onOpenDictionary={onOpenDictionaries}
            defaultTextOpen={true}
          />

          {/* Нижняя полоса навигации для удобства одной рукой на телефоне */}
          <div
            className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 sm:hidden"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-color)',
            }}
          >
            <button
              type="button"
              disabled={focusIdx === 0}
              onClick={() => {
                setFocusIdx((i) => Math.max(0, i - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex min-h-11 items-center gap-1 rounded-lg border px-3.5 py-2 text-xs font-semibold disabled:opacity-40"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
              }}
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Назад</span>
            </button>
            <span className="font-mono-id text-xs font-bold">
              {focusIdx + 1} / {tasks.length}
            </span>
            <button
              type="button"
              disabled={focusIdx >= tasks.length - 1}
              onClick={() => {
                setFocusIdx((i) => Math.min(tasks.length - 1, i + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="flex min-h-11 items-center gap-1 rounded-lg px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <span>Далее</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {tasks.map((task, idx) => (
            <TaskCard
              key={task.fipiId}
              task={task}
              indexLabel={`#${(page - 1) * (needsClientPostSort ? 100 : 20) + idx + 1}`}
              progress={progress.tasks[task.fipiId]}
              isFavorite={favSet.has(task.fipiId)}
              note={progress.notes[task.fipiId] || ''}
              onToggleFavorite={onToggleFavorite}
              onSaveNote={onSaveNote}
              onRecordAttempt={onRecordAttempt}
              onSelfCheck={onSelfCheck}
              onOpenDictionary={onOpenDictionaries}
            />
          ))}
        </div>
      )}

      {/* Пагинация */}
      {totalPages > 1 && tasks.length > 0 && (
        <nav
          className="flex items-center justify-center gap-2 pt-2 pb-4 md:pb-0"
          aria-label="Постраничная навигация"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-40"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Назад</span>
          </button>

          <span className="font-mono-id px-3 text-xs font-semibold">
            {page} / {totalPages}
          </span>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-medium disabled:opacity-40"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <span>Вперёд</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </nav>
      )}
    </div>
  );
}
