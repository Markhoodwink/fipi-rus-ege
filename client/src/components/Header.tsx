import {
  BookOpen,
  ClipboardList,
  AlertCircle,
  BarChart3,
  Moon,
  Sun,
} from 'lucide-react';
import type { ActiveTab } from '../types';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  version: string;
  onOpenChangelog: () => void;
  mistakesCount: number;
  totalTasks: number;
}

const NAV_ITEMS: { id: ActiveTab; label: string; shortLabel: string; icon: typeof BookOpen }[] = [
  { id: 'bank', label: 'Банк заданий', shortLabel: 'Банк', icon: BookOpen },
  { id: 'variant', label: 'Собрать вариант', shortLabel: 'Вариант', icon: ClipboardList },
  { id: 'mistakes', label: 'Работа над ошибками', shortLabel: 'Ошибки', icon: AlertCircle },
  { id: 'stats', label: 'Статистика', shortLabel: 'Статистика', icon: BarChart3 },
];

export function Header({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  version,
  onOpenChangelog,
  mistakesCount,
  totalTasks,
}: HeaderProps) {
  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-surface) 92%, transparent)',
        borderColor: 'var(--border-color)',
      }}
    >
      <div className="mx-auto max-w-6xl px-3 sm:px-6">
        <div className="flex min-h-15 items-center justify-between gap-2 py-2.5">
          {/* Бренд и версия */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => onTabChange('bank')}
              className="flex min-w-0 items-center gap-2.5 text-left focus:outline-none"
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-serif-editorial text-lg font-bold text-white shadow-xs"
                style={{ backgroundColor: 'var(--accent)' }}
                aria-hidden="true"
              >
                Я
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate font-serif-editorial text-base font-bold tracking-tight sm:text-lg">
                    Русский ЕГЭ
                  </span>
                  <span
                    className="hidden text-xs font-medium sm:inline"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    • Архив ФИПИ
                  </span>
                </div>
                <p
                  className="hidden truncate text-xs sm:block"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {totalTasks > 0
                    ? `${totalTasks.toLocaleString('ru-RU')} официальных заданий №1–27`
                    : 'Открытый банк заданий ЕГЭ'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenChangelog}
              title="Открыть историю обновлений"
              className="font-mono-id shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors hover:opacity-80"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              v{version}
            </button>
          </div>

          {/* Навигация на десктопе */}
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Основная навигация">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className="relative flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                    color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                  {item.id === 'mistakes' && mistakesCount > 0 && (
                    <span
                      className="ml-0.5 rounded-full px-1.5 py-0.2 text-[11px] font-semibold text-white"
                      style={{ backgroundColor: 'var(--danger)' }}
                    >
                      {mistakesCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Переключатель темы */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'}
              aria-label={theme === 'light' ? 'Тёмная тема' : 'Светлая тема'}
              className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Тёмная тема</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Светлая тема</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Навигация на мобильных и планшетах */}
        <nav
          className="grid grid-cols-4 gap-1 border-t py-1.5 lg:hidden"
          style={{ borderColor: 'var(--border-color)' }}
          aria-label="Мобильная навигация"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className="relative flex flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-medium transition-colors"
                style={{
                  backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                  color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <div className="relative">
                  <Icon className="h-4 w-4" />
                  {item.id === 'mistakes' && mistakesCount > 0 && (
                    <span
                      className="absolute -top-1.5 -right-2.5 rounded-full px-1 text-[9px] font-bold text-white"
                      style={{ backgroundColor: 'var(--danger)' }}
                    >
                      {mistakesCount}
                    </span>
                  )}
                </div>
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
