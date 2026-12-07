import { useState, useEffect, useRef } from 'react';
import { X, Save, Loader2, Download, Upload, Calendar, Target, Flame } from 'lucide-react';
import {
  DAILY_GOAL_ERROR_MESSAGE,
  MAX_DAILY_GOAL,
  MIN_DAILY_GOAL,
  parseValidDailyGoal,
} from '@shared/progressMerge.js';
import type { UserProfile, UserProgressStore } from '../types';
import { exportProgressJson, parseImportedProgress } from '../lib/storage';
import { OfflineManagerCard } from './OfflineManagerCard';

interface ProfileSettingsModalProps {
  open: boolean;
  onClose: () => void;
  user: UserProfile | null;
  progress: UserProgressStore;
  onSaveSettings: (patch: {
    displayName?: string;
    targetScore: number;
    examDate: string | null;
    dailyGoal: number;
  }) => Promise<void>;
  onImportProgress: (data: UserProgressStore) => void;
  onOfflineStatusChange?: (available: boolean) => void;
}

const SCORE_PRESETS = [70, 80, 90, 100];
const DAILY_GOAL_PRESETS = [5, 10, 15, 20, 30, 50];

export function ProfileSettingsModal({
  open,
  onClose,
  user,
  progress,
  onSaveSettings,
  onImportProgress,
  onOfflineStatusChange,
}: ProfileSettingsModalProps) {
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [targetScore, setTargetScore] = useState(
    user?.targetScore ?? progress.preferences?.targetScore ?? 85
  );
  const [examDate, setExamDate] = useState(
    user?.examDate ?? progress.preferences?.examDate ?? ''
  );
  const [dailyGoalInput, setDailyGoalInput] = useState(
    String(user?.dailyGoal ?? progress.preferences?.dailyGoal ?? 15)
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setDisplayName(user?.displayName || '');
    setTargetScore(user?.targetScore ?? progress.preferences?.targetScore ?? 85);
    setExamDate(user?.examDate ?? progress.preferences?.examDate ?? '');
    setDailyGoalInput(String(user?.dailyGoal ?? progress.preferences?.dailyGoal ?? 15));
    setFeedback(null);
  }, [open, user, progress.preferences]);

  if (!open) return null;

  const parsedDailyGoal = parseValidDailyGoal(dailyGoalInput);

  const daysUntilExam = (() => {
    if (!examDate) return null;
    const targetMs = new Date(`${examDate}T00:00:00Z`).getTime();
    if (Number.isNaN(targetMs)) return null;
    const now = new Date();
    const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    return Math.ceil((targetMs - todayMs) / (24 * 60 * 60 * 1000));
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validDailyGoal = parseValidDailyGoal(dailyGoalInput);
    if (validDailyGoal === null) {
      setFeedback({ ok: false, text: DAILY_GOAL_ERROR_MESSAGE });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveSettings({
        displayName: user ? displayName.trim() || user.username : undefined,
        targetScore,
        examDate: examDate.trim() ? examDate.trim() : null,
        dailyGoal: validDailyGoal,
      });
      setFeedback({ ok: true, text: 'Настройки профиля сохранены.' });
      setTimeout(() => {
        onClose();
      }, 450);
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Не удалось сохранить настройки.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const json = exportProgressJson(progress);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fipi-rus-ege-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedProgress(text);
      if (parsed.ok && parsed.data) {
        onImportProgress(parsed.data);
        setFeedback({
          ok: true,
          text: `Прогресс импортирован (${Object.keys(parsed.data.tasks).length} заданий).`,
        });
      } else {
        setFeedback({ ok: false, text: parsed.error || 'Некорректный файл резервной копии.' });
      }
    } catch {
      setFeedback({ ok: false, text: 'Не удалось прочитать выбранный файл.' });
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Настройки профиля и целей ЕГЭ"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border shadow-xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div>
            <h2 className="font-serif-editorial text-lg font-bold">
              {user ? 'Мой профиль и цели ЕГЭ' : 'Настройки плана подготовки'}
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {user
                ? `Аккаунт @${user.username} • данные синхронизируются с сервером`
                : 'Гостевой режим • настройки сохраняются в браузере'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="rounded-lg p-1.5 transition-colors hover:opacity-75"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 overflow-y-auto p-5">
          {user && (
            <div>
              <label className="mb-1 block text-xs font-semibold" htmlFor="profile-displayname">
                Отображаемое имя
              </label>
              <input
                id="profile-displayname"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={48}
                className="w-full rounded-lg border px-3 py-2 text-sm focus:outline-none"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          )}

          {/* Целевой балл ЕГЭ */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                className="flex items-center gap-1.5 text-xs font-semibold"
                htmlFor="profile-target-score"
              >
                <Target className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                <span>Целевой балл ЕГЭ</span>
              </label>
              <span className="font-mono-id text-sm font-bold" style={{ color: 'var(--accent)' }}>
                {targetScore} баллов
              </span>
            </div>
            <input
              id="profile-target-score"
              type="range"
              min={40}
              max={100}
              step={1}
              value={targetScore}
              onChange={(e) => setTargetScore(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {SCORE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTargetScore(preset)}
                  className="font-mono-id rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors"
                  style={{
                    borderColor: targetScore === preset ? 'var(--accent)' : 'var(--border-color)',
                    backgroundColor: targetScore === preset ? 'var(--accent-soft)' : 'var(--bg-page)',
                    color: targetScore === preset ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Ежедневная цель */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="profile-daily-goal"
                className="flex items-center gap-1.5 text-xs font-semibold"
              >
                <Flame className="h-3.5 w-3.5" style={{ color: 'var(--warning)' }} />
                <span>Цель на день (заданий)</span>
              </label>
              <span className="font-mono-id text-xs font-bold">
                {parsedDailyGoal !== null ? `${parsedDailyGoal} в день` : '1–200 в день'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DAILY_GOAL_PRESETS.map((goal) => (
                <button
                  key={goal}
                  type="button"
                  onClick={() => {
                    setDailyGoalInput(String(goal));
                    if (feedback && !feedback.ok) setFeedback(null);
                  }}
                  className="font-mono-id rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors"
                  style={{
                    borderColor: parsedDailyGoal === goal ? 'var(--accent)' : 'var(--border-color)',
                    backgroundColor: parsedDailyGoal === goal ? 'var(--accent-soft)' : 'var(--bg-page)',
                    color: parsedDailyGoal === goal ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  {goal}
                </button>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Своя цель:
              </span>
              <input
                id="profile-daily-goal"
                type="number"
                inputMode="numeric"
                min={MIN_DAILY_GOAL}
                max={MAX_DAILY_GOAL}
                step={1}
                value={dailyGoalInput}
                onChange={(e) => {
                  setDailyGoalInput(e.target.value);
                  if (feedback && !feedback.ok) setFeedback(null);
                }}
                aria-label="Своя цель заданий в день"
                className="font-mono-id w-28 rounded-lg border px-3 py-1.5 text-base font-semibold focus:outline-none sm:text-sm"
                style={{
                  borderColor:
                    parsedDailyGoal === null ? 'var(--danger)' : 'var(--border-strong)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-primary)',
                }}
              />
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                от {MIN_DAILY_GOAL} до {MAX_DAILY_GOAL}
              </span>
            </div>
          </div>

          {/* Дата экзамена */}
          <div>
            <label
              className="mb-1 flex items-center gap-1.5 text-xs font-semibold"
              htmlFor="profile-exam-date"
            >
              <Calendar className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span>Дата экзамена ЕГЭ (необязательно)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="profile-exam-date"
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm focus:outline-none"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-primary)',
                }}
              />
              {examDate && (
                <button
                  type="button"
                  onClick={() => setExamDate('')}
                  className="rounded-lg border px-2.5 py-2 text-xs font-medium"
                  style={{
                    borderColor: 'var(--border-color)',
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Очистить
                </button>
              )}
            </div>
            {daysUntilExam !== null && (
              <p className="mt-1 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                {daysUntilExam > 0
                  ? `До ЕГЭ осталось ${daysUntilExam} дн.`
                  : daysUntilExam === 0
                    ? 'Экзамен сегодня — удачи!'
                    : 'Выбранная дата уже прошла.'}
              </p>
            )}
          </div>

          {/* Офлайн-база заданий и ответов */}
          <div className="border-t pt-4" style={{ borderColor: 'var(--border-color)' }}>
            <OfflineManagerCard onStatusChange={onOfflineStatusChange} />
          </div>

          {/* Резервное копирование JSON */}
          <div className="border-t pt-4" style={{ borderColor: 'var(--border-color)' }}>
            <p className="mb-2 text-xs font-semibold">Резервная копия прогресса (JSON)</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors hover:opacity-85"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                <Download className="h-3.5 w-3.5" />
                <span>Скачать JSON</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors hover:opacity-85"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Загрузить JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
              />
            </div>
          </div>

          {feedback && (
            <div
              className="rounded-lg border px-3 py-2 text-xs font-medium"
              style={{
                borderColor: feedback.ok ? 'var(--success-border)' : 'var(--danger-border)',
                backgroundColor: feedback.ok ? 'var(--success-soft)' : 'var(--danger-soft)',
                color: feedback.ok ? 'var(--success)' : 'var(--danger)',
              }}
            >
              {feedback.text}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border px-4 py-2 text-xs font-semibold"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
              }}
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>Сохранить настройки</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
