import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Loader2, AlertCircle, WifiOff } from 'lucide-react';
import { evaluateLearningState } from '@shared/adaptiveEngine.js';
import {
  DAILY_GOAL_ERROR_MESSAGE,
  isWrongStatus,
  MAX_ATTEMPT_HISTORY,
  MAX_VARIANT_HISTORY,
  parseValidDailyGoal,
  toDateKey,
} from '@shared/progressMerge.js';
import type {
  ActiveTab,
  AdaptiveLearningSummary,
  AttemptSource,
  AuthResponse,
  MetaResponse,
  SyncStatus,
  UserProfile,
  UserProgressStore,
  VariantHistoryItem,
} from './types';
import {
  fetchCurrentUser,
  fetchMeta,
  fetchProfileProgress,
  logoutUser,
  postProfileAttempt,
  syncProfileProgress,
  updateProfileSettings,
  type IncrementalUpdatePayload,
} from './lib/api';
import {
  enqueueOfflineAttempt,
  flushOfflineAttempts,
  getOfflineBankStatus,
} from './lib/offlineBank';
import {
  createDefaultProgress,
  hasPendingSync,
  loadProgress,
  markPendingSync,
  mergeProgressData,
  saveProgress,
} from './lib/storage';
import { Header } from './components/Header';
import { MobileBottomNav } from './components/MobileBottomNav';
import { InstallAppPrompt } from './components/InstallAppPrompt';
import { ChangelogModal } from './components/ChangelogModal';
import { AuthModal } from './components/AuthModal';
import { ProfileSettingsModal } from './components/ProfileSettingsModal';
import { LearningPlanView } from './components/LearningPlanView';
import { BankExplorer } from './components/BankExplorer';
import { VariantBuilder } from './components/VariantBuilder';
import { MistakesView } from './components/MistakesView';
import { StatsDashboard } from './components/StatsDashboard';
import { DictionariesModal } from './components/DictionariesModal';
import { BlitzFlashcardSession } from './components/BlitzFlashcardSession';
import {
  parseInitialTabFromSearch,
  syncThemeColorMeta,
  usePwaInstall,
} from './lib/pwa';

const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.5.0';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(() =>
    parseInitialTabFromSearch(typeof window !== 'undefined' ? window.location.search : '')
  );
  const pwa = usePwaInstall();
  const [progress, setProgress] = useState<UserProgressStore>(() => loadProgress());
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [serverAdaptive, setServerAdaptive] = useState<AdaptiveLearningSummary | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');

  const [changelogOpen, setChangelogOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [dictionariesOpen, setDictionariesOpen] = useState(false);
  const [dictionariesTab, setDictionariesTab] = useState<'orthoepy' | 'paronyms'>('orthoepy');
  const [blitzMode, setBlitzMode] = useState<'orthoepy' | 'paronyms' | null>(null);
  const [pendingQuickDrill, setPendingQuickDrill] = useState<{
    egeNumber: number;
    count: number;
    format22?: 'all' | 'new_2027' | 'legacy_text';
    seq: number;
  } | null>(null);

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [offlineBankAvailable, setOfflineBankAvailable] = useState(false);

  const [jumpEgeNumbers, setJumpEgeNumbers] = useState<number[] | undefined>(undefined);
  const [jumpTheme, setJumpTheme] = useState<string | undefined>(undefined);

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const userRef = useRef(user);
  userRef.current = user;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  // Синхронизация темы с атрибутом html[data-theme] и meta[name="theme-color"]
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', progress.theme);
    syncThemeColorMeta(progress.theme);
  }, [progress.theme]);

  // Автосохранение прогресса в localStorage (schemaVersion: 2)
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Загрузка справочника заданий и тем КЭС
  useEffect(() => {
    let cancelled = false;
    setMetaLoading(true);
    fetchMeta()
      .then((data) => {
        if (!cancelled) {
          setMeta(data);
          setMetaError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setMetaError(
            err instanceof Error ? err.message : 'Не удалось подключиться к серверу тренажёра.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setMetaLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Восстановление сессии пользователя и синхронизация прогресса при запуске
  useEffect(() => {
    let cancelled = false;
    fetchCurrentUser()
      .then(async ({ user: currentUser }) => {
        if (cancelled || !currentUser) return;
        setUser(currentUser);
        setSyncStatus('syncing');
        try {
          const pending = hasPendingSync();
          const res = pending
            ? await syncProfileProgress(progressRef.current, true)
            : await fetchProfileProgress();
          if (cancelled) return;
          const merged = mergeProgressData(res.progress, progressRef.current, {
            unionBookmarks: pending,
          });
          setProgress({
            ...merged,
            theme: progressRef.current.theme,
            preferences: {
              targetScore: currentUser.targetScore,
              examDate: currentUser.examDate,
              dailyGoal: currentUser.dailyGoal,
            },
          });
          setServerAdaptive(res.adaptive);
          markPendingSync(false);
          setSyncStatus('synced');
        } catch {
          if (!cancelled) setSyncStatus('offline');
        }
      })
      .catch(() => {
        // Гостевой режим или сеть недоступна
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Проверка наличия локальной офлайн-базы и отслеживание статуса сети
  useEffect(() => {
    void getOfflineBankStatus()
      .then((status) => setOfflineBankAvailable(status.available))
      .catch(() => {});

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Автоматическая повторная синхронизация при восстановлении сети
  useEffect(() => {
    const handleOnline = async () => {
      if (!userRef.current) return;
      const hadPending = hasPendingSync();
      setSyncStatus('syncing');
      try {
        await flushOfflineAttempts<IncrementalUpdatePayload>(async (payload) => {
          await postProfileAttempt(payload);
        });
        if (hadPending) {
          const res = await syncProfileProgress(progressRef.current, true);
          setProgress((prev) => ({
            ...res.progress,
            theme: prev.theme,
          }));
          setServerAdaptive(res.adaptive);
        }
        markPendingSync(false);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('offline');
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  const syncIncremental = useCallback((payload: IncrementalUpdatePayload) => {
    if (!userRef.current) return;
    setSyncStatus('syncing');
    postProfileAttempt(payload)
      .then((res) => {
        setServerAdaptive(res.adaptive);
        markPendingSync(false);
        setSyncStatus('synced');
      })
      .catch(() => {
        markPendingSync(true);
        void enqueueOfflineAttempt(payload);
        setSyncStatus('offline');
      });
  }, []);

  const handleToggleTheme = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const handleToggleFavorite = useCallback(
    (fipiId: string) => {
      const id = fipiId.toUpperCase();
      const now = new Date().toISOString();
      let nextBookmarked = true;
      setProgress((prev) => {
        const exists = prev.favorites.includes(id);
        nextBookmarked = !exists;
        const existingTask = prev.tasks[id];
        return {
          ...prev,
          favorites: exists ? prev.favorites.filter((x) => x !== id) : [...prev.favorites, id],
          tasks: existingTask
            ? {
                ...prev.tasks,
                [id]: { ...existingTask, bookmarked: nextBookmarked, updatedAt: now },
              }
            : prev.tasks,
          updatedAt: now,
        };
      });
      syncIncremental({ kind: 'bookmark', fipiId: id, bookmarked: nextBookmarked });
    },
    [syncIncremental]
  );

  const handleSaveNote = useCallback(
    (fipiId: string, text: string) => {
      const id = fipiId.toUpperCase();
      const now = new Date().toISOString();
      setProgress((prev) => {
        const nextNotes = { ...prev.notes };
        if (text.trim()) {
          nextNotes[id] = text;
        } else {
          delete nextNotes[id];
        }
        const existingTask = prev.tasks[id];
        return {
          ...prev,
          notes: nextNotes,
          tasks: existingTask
            ? {
                ...prev.tasks,
                [id]: { ...existingTask, note: text, updatedAt: now },
              }
            : prev.tasks,
          updatedAt: now,
        };
      });
      syncIncremental({ kind: 'note', fipiId: id, note: text });
    },
    [syncIncremental]
  );

  const handleRecordAttempt = useCallback(
    (
      fipiId: string,
      egeNumber: number | null,
      answer: string,
      correct: boolean | null,
      extra?: { source?: AttemptSource; kesCodes?: string[]; themes?: string[] }
    ) => {
      const id = fipiId.toUpperCase();
      const now = new Date().toISOString();
      const source: AttemptSource = extra?.source || 'bank';

      setProgress((prev) => {
        const existing = prev.tasks[id];
        const attempts = [
          ...(existing?.attempts || []),
          { answer, correct, at: now },
        ].slice(-20);

        let nextStatus = existing?.status || 'unsolved';
        let nextStreak = prev.streak;
        let nextBest = prev.bestStreak;
        let attemptsCount = existing?.attemptsCount || 0;
        let correctCount = existing?.correctCount || 0;
        let wrongCount = existing?.wrongCount || 0;
        let lastCorrectAt = existing?.lastCorrectAt || null;

        if (correct === true) {
          nextStatus = 'correct';
          nextStreak = prev.streak + 1;
          nextBest = Math.max(prev.bestStreak, nextStreak);
          attemptsCount += 1;
          correctCount += 1;
          lastCorrectAt = now;
        } else if (correct === false) {
          nextStatus = 'wrong';
          nextStreak = 0;
          attemptsCount += 1;
          wrongCount += 1;
        }

        const nextHistory =
          typeof correct === 'boolean'
            ? [
                ...prev.attemptHistory,
                {
                  fipiId: id,
                  egeNumber,
                  kesCodes: extra?.kesCodes || [],
                  themes: extra?.themes || [],
                  correct,
                  timestamp: now,
                  source,
                },
              ].slice(-MAX_ATTEMPT_HISTORY)
            : prev.attemptHistory;

        const nextDaily = { ...prev.dailyActivity };
        if (typeof correct === 'boolean') {
          const dayKey = toDateKey(now);
          const dayEntry = nextDaily[dayKey] || { solved: 0, correct: 0 };
          nextDaily[dayKey] = {
            solved: dayEntry.solved + 1,
            correct: dayEntry.correct + (correct ? 1 : 0),
          };
        }

        return {
          ...prev,
          streak: nextStreak,
          bestStreak: nextBest,
          tasks: {
            ...prev.tasks,
            [id]: {
              fipiId: id,
              egeNumber,
              status: nextStatus,
              attempts,
              attemptsCount,
              correctCount,
              wrongCount,
              lastAttemptAt: now,
              lastCorrectAt,
              lastAnswer: answer,
              bookmarked: existing?.bookmarked ?? prev.favorites.includes(id),
              note: existing?.note ?? prev.notes[id] ?? '',
              updatedAt: now,
            },
          },
          attemptHistory: nextHistory,
          dailyActivity: nextDaily,
          updatedAt: now,
        };
      });

      setServerAdaptive(null);
      syncIncremental({
        kind: 'attempt',
        fipiId: id,
        egeNumber,
        answer,
        correct,
        source,
        kesCodes: extra?.kesCodes,
        themes: extra?.themes,
      });
    },
    [syncIncremental]
  );

  const handleSelfCheck = useCallback(
    (
      fipiId: string,
      egeNumber: number | null,
      passed: boolean,
      extra?: { source?: AttemptSource }
    ) => {
      const id = fipiId.toUpperCase();
      const now = new Date().toISOString();
      const source: AttemptSource = extra?.source || 'bank';

      setProgress((prev) => {
        const existing = prev.tasks[id];
        const nextStreak = passed ? prev.streak + 1 : 0;
        const dayKey = toDateKey(now);
        const dayEntry = prev.dailyActivity[dayKey] || { solved: 0, correct: 0 };

        return {
          ...prev,
          streak: nextStreak,
          bestStreak: Math.max(prev.bestStreak, nextStreak),
          tasks: {
            ...prev.tasks,
            [id]: {
              fipiId: id,
              egeNumber,
              status: passed ? 'self_checked' : 'wrong',
              attempts: existing?.attempts || [],
              attemptsCount: (existing?.attemptsCount || 0) + 1,
              correctCount: (existing?.correctCount || 0) + (passed ? 1 : 0),
              wrongCount: (existing?.wrongCount || 0) + (passed ? 0 : 1),
              lastAttemptAt: now,
              lastCorrectAt: passed ? now : existing?.lastCorrectAt || null,
              bookmarked: existing?.bookmarked ?? prev.favorites.includes(id),
              note: existing?.note ?? prev.notes[id] ?? '',
              updatedAt: now,
            },
          },
          attemptHistory: [
            ...prev.attemptHistory,
            {
              fipiId: id,
              egeNumber,
              kesCodes: [],
              themes: [],
              correct: passed,
              timestamp: now,
              source,
            },
          ].slice(-MAX_ATTEMPT_HISTORY),
          dailyActivity: {
            ...prev.dailyActivity,
            [dayKey]: {
              solved: dayEntry.solved + 1,
              correct: dayEntry.correct + (passed ? 1 : 0),
            },
          },
          updatedAt: now,
        };
      });

      setServerAdaptive(null);
      syncIncremental({ kind: 'self_check', fipiId: id, egeNumber, passed, source });
    },
    [syncIncremental]
  );

  const handleRecordVariant = useCallback(
    (variant: VariantHistoryItem) => {
      const now = new Date().toISOString();
      setProgress((prev) => ({
        ...prev,
        variantHistory: [
          variant,
          ...prev.variantHistory.filter((v) => v.id !== variant.id),
        ].slice(0, MAX_VARIANT_HISTORY),
        updatedAt: now,
      }));
      syncIncremental({ kind: 'variant', variant });
    },
    [syncIncremental]
  );

  const handleAuthSuccess = useCallback((res: AuthResponse) => {
    setUser(res.user);
    setProgress((prev) => ({
      ...res.progress,
      theme: prev.theme,
      preferences: {
        targetScore: res.user.targetScore,
        examDate: res.user.examDate,
        dailyGoal: res.user.dailyGoal,
      },
    }));
    setServerAdaptive(res.adaptive);
    markPendingSync(false);
    setSyncStatus('synced');
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await logoutUser();
    } catch {
      // Выходим локально даже при временном обрыве сети
    }
    setUser(null);
    setServerAdaptive(null);
    setSyncStatus('idle');
    markPendingSync(false);
  }, []);

  const handleSaveSettings = useCallback(
    async (patch: {
      displayName?: string;
      targetScore: number;
      examDate: string | null;
      dailyGoal: number;
    }) => {
      const validDailyGoal = parseValidDailyGoal(patch.dailyGoal);
      if (validDailyGoal === null) {
        throw new Error(DAILY_GOAL_ERROR_MESSAGE);
      }
      const cleanPatch = { ...patch, dailyGoal: validDailyGoal };
      const now = new Date().toISOString();
      if (userRef.current) {
        const res = await updateProfileSettings(cleanPatch);
        setUser(res.user);
        setServerAdaptive(res.adaptive);
        setProgress((prev) => ({
          ...prev,
          preferences: {
            targetScore: res.user.targetScore,
            examDate: res.user.examDate,
            dailyGoal: res.user.dailyGoal,
          },
          updatedAt: now,
        }));
        setSyncStatus('synced');
      } else {
        setProgress((prev) => ({
          ...prev,
          preferences: {
            targetScore: cleanPatch.targetScore,
            examDate: cleanPatch.examDate,
            dailyGoal: cleanPatch.dailyGoal,
          },
          updatedAt: now,
        }));
      }
    },
    []
  );

  const handleSaveDailyGoal = useCallback(async (nextGoal: number) => {
    const validGoal = parseValidDailyGoal(nextGoal);
    if (validGoal === null) {
      throw new Error(DAILY_GOAL_ERROR_MESSAGE);
    }
    const now = new Date().toISOString();
    if (userRef.current) {
      const res = await updateProfileSettings({ dailyGoal: validGoal });
      setUser(res.user);
      setServerAdaptive(res.adaptive);
      setProgress((prev) => ({
        ...prev,
        preferences: {
          ...prev.preferences,
          targetScore: res.user.targetScore,
          examDate: res.user.examDate,
          dailyGoal: res.user.dailyGoal,
        },
        updatedAt: now,
      }));
      setSyncStatus('synced');
    } else {
      setProgress((prev) => ({
        ...prev,
        preferences: {
          ...prev.preferences,
          dailyGoal: validGoal,
        },
        updatedAt: now,
      }));
    }
  }, []);

  const handleOpenDictionaries = useCallback((tab: 'orthoepy' | 'paronyms' = 'orthoepy') => {
    setDictionariesTab(tab);
    setDictionariesOpen(true);
  }, []);

  const handleStartQuickDrill = useCallback(
    (egeNumber: number, count: number, format22?: 'all' | 'new_2027' | 'legacy_text') => {
      setPendingQuickDrill({ egeNumber, count, format22, seq: Date.now() });
      setActiveTab('plan');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    []
  );

  const handleConsumePendingQuickDrill = useCallback(() => {
    setPendingQuickDrill(null);
  }, []);

  const handleTabChange = useCallback((nextTab: ActiveTab) => {
    if (activeTabRef.current !== nextTab && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    setActiveTab(nextTab);
  }, []);

  const handleJumpToBank = useCallback((opts: { egeNumbers?: number[]; theme?: string }) => {
    setJumpEgeNumbers(opts.egeNumbers);
    setJumpTheme(opts.theme);
    setActiveTab('bank');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleJumpToEgeNumber = useCallback((num: number) => {
    setJumpEgeNumbers([num]);
    setJumpTheme(undefined);
    setActiveTab('bank');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleClearJump = useCallback(() => {
    setJumpEgeNumbers(undefined);
    setJumpTheme(undefined);
  }, []);

  const handleImportProgress = useCallback((imported: UserProgressStore) => {
    const merged = mergeProgressData(progressRef.current, imported, { unionBookmarks: true });
    setProgress({
      ...merged,
      theme: progressRef.current.theme,
    });
    setServerAdaptive(null);
    if (userRef.current) {
      setSyncStatus('syncing');
      syncProfileProgress(merged, true)
        .then((res) => {
          setProgress((prev) => ({ ...res.progress, theme: prev.theme }));
          setServerAdaptive(res.adaptive);
          markPendingSync(false);
          setSyncStatus('synced');
        })
        .catch(() => {
          markPendingSync(true);
          setSyncStatus('offline');
        });
    }
  }, []);

  const handleResetProgress = useCallback(() => {
    const fresh = {
      ...createDefaultProgress(),
      theme: progressRef.current.theme,
      preferences: progressRef.current.preferences,
      updatedAt: new Date().toISOString(),
    };
    setProgress(fresh);
    setServerAdaptive(null);
  }, []);

  // Локальный адаптивный анализ (мгновенно пересчитывается при каждом ответе; серверный используется если свежий)
  const adaptive = useMemo(() => {
    if (serverAdaptive) return serverAdaptive;
    return evaluateLearningState(progress, {
      targetScore: user?.targetScore ?? progress.preferences?.targetScore,
      dailyGoal: user?.dailyGoal ?? progress.preferences?.dailyGoal,
      examDate: user?.examDate ?? progress.preferences?.examDate,
    });
  }, [progress, user, serverAdaptive]);

  const mistakesCount = useMemo(
    () => Object.values(progress.tasks).filter((t) => isWrongStatus(t.status)).length,
    [progress.tasks]
  );

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        activeTab={activeTab}
        onTabChange={handleTabChange}
        theme={progress.theme}
        onToggleTheme={handleToggleTheme}
        version={APP_VERSION}
        onOpenChangelog={() => setChangelogOpen(true)}
        mistakesCount={mistakesCount}
        totalTasks={meta?.totalTasks || 0}
        user={user}
        dayStreak={adaptive.activity.currentDayStreak}
        syncStatus={syncStatus}
        canInstallApp={pwa.canInstall}
        onInstallApp={() => void pwa.promptInstall()}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenSettings={() => setSettingsModalOpen(true)}
        onOpenDictionaries={() => handleOpenDictionaries('orthoepy')}
        onLogout={() => void handleLogout()}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-3 pt-4 pb-28 sm:px-6 sm:pt-6 md:pb-10">
        {!isOnline && (
          <div
            role="status"
            className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
            style={{
              borderColor: offlineBankAvailable ? 'var(--success-border)' : 'var(--warning-border)',
              backgroundColor: offlineBankAvailable ? 'var(--success-soft)' : 'var(--warning-soft)',
              color: offlineBankAvailable ? 'var(--success)' : 'var(--warning)',
            }}
          >
            <div className="flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>
                {offlineBankAvailable
                  ? 'Офлайн-режим: задания и проверка ответов работают из загруженной базы. Попытки синхронизируются при появлении сети.'
                  : 'Нет подключения к сети. Чтобы решать все 2 090 заданий офлайн, скачайте базу в настройках профиля.'}
              </span>
            </div>
            {!offlineBankAvailable && (
              <button
                type="button"
                onClick={() => setSettingsModalOpen(true)}
                className="shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
                style={{
                  borderColor: 'var(--warning-border)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                }}
              >
                Открыть настройки
              </button>
            )}
          </div>
        )}
        <InstallAppPrompt pwa={pwa} />
        {metaLoading ? (
          <div
            className="flex items-center justify-center gap-2.5 rounded-xl border py-20 text-sm"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-secondary)',
            }}
          >
            <Loader2 className="h-5 w-5 animate-spin" style={{ color: 'var(--accent)' }} />
            <span>Подготавливаем архив заданий ФИПИ…</span>
          </div>
        ) : metaError || !meta ? (
          <div
            className="flex flex-col items-center justify-center rounded-xl border p-8 text-center"
            style={{
              borderColor: 'var(--danger-border)',
              backgroundColor: 'var(--danger-soft)',
              color: 'var(--danger)',
            }}
          >
            <AlertCircle className="h-8 w-8" />
            <h2 className="mt-2 font-serif-editorial text-lg font-bold">
              Не удалось загрузить базу заданий
            </h2>
            <p className="mt-1 text-sm">{metaError || 'Неизвестная ошибка соединения.'}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Обновить страницу
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'plan' && (
              <LearningPlanView
                user={user}
                progress={progress}
                adaptive={adaptive}
                onToggleFavorite={handleToggleFavorite}
                onSaveNote={handleSaveNote}
                onRecordAttempt={handleRecordAttempt}
                onSelfCheck={handleSelfCheck}
                onJumpToBank={handleJumpToBank}
                onOpenSettings={() => setSettingsModalOpen(true)}
                onOpenAuth={() => setAuthModalOpen(true)}
                onSaveDailyGoal={handleSaveDailyGoal}
                onStartBlitz={(mode) => setBlitzMode(mode)}
                onOpenDictionaries={handleOpenDictionaries}
                pendingQuickDrill={pendingQuickDrill}
                onConsumePendingQuickDrill={handleConsumePendingQuickDrill}
              />
            )}

            {activeTab === 'bank' && (
              <BankExplorer
                meta={meta}
                progress={progress}
                masteryByNumber={adaptive.masteryByNumber}
                initialEgeNumbers={jumpEgeNumbers}
                initialTheme={jumpTheme}
                onClearInitialFilter={handleClearJump}
                onToggleFavorite={handleToggleFavorite}
                onSaveNote={handleSaveNote}
                onRecordAttempt={handleRecordAttempt}
                onSelfCheck={handleSelfCheck}
                onStartQuickDrill={handleStartQuickDrill}
                onStartBlitz={(mode) => setBlitzMode(mode)}
                onOpenDictionaries={handleOpenDictionaries}
              />
            )}

            {activeTab === 'variant' && (
              <VariantBuilder
                meta={meta}
                progress={progress}
                onToggleFavorite={handleToggleFavorite}
                onSaveNote={handleSaveNote}
                onRecordAttempt={handleRecordAttempt}
                onSelfCheck={handleSelfCheck}
                onRecordVariant={handleRecordVariant}
                onOpenDictionaries={handleOpenDictionaries}
              />
            )}

            {activeTab === 'mistakes' && (
              <MistakesView
                progress={progress}
                onToggleFavorite={handleToggleFavorite}
                onSaveNote={handleSaveNote}
                onRecordAttempt={handleRecordAttempt}
                onSelfCheck={handleSelfCheck}
                onGoToBank={() => handleTabChange('bank')}
                onOpenDictionaries={handleOpenDictionaries}
              />
            )}

            {activeTab === 'stats' && (
              <StatsDashboard
                meta={meta}
                progress={progress}
                adaptive={adaptive}
                onJumpToEgeNumber={handleJumpToEgeNumber}
                onImportProgress={handleImportProgress}
                onResetProgress={handleResetProgress}
              />
            )}
          </>
        )}
      </main>

      <footer
        className="mt-auto mb-14 border-t py-4 text-center text-xs md:mb-0"
        style={{
          borderColor: 'var(--border-color)',
          color: 'var(--text-muted)',
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 sm:px-6">
          <span>Русский ЕГЭ • Архив заданий открытого банка ФИПИ</span>
          <button
            type="button"
            onClick={() => setChangelogOpen(true)}
            className="underline underline-offset-2 hover:opacity-80"
          >
            Версия v{APP_VERSION} • История обновлений
          </button>
        </div>
      </footer>

      <MobileBottomNav
        activeTab={activeTab}
        onTabChange={handleTabChange}
        mistakesCount={mistakesCount}
      />

      <ChangelogModal
        open={changelogOpen}
        onClose={() => setChangelogOpen(false)}
        totalTasks={meta?.totalTasks || 0}
        scrapedAt={meta?.scrapedAt || null}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        guestProgress={progress}
        onAuthSuccess={handleAuthSuccess}
      />

      <ProfileSettingsModal
        open={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        user={user}
        progress={progress}
        onSaveSettings={handleSaveSettings}
        onImportProgress={handleImportProgress}
        onOfflineStatusChange={setOfflineBankAvailable}
      />

      <DictionariesModal
        open={dictionariesOpen}
        initialTab={dictionariesTab}
        onClose={() => setDictionariesOpen(false)}
        onStartBlitz={(mode) => {
          setDictionariesOpen(false);
          setBlitzMode(mode);
        }}
      />

      {blitzMode && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Блиц-карточки"
          onClick={() => setBlitzMode(null)}
        >
          <div className="w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <BlitzFlashcardSession
              mode={blitzMode}
              onClose={() => setBlitzMode(null)}
              onSwitchMode={(nextMode) => setBlitzMode(nextMode)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
