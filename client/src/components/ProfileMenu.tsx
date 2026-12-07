import { useState, useRef, useEffect } from 'react';
import {
  User,
  Flame,
  Settings,
  LogOut,
  Cloud,
  CloudOff,
  Loader2,
  Compass,
  ChevronDown,
  Download,
  BookOpen,
} from 'lucide-react';
import type { SyncStatus, UserProfile } from '../types';

interface ProfileMenuProps {
  user: UserProfile | null;
  dayStreak: number;
  syncStatus: SyncStatus;
  canInstallApp?: boolean;
  onInstallApp?: () => void;
  onOpenAuth: () => void;
  onOpenSettings: () => void;
  onOpenPlan: () => void;
  onOpenDictionaries?: () => void;
  onLogout: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || 'Я';
}

export function ProfileMenu({
  user,
  dayStreak,
  syncStatus,
  canInstallApp = false,
  onInstallApp,
  onOpenAuth,
  onOpenSettings,
  onOpenPlan,
  onOpenDictionaries,
  onLogout,
}: ProfileMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  if (!user) {
    return (
      <div className="flex items-center gap-1.5">
        {onOpenDictionaries && (
          <button
            type="button"
            onClick={onOpenDictionaries}
            title="Справочник и словники ФИПИ (ударения и паронимы)"
            aria-label="Справочник и словники"
            className="flex h-9 items-center gap-1.5 rounded-lg border px-2 text-xs font-semibold transition-colors hover:opacity-85"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="hidden xl:inline">Словники</span>
          </button>
        )}
        {canInstallApp && onInstallApp && (
          <button
            type="button"
            onClick={onInstallApp}
            title="Установить приложение на устройство"
            aria-label="Установить приложение"
            className="flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors hover:opacity-85"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--accent)',
            }}
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden lg:inline">Установить</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenAuth}
          title="Войдите или создайте профиль, чтобы синхронизировать прогресс между устройствами"
          className="flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors hover:opacity-90"
          style={{
            borderColor: 'var(--accent-border)',
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent)',
          }}
        >
          <User className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden xl:inline">Войти / Профиль</span>
          <span className="xl:hidden">Войти</span>
        </button>
      </div>
    );
  }

  const syncInfo =
    syncStatus === 'syncing'
      ? { icon: Loader2, label: 'Синхронизация…', color: 'var(--text-muted)', spin: true }
      : syncStatus === 'offline'
        ? { icon: CloudOff, label: 'Офлайн — ждёт сети', color: 'var(--warning)', spin: false }
        : { icon: Cloud, label: 'Синхронизировано', color: 'var(--success)', spin: false };

  const SyncIcon = syncInfo.icon;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        className="flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors hover:opacity-90"
        style={{
          borderColor: 'var(--border-color)',
          backgroundColor: 'var(--bg-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <span
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          {getInitials(user.displayName || user.username)}
        </span>
        <span className="hidden max-w-24 truncate sm:inline">{user.displayName}</span>
        {dayStreak > 0 && (
          <span
            title={`Серия занятий: ${dayStreak} дн.`}
            className="font-mono-id flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
            style={{
              backgroundColor: 'var(--warning-soft)',
              color: 'var(--warning)',
            }}
          >
            <Flame className="h-3 w-3" />
            {dayStreak}
          </span>
        )}
        <ChevronDown className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border shadow-lg"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-color)',
          }}
        >
          <div className="border-b px-3.5 py-3" style={{ borderColor: 'var(--border-color)' }}>
            <div className="truncate text-sm font-bold">{user.displayName}</div>
            <div className="font-mono-id truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
              @{user.username} • Цель: {user.targetScore} б.
            </div>
            <div
              className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium"
              style={{ color: syncInfo.color }}
            >
              <SyncIcon className={`h-3.5 w-3.5 ${syncInfo.spin ? 'animate-spin' : ''}`} />
              <span>{syncInfo.label}</span>
            </div>
          </div>

          <div className="p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onOpenPlan();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors hover:opacity-80"
              style={{ color: 'var(--text-primary)' }}
            >
              <Compass className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              <span>Мой план подготовки</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onOpenSettings();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors hover:opacity-80"
              style={{ color: 'var(--text-primary)' }}
            >
              <Settings className="h-4 w-4" style={{ color: 'var(--text-secondary)' }} />
              <span>Мой профиль и настройки</span>
            </button>
            {onOpenDictionaries && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenDictionaries();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors hover:opacity-80"
                style={{ color: 'var(--text-primary)' }}
              >
                <BookOpen className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <span>Справочник и словники</span>
              </button>
            )}
            {canInstallApp && onInstallApp && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onInstallApp();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors hover:opacity-80"
                style={{ color: 'var(--accent)' }}
              >
                <Download className="h-4 w-4" />
                <span>Установить приложение</span>
              </button>
            )}
            <div className="my-1 border-t" style={{ borderColor: 'var(--border-color)' }} />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onLogout();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors hover:opacity-80"
              style={{ color: 'var(--danger)' }}
            >
              <LogOut className="h-4 w-4" />
              <span>Выйти</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
