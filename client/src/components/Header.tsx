import {
  BookOpen,
  ClipboardList,
  AlertCircle,
  BarChart3,
  Compass,
  Moon,
  Sun,
} from 'lucide-react';
import type { ActiveTab, SyncStatus, UserProfile } from '../types';
import { ProfileMenu } from './ProfileMenu';

interface HeaderProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  version: string;
  onOpenChangelog: () => void;
  mistakesCount: number;
  totalTasks: number;
  user: UserProfile | null;
  dayStreak: number;
  syncStatus: SyncStatus;
  canInstallApp?: boolean;
  onInstallApp?: () => void;
  onOpenAuth: () => void;
  onOpenSettings: () => void;
  onOpenDictionaries?: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: typeof BookOpen;
}[] = [
  { id: 'plan', label: 'Мой план', shortLabel: 'План', icon: Compass },
  { id: 'bank', label: 'Банк заданий', shortLabel: 'Банк', icon: BookOpen },
  { id: 'variant', label: 'Собрать вариант', shortLabel: 'Вариант', icon: ClipboardList },
  { id: 'mistakes', label: 'Ошибки', shortLabel: 'Ошибки', icon: AlertCircle },
  { id: 'stats', label: 'Статистика', shortLabel: 'Стат.', icon: BarChart3 },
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
  user,
  dayStreak,
  syncStatus,
  canInstallApp = false,
  onInstallApp,
  onOpenAuth,
  onOpenSettings,
  onOpenDictionaries,
  onLogout,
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
        <div className="flex min-h-14 items-center justify-between gap-2 py-2 sm:min-h-15 sm:py-2.5">
          {/* Бренд и версия — shrink-0 гарантирует, что «Русский ЕГЭ» никогда не обрезается */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onTabChange('plan')}
              className="flex shrink-0 items-center gap-2 text-left focus:outline-none"
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-serif-editorial text-base font-bold text-white shadow-xs sm:h-9 sm:w-9 sm:text-lg"
                style={{ backgroundColor: 'var(--accent)' }}
                aria-hidden="true"
              >
                Я
              </span>
              <div className="shrink-0">
                <div className="flex items-center gap-1.5">
                  <span className="whitespace-nowrap font-serif-editorial text-base font-bold tracking-tight sm:text-lg">
                    Русский ЕГЭ
                  </span>
                </div>
                <p
                  className="hidden whitespace-nowrap text-[11px] leading-tight xl:block"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {totalTasks > 0
                    ? `Архив ФИПИ • ${totalTasks.toLocaleString('ru-RU')} заданий №1–27`
                    : 'Архив ФИПИ • Открытый банк ЕГЭ'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenChangelog}
              title="Открыть историю обновлений"
              className="font-mono-id hidden shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors hover:opacity-80 lg:inline-block"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              v{version}
            </button>
          </div>

          {/* Навигация на планшетах и десктопе (на смартфонах <768px — нижняя панель) */}
          <nav
            className="hidden shrink-0 items-center gap-0.5 md:flex lg:gap-1"
            aria-label="Основная навигация"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className="relative flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors lg:px-2.5 lg:py-2 xl:px-3 xl:text-[13px]"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                    color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap xl:hidden">{item.shortLabel}</span>
                  <span className="hidden whitespace-nowrap xl:inline">{item.label}</span>
                  {item.id === 'mistakes' && mistakesCount > 0 && (
                    <span
                      className="font-mono-id ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-bold text-white"
                      style={{ backgroundColor: 'var(--danger)' }}
                    >
                      {mistakesCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Профиль и переключатель темы */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'}
              aria-label={theme === 'light' ? 'Тёмная тема' : 'Светлая тема'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-medium transition-colors"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              {theme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>

            <ProfileMenu
              user={user}
              dayStreak={dayStreak}
              syncStatus={syncStatus}
              canInstallApp={canInstallApp}
              onInstallApp={onInstallApp}
              onOpenAuth={onOpenAuth}
              onOpenSettings={onOpenSettings}
              onOpenPlan={() => onTabChange('plan')}
              onOpenDictionaries={onOpenDictionaries}
              onLogout={onLogout}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
