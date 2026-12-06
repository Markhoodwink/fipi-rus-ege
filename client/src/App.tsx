import { useState, useEffect, useCallback, useMemo } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import type { ActiveTab, MetaResponse, UserProgressStore } from './types';
import { fetchMeta } from './lib/api';
import { createDefaultProgress, loadProgress, saveProgress } from './lib/storage';
import { Header } from './components/Header';
import { ChangelogModal } from './components/ChangelogModal';
import { BankExplorer } from './components/BankExplorer';
import { VariantBuilder } from './components/VariantBuilder';
import { MistakesView } from './components/MistakesView';
import { StatsDashboard } from './components/StatsDashboard';

const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('bank');
  const [progress, setProgress] = useState<UserProgressStore>(() => loadProgress());
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [jumpEgeNumbers, setJumpEgeNumbers] = useState<number[] | undefined>(undefined);

  // Синхронизация темы с атрибутом html[data-theme]
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', progress.theme);
  }, [progress.theme]);

  // Автосохранение прогресса в localStorage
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

  const handleToggleTheme = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  }, []);

  const handleToggleFavorite = useCallback((fipiId: string) => {
    const id = fipiId.toUpperCase();
    setProgress((prev) => {
      const exists = prev.favorites.includes(id);
      return {
        ...prev,
        favorites: exists ? prev.favorites.filter((x) => x !== id) : [...prev.favorites, id],
      };
    });
  }, []);

  const handleSaveNote = useCallback((fipiId: string, text: string) => {
    const id = fipiId.toUpperCase();
    setProgress((prev) => {
      const nextNotes = { ...prev.notes };
      if (text.trim()) {
        nextNotes[id] = text;
      } else {
        delete nextNotes[id];
      }
      return { ...prev, notes: nextNotes };
    });
  }, []);

  const handleRecordAttempt = useCallback(
    (fipiId: string, egeNumber: number | null, answer: string, correct: boolean | null) => {
      const id = fipiId.toUpperCase();
      const now = new Date().toISOString();
      setProgress((prev) => {
        const existing = prev.tasks[id];
        const attempts = [
          ...(existing?.attempts || []),
          { answer, correct, at: now },
        ].slice(-20);

        let nextStatus = existing?.status || 'unsolved';
        let nextStreak = prev.streak;
        let nextBest = prev.bestStreak;

        if (correct === true) {
          nextStatus = 'correct';
          nextStreak = prev.streak + 1;
          nextBest = Math.max(prev.bestStreak, nextStreak);
        } else if (correct === false) {
          nextStatus = 'mistake';
          nextStreak = 0;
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
              lastAnswer: answer,
              updatedAt: now,
            },
          },
        };
      });
    },
    []
  );

  const handleSelfCheck = useCallback(
    (fipiId: string, egeNumber: number | null, passed: boolean) => {
      const id = fipiId.toUpperCase();
      const now = new Date().toISOString();
      setProgress((prev) => {
        const existing = prev.tasks[id];
        const nextStreak = passed ? prev.streak + 1 : 0;
        return {
          ...prev,
          streak: nextStreak,
          bestStreak: Math.max(prev.bestStreak, nextStreak),
          tasks: {
            ...prev.tasks,
            [id]: {
              fipiId: id,
              egeNumber,
              status: passed ? 'correct' : 'mistake',
              attempts: existing?.attempts || [],
              updatedAt: now,
            },
          },
        };
      });
    },
    []
  );

  const handleJumpToEgeNumber = useCallback((num: number) => {
    setJumpEgeNumbers([num]);
    setActiveTab('bank');
  }, []);

  const handleClearJump = useCallback(() => {
    setJumpEgeNumbers(undefined);
  }, []);

  const handleImportProgress = useCallback((imported: UserProgressStore) => {
    setProgress((prev) => ({
      ...imported,
      theme: prev.theme,
    }));
  }, []);

  const handleResetProgress = useCallback(() => {
    setProgress((prev) => ({
      ...createDefaultProgress(),
      theme: prev.theme,
    }));
  }, []);

  const mistakesCount = useMemo(
    () => Object.values(progress.tasks).filter((t) => t.status === 'mistake').length,
    [progress.tasks]
  );

  return (
    <div className="flex min-h-screen flex-col">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        theme={progress.theme}
        onToggleTheme={handleToggleTheme}
        version={APP_VERSION}
        onOpenChangelog={() => setChangelogOpen(true)}
        mistakesCount={mistakesCount}
        totalTasks={meta?.totalTasks || 0}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-5 sm:px-6 sm:py-6">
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
            {activeTab === 'bank' && (
              <BankExplorer
                meta={meta}
                progress={progress}
                initialEgeNumbers={jumpEgeNumbers}
                onClearInitialFilter={handleClearJump}
                onToggleFavorite={handleToggleFavorite}
                onSaveNote={handleSaveNote}
                onRecordAttempt={handleRecordAttempt}
                onSelfCheck={handleSelfCheck}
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
              />
            )}

            {activeTab === 'mistakes' && (
              <MistakesView
                progress={progress}
                onToggleFavorite={handleToggleFavorite}
                onSaveNote={handleSaveNote}
                onRecordAttempt={handleRecordAttempt}
                onSelfCheck={handleSelfCheck}
                onGoToBank={() => setActiveTab('bank')}
              />
            )}

            {activeTab === 'stats' && (
              <StatsDashboard
                meta={meta}
                progress={progress}
                onJumpToEgeNumber={handleJumpToEgeNumber}
                onImportProgress={handleImportProgress}
                onResetProgress={handleResetProgress}
              />
            )}
          </>
        )}
      </main>

      <footer
        className="mt-auto border-t py-4 text-center text-xs"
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

      <ChangelogModal
        open={changelogOpen}
        onClose={() => setChangelogOpen(false)}
        totalTasks={meta?.totalTasks || 0}
        scrapedAt={meta?.scrapedAt || null}
      />
    </div>
  );
}

export default App;
