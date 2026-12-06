import { useState } from 'react';
import { X, Eye, EyeOff, Loader2, CloudUpload, UserCheck, LogIn } from 'lucide-react';
import type { AuthResponse, UserProgressStore } from '../types';
import { loginUser, registerUser } from '../lib/api';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  guestProgress: UserProgressStore;
  onAuthSuccess: (res: AuthResponse) => void;
}

export function AuthModal({
  open,
  onClose,
  guestProgress,
  onAuthSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [importGuest, setImportGuest] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const guestTasksCount = Object.keys(guestProgress.tasks).length;
  const hasGuestData =
    guestTasksCount > 0 ||
    guestProgress.favorites.length > 0 ||
    Object.keys(guestProgress.notes).length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanUser = username.trim();
    if (cleanUser.length < 3) {
      setError('Логин должен содержать минимум 3 символа.');
      return;
    }
    if (password.length < 6) {
      setError('Пароль должен содержать минимум 6 символов.');
      return;
    }

    setSubmitting(true);
    try {
      const initialProgress = importGuest && hasGuestData ? guestProgress : undefined;
      const res =
        mode === 'register'
          ? await registerUser({
              username: cleanUser,
              password,
              displayName: displayName.trim() || undefined,
              initialProgress,
            })
          : await loginUser({
              username: cleanUser,
              password,
              initialProgress,
            });
      onAuthSuccess(res);
      setPassword('');
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не удалось выполнить запрос. Попробуйте ещё раз.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Вход и регистрация профиля"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-xl border shadow-xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Шапка */}
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div>
            <h2 className="font-serif-editorial text-lg font-bold">
              {mode === 'login' ? 'Вход в профиль' : 'Создание профиля'}
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              Облачная синхронизация прогресса и персональный план подготовки к ЕГЭ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="rounded-lg p-1.5 transition-colors hover:opacity-75"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Переключатель вкладок */}
        <div className="px-5 pt-4">
          <div
            className="grid grid-cols-2 gap-1 rounded-lg p-1"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className="flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-all"
              style={{
                backgroundColor: mode === 'login' ? 'var(--bg-surface)' : 'transparent',
                color: mode === 'login' ? 'var(--accent)' : 'var(--text-secondary)',
                boxShadow: mode === 'login' ? 'var(--shadow-card)' : 'none',
              }}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Вход</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className="flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-all"
              style={{
                backgroundColor: mode === 'register' ? 'var(--bg-surface)' : 'transparent',
                color: mode === 'register' ? 'var(--accent)' : 'var(--text-secondary)',
                boxShadow: mode === 'register' ? 'var(--shadow-card)' : 'none',
              }}
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span>Регистрация</span>
            </button>
          </div>
        </div>

        {/* Форма */}
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5 p-5">
          <div>
            <label className="mb-1 block text-xs font-semibold" htmlFor="auth-username">
              Логин
            </label>
            <input
              id="auth-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Например, alex_ege"
              className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-primary)',
              }}
              required
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs font-semibold" htmlFor="auth-displayname">
                Имя в профиле{' '}
                <span className="font-normal" style={{ color: 'var(--text-muted)' }}>
                  (необязательно)
                </span>
              </label>
              <input
                id="auth-displayname"
                type="text"
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Как к вам обращаться"
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold" htmlFor="auth-password">
              Пароль
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Минимум 6 символов"
                className="w-full rounded-lg border py-2 pr-10 pl-3 text-sm focus:outline-none"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-primary)',
                }}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 transition-opacity hover:opacity-80"
                style={{ color: 'var(--text-muted)' }}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {hasGuestData && (
            <label
              className="flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-xs"
              style={{
                borderColor: 'var(--accent-border)',
                backgroundColor: 'var(--accent-soft)',
              }}
            >
              <input
                type="checkbox"
                checked={importGuest}
                onChange={(e) => setImportGuest(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]"
              />
              <span className="leading-relaxed">
                <strong className="flex items-center gap-1">
                  <CloudUpload className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  Перенести текущий прогресс из браузера
                </strong>
                <span style={{ color: 'var(--text-secondary)' }}>
                  Объединит ваши локальные решения ({guestTasksCount}), избранное и заметки с профилем без потери данных.
                </span>
              </span>
            </label>
          )}

          {error && (
            <div
              className="rounded-lg border px-3 py-2 text-xs font-medium"
              style={{
                borderColor: 'var(--danger-border)',
                backgroundColor: 'var(--danger-soft)',
                color: 'var(--danger)',
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{mode === 'login' ? 'Войти в аккаунт' : 'Создать профиль'}</span>
          </button>

          <p className="text-center text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Без входа прогресс также сохраняется локально в этом браузере.
          </p>
        </form>
      </div>
    </div>
  );
}
