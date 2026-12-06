import { useState } from 'react';
import {
  Search,
  Shuffle,
  SlidersHorizontal,
  List,
  Maximize2,
  X,
  ChevronDown,
} from 'lucide-react';
import type { SortMode, StatusFilter, ThemeSummary } from '../types';

interface FilterPanelProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  themes: ThemeSummary[];
  selectedTheme: string;
  onThemeChange: (value: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (value: StatusFilter) => void;
  answerType: string;
  onAnswerTypeChange: (value: string) => void;
  sortMode: SortMode;
  onSortModeChange: (value: SortMode) => void;
  onShuffle: () => void;
  viewMode: 'list' | 'focus';
  onViewModeChange: (mode: 'list' | 'focus') => void;
  onResetAll: () => void;
  hasActiveFilters: boolean;
}

export function FilterPanel({
  searchQuery,
  onSearchChange,
  themes,
  selectedTheme,
  onThemeChange,
  statusFilter,
  onStatusFilterChange,
  answerType,
  onAnswerTypeChange,
  sortMode,
  onSortModeChange,
  onShuffle,
  viewMode,
  onViewModeChange,
  onResetAll,
  hasActiveFilters,
}: FilterPanelProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const [themeSearch, setThemeSearch] = useState('');

  const filteredThemes = themeSearch.trim()
    ? themes.filter((t) => t.name.toLowerCase().includes(themeSearch.trim().toLowerCase()))
    : themes;

  const shortThemeLabel = (name: string) =>
    name.length > 56 ? `${name.slice(0, 53)}…` : name;

  return (
    <section
      className="rounded-xl border p-3.5 sm:p-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-color)',
        boxShadow: 'var(--shadow-card)',
      }}
      aria-label="Поиск, фильтры и сортировка"
    >
      {/* Верхняя строка: поиск + мобильная кнопка фильтров + режим просмотра */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Поиск по тексту задания или номеру ФИПИ (например, DFB145)…"
            className="w-full rounded-lg border py-2 pr-8 pl-9 text-sm focus:outline-none"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-page)',
              color: 'var(--text-primary)',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Очистить поиск"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 hover:opacity-75"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileFiltersOpen((v) => !v)}
          className="flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium sm:hidden"
          style={{
            borderColor: 'var(--border-color)',
            backgroundColor: mobileFiltersOpen ? 'var(--accent-soft)' : 'var(--bg-subtle)',
            color: mobileFiltersOpen ? 'var(--accent)' : 'var(--text-primary)',
          }}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Фильтры</span>
        </button>

        {/* Режим просмотра: Лента / Фокус */}
        <div
          className="flex shrink-0 rounded-lg border p-0.5"
          style={{ borderColor: 'var(--border-color)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <button
            type="button"
            onClick={() => onViewModeChange('list')}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors"
            style={{
              backgroundColor: viewMode === 'list' ? 'var(--bg-surface)' : 'transparent',
              color: viewMode === 'list' ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            <List className="h-3.5 w-3.5" />
            <span>Лента заданий</span>
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('focus')}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors"
            style={{
              backgroundColor: viewMode === 'focus' ? 'var(--bg-surface)' : 'transparent',
              color: viewMode === 'focus' ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Режим фокуса</span>
          </button>
        </div>
      </div>

      {/* Сетка фильтров и сортировки */}
      <div
        className={`mt-3 grid-cols-1 gap-2.5 sm:grid sm:grid-cols-2 lg:grid-cols-4 ${
          mobileFiltersOpen ? 'grid' : 'hidden'
        }`}
      >
        {/* Поисковый выпадающий список тем КЭС */}
        <div className="relative">
          <label className="mb-1 block text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
            Тема КЭС ФИПИ
          </label>
          <button
            type="button"
            onClick={() => setThemeDropdownOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-page)',
              color: selectedTheme ? 'var(--text-primary)' : 'var(--text-secondary)',
            }}
          >
            <span className="truncate">
              {selectedTheme ? shortThemeLabel(selectedTheme) : 'Все темы КЭС'}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
          </button>

          {themeDropdownOpen && (
            <div
              className="absolute right-0 left-0 z-30 mt-1 max-h-72 overflow-hidden rounded-lg border shadow-lg"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <div className="border-b p-2" style={{ borderColor: 'var(--border-color)' }}>
                <input
                  type="text"
                  value={themeSearch}
                  onChange={(e) => setThemeSearch(e.target.value)}
                  placeholder="Найти тему или код КЭС…"
                  className="w-full rounded border px-2 py-1 text-xs focus:outline-none"
                  style={{
                    borderColor: 'var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
              <div className="thin-scrollbar max-h-56 overflow-y-auto py-1">
                <button
                  type="button"
                  onClick={() => {
                    onThemeChange('');
                    setThemeDropdownOpen(false);
                  }}
                  className="block w-full px-3 py-1.5 text-left text-xs transition-colors hover:opacity-80"
                  style={{
                    backgroundColor: !selectedTheme ? 'var(--accent-soft)' : 'transparent',
                    color: !selectedTheme ? 'var(--accent)' : 'var(--text-primary)',
                  }}
                >
                  Все темы КЭС
                </button>
                {filteredThemes.map((th) => {
                  const active = selectedTheme === th.name;
                  return (
                    <button
                      key={th.name}
                      type="button"
                      onClick={() => {
                        onThemeChange(th.name);
                        setThemeDropdownOpen(false);
                      }}
                      className="flex w-full items-start justify-between gap-2 px-3 py-1.5 text-left text-xs transition-colors hover:opacity-80"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                        color: active ? 'var(--accent)' : 'var(--text-primary)',
                      }}
                    >
                      <span className="leading-snug">{th.name}</span>
                      <span
                        className="shrink-0 font-mono-id text-[10px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {th.count}
                      </span>
                    </button>
                  );
                })}
                {filteredThemes.length === 0 && (
                  <p className="px-3 py-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                    Темы по запросу не найдены
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Статус решения */}
        <div>
          <label
            htmlFor="status-filter"
            className="mb-1 block text-[11px] font-medium"
            style={{ color: 'var(--text-muted)' }}
          >
            Статус решения
          </label>
          <select
            id="status-filter"
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value as StatusFilter)}
            className="w-full rounded-lg border px-2.5 py-2 text-xs focus:outline-none"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-page)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="all">Все задания</option>
            <option value="unsolved">Нерешённые</option>
            <option value="correct">Решённые верно</option>
            <option value="mistake">С ошибками</option>
            <option value="favorite">В избранном</option>
          </select>
        </div>

        {/* Тип ответа */}
        <div>
          <label
            htmlFor="answer-type-filter"
            className="mb-1 block text-[11px] font-medium"
            style={{ color: 'var(--text-muted)' }}
          >
            Тип ответа
          </label>
          <select
            id="answer-type-filter"
            value={answerType}
            onChange={(e) => onAnswerTypeChange(e.target.value)}
            className="w-full rounded-lg border px-2.5 py-2 text-xs focus:outline-none"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-page)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="all">Все типы</option>
            <option value="short">Краткий ответ</option>
            <option value="extended">Развёрнутый ответ</option>
          </select>
        </div>

        {/* Сортировка + кнопка перемешивания */}
        <div>
          <label
            htmlFor="sort-mode"
            className="mb-1 block text-[11px] font-medium"
            style={{ color: 'var(--text-muted)' }}
          >
            Сортировка
          </label>
          <div className="flex items-center gap-1.5">
            <select
              id="sort-mode"
              value={sortMode}
              onChange={(e) => onSortModeChange(e.target.value as SortMode)}
              className="min-w-0 flex-1 rounded-lg border px-2.5 py-2 text-xs focus:outline-none"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="ege_asc">По номеру ЕГЭ (1 → 27)</option>
              <option value="ege_desc">По номеру ЕГЭ (27 → 1)</option>
              <option value="bank_asc">В порядке банка ФИПИ</option>
              <option value="fipi_id_asc">По ID ФИПИ</option>
              <option value="random">В случайном порядке</option>
              <option value="unsolved_first">Сначала нерешённые</option>
              <option value="mistakes_first">Сначала с ошибками</option>
            </select>
            {sortMode === 'random' && (
              <button
                type="button"
                onClick={onShuffle}
                title="Перемешать задания заново"
                className="flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors"
                style={{
                  borderColor: 'var(--accent-border)',
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Перемешать</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="mt-2.5 flex justify-end">
          <button
            type="button"
            onClick={onResetAll}
            className="text-xs font-medium underline underline-offset-2 transition-opacity hover:opacity-75"
            style={{ color: 'var(--accent)' }}
          >
            Сбросить все фильтры
          </button>
        </div>
      )}
    </section>
  );
}
