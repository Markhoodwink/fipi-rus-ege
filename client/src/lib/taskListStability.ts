import { isCorrectStatus, isWrongStatus } from '@shared/progressMerge.js';
import type { FipiTask, SortMode, StatusFilter, UserProgressStore } from '../types';

export interface BankQueryParams {
  selectedNumbers: number[];
  selectedTheme: string;
  answerType: string;
  debouncedSearch: string;
  statusFilter: StatusFilter;
  sortMode: SortMode;
  shuffleSeed: number;
  page: number;
  refreshTick: number;
}

/**
 * Возвращает true, если текущий фильтр или сортировка зависят от прогресса пользователя
 * (а значит, при ответах список намеренно фиксируется на месте до явного обновления).
 */
export function isProgressDependentBankView(
  statusFilter: StatusFilter,
  sortMode: SortMode
): boolean {
  return (
    statusFilter !== 'all' ||
    sortMode === 'unsolved_first' ||
    sortMode === 'mistakes_first'
  );
}

/**
 * Детерминированный ключ запроса банка заданий.
 * Намеренно НЕ зависит от progress, чтобы ответы, закладки и заметки
 * никогда не перезагружали список и не сбрасывали прокрутку страницы.
 */
export function buildBankQueryKey(params: BankQueryParams): string {
  return JSON.stringify([
    params.selectedNumbers,
    params.selectedTheme,
    params.answerType,
    params.debouncedSearch,
    params.statusFilter,
    params.sortMode,
    params.sortMode === 'random' ? params.shuffleSeed : 0,
    params.page,
    params.refreshTick,
  ]);
}

/**
 * Снимает моментальный срез ID заданий для клиентских фильтров статуса
 * («В избранном», «Решённые верно», «С ошибками»).
 */
export function getClientFilterIds(
  statusFilter: StatusFilter,
  progress: UserProgressStore
): string[] | null {
  if (statusFilter === 'favorite') {
    return [...progress.favorites];
  }
  if (statusFilter === 'correct') {
    return Object.values(progress.tasks)
      .filter((t) => isCorrectStatus(t.status))
      .map((t) => t.fipiId);
  }
  if (statusFilter === 'mistake') {
    return Object.values(progress.tasks)
      .filter((t) => isWrongStatus(t.status))
      .map((t) => t.fipiId);
  }
  return null;
}

/**
 * Применяет клиентскую фильтрацию «Нерешённые» и сортировку по статусу
 * к уже загруженной странице заданий на основе снимка прогресса.
 */
export function applyClientStatusAndSort(
  items: FipiTask[],
  statusFilter: StatusFilter,
  sortMode: SortMode,
  progress: UserProgressStore
): FipiTask[] {
  let list = items;

  if (statusFilter === 'unsolved') {
    list = list.filter((t) => {
      const st = progress.tasks[t.fipiId]?.status;
      return !st || st === 'unsolved';
    });
  }

  if (sortMode === 'unsolved_first') {
    const rank = (id: string) => {
      const st = progress.tasks[id]?.status;
      if (!st || st === 'unsolved') return 0;
      if (isWrongStatus(st)) return 1;
      return 2;
    };
    list = [...list].sort((a, b) => rank(a.fipiId) - rank(b.fipiId));
  } else if (sortMode === 'mistakes_first') {
    const rank = (id: string) => {
      const st = progress.tasks[id]?.status;
      if (isWrongStatus(st)) return 0;
      if (!st || st === 'unsolved') return 1;
      return 2;
    };
    list = [...list].sort((a, b) => rank(a.fipiId) - rank(b.fipiId));
  }

  return list;
}

/**
 * Возвращает список ID заданий с активными ошибками (от недавних к более старым).
 */
export function getActiveMistakeIds(progress: UserProgressStore): string[] {
  return Object.values(progress.tasks)
    .filter((t) => isWrongStatus(t.status))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((t) => t.fipiId);
}
