import {
  Compass,
  BookOpen,
  ClipboardList,
  AlertCircle,
  BarChart3,
} from 'lucide-react';
import type { ActiveTab } from '../types';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  mistakesCount: number;
}

const MOBILE_NAV_ITEMS: { id: ActiveTab; label: string; icon: typeof Compass }[] = [
  { id: 'plan', label: 'План', icon: Compass },
  { id: 'bank', label: 'Банк', icon: BookOpen },
  { id: 'variant', label: 'Вариант', icon: ClipboardList },
  { id: 'mistakes', label: 'Ошибки', icon: AlertCircle },
  { id: 'stats', label: 'Стат.', icon: BarChart3 },
];

export function MobileBottomNav({
  activeTab,
  onTabChange,
  mistakesCount,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Мобильная навигация"
      className="fixed right-0 bottom-0 left-0 z-40 border-t backdrop-blur-md md:hidden"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-surface) 94%, transparent)',
        borderColor: 'var(--border-color)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 px-1">
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className="relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-medium transition-colors"
              style={{
                color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
              )}
              <span className="relative flex items-center justify-center">
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.85} />
                {item.id === 'mistakes' && mistakesCount > 0 && (
                  <span
                    className="font-mono-id absolute -top-1.5 -right-2.5 flex min-w-4 items-center justify-center rounded-full px-1 py-0.2 text-[9px] leading-tight font-bold text-white"
                    style={{ backgroundColor: 'var(--danger)' }}
                  >
                    {mistakesCount > 99 ? '99+' : mistakesCount}
                  </span>
                )}
              </span>
              <span className={`max-w-full truncate leading-tight ${isActive ? 'font-bold' : ''}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
