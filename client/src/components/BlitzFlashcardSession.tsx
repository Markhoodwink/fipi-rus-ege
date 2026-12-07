import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import {
  FIPI_ORTHOEPY_WORDS,
  FIPI_PARONYM_GROUPS,
  type OrthoepyEntry,
  type ParonymGroup,
} from '../data/fipiDictionaries';

export interface BlitzFlashcardSessionProps {
  mode: 'orthoepy' | 'paronyms';
  onClose: () => void;
  onSwitchMode?: (mode: 'orthoepy' | 'paronyms') => void;
}

const ROUND_SIZE = 15;

interface BlitzOption {
  text: string;
  isCorrect: boolean;
}

interface OrthoepyBlitzCard {
  uid: string;
  key: string;
  kind: 'orthoepy';
  entry: OrthoepyEntry;
  options: BlitzOption[];
  isRetry: boolean;
}

interface ParonymBlitzCard {
  uid: string;
  key: string;
  kind: 'paronyms';
  group: ParonymGroup;
  options: BlitzOption[];
  isRetry: boolean;
}

type BlitzCard = OrthoepyBlitzCard | ParonymBlitzCard;

type MissedItem =
  | {
      key: string;
      kind: 'orthoepy';
      entry: OrthoepyEntry;
    }
  | {
      key: string;
      kind: 'paronyms';
      group: ParonymGroup;
    };

interface BlitzSessionState {
  mode: 'orthoepy' | 'paronyms';
  deck: BlitzCard[];
  initialCount: number;
  currentIndex: number;
  selectedOptionIdx: number | null;
  streak: number;
  bestStreak: number;
  firstTryCorrectCount: number;
  requeuedKeys: string[];
  missedItems: MissedItem[];
  finished: boolean;
  nextSeq: number;
}

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function createOrthoepyCard(
  entry: OrthoepyEntry,
  isRetry: boolean,
  seq: number
): OrthoepyBlitzCard {
  const options = shuffleArray<BlitzOption>([
    { text: entry.wordDisplay, isCorrect: true },
    { text: entry.wrongDisplay, isCorrect: false },
  ]);
  return {
    uid: `orthoepy-${entry.normalized}-${seq}`,
    key: entry.normalized,
    kind: 'orthoepy',
    entry,
    options,
    isRetry,
  };
}

function createParonymCard(
  group: ParonymGroup,
  isRetry: boolean,
  seq: number
): ParonymBlitzCard {
  const options = shuffleArray(group.words).map((w) => ({
    text: w.word,
    isCorrect: w.word === group.correctWord,
  }));
  return {
    uid: `paronym-${group.id}-${seq}`,
    key: group.id,
    kind: 'paronyms',
    group,
    options,
    isRetry,
  };
}

function initSessionState(mode: 'orthoepy' | 'paronyms'): BlitzSessionState {
  let deck: BlitzCard[];
  if (mode === 'orthoepy') {
    const picked = shuffleArray(FIPI_ORTHOEPY_WORDS).slice(
      0,
      Math.min(ROUND_SIZE, FIPI_ORTHOEPY_WORDS.length)
    );
    deck = picked.map((entry, idx) => createOrthoepyCard(entry, false, idx + 1));
  } else {
    const picked = shuffleArray(FIPI_PARONYM_GROUPS).slice(
      0,
      Math.min(ROUND_SIZE, FIPI_PARONYM_GROUPS.length)
    );
    deck = picked.map((group, idx) => createParonymCard(group, false, idx + 1));
  }

  return {
    mode,
    deck,
    initialCount: deck.length,
    currentIndex: 0,
    selectedOptionIdx: null,
    streak: 0,
    bestStreak: 0,
    firstTryCorrectCount: 0,
    requeuedKeys: [],
    missedItems: [],
    finished: deck.length === 0,
    nextSeq: deck.length + 1,
  };
}

function renderStressWord(word: string) {
  return Array.from(word).map((ch, idx) => {
    if (!/[А-ЯЁ]/.test(ch)) {
      return <span key={idx}>{ch}</span>;
    }
    return (
      <span
        key={idx}
        className="font-extrabold underline decoration-2 underline-offset-4"
      >
        {ch}
      </span>
    );
  });
}

function renderParonymSentence(
  sentence: string,
  correctWord: string,
  revealed: boolean
) {
  const parts = sentence.split('___');
  if (parts.length === 1) {
    return <span>{sentence}</span>;
  }

  return parts.map((part, idx) => (
    <span key={idx}>
      {part}
      {idx < parts.length - 1 &&
        (revealed ? (
          <span
            className="mx-1 inline-flex items-center rounded-md border px-2 py-0.5 font-bold"
            style={{
              backgroundColor: 'var(--success-soft)',
              borderColor: 'var(--success-border)',
              color: 'var(--success)',
            }}
          >
            {correctWord}
          </span>
        ) : (
          <span
            className="mx-1 inline-flex min-w-[5.25rem] items-center justify-center rounded-md border border-dashed px-2.5 py-0.5 font-mono-id text-sm font-semibold"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--accent-border)',
              color: 'var(--accent)',
            }}
          >
            •••
          </span>
        ))}
    </span>
  ));
}

export function BlitzFlashcardSession({
  mode,
  onClose,
  onSwitchMode,
}: BlitzFlashcardSessionProps) {
  const [session, setSession] = useState<BlitzSessionState>(() => initSessionState(mode));

  useEffect(() => {
    setSession((prev) => (prev.mode === mode ? prev : initSessionState(mode)));
  }, [mode]);

  const modeBadgeLabel =
    mode === 'orthoepy' ? '⚡ Блиц: Ударения (№4)' : '⚡ Блиц: Паронимы (№5)';
  const otherMode: 'orthoepy' | 'paronyms' = mode === 'orthoepy' ? 'paronyms' : 'orthoepy';
  const otherModeLabel =
    otherMode === 'orthoepy' ? '⚡ Ударения (№4)' : '⚡ Паронимы (№5)';

  const handleRestart = useCallback(() => {
    setSession(initSessionState(mode));
  }, [mode]);

  const handleSelectOption = useCallback((optionIdx: number) => {
    setSession((prev) => {
      if (prev.finished || prev.selectedOptionIdx !== null) return prev;
      const currentCard = prev.deck[prev.currentIndex];
      if (!currentCard) return prev;
      const chosen = currentCard.options[optionIdx];
      if (!chosen) return prev;

      const isCorrect = chosen.isCorrect;
      const nextStreak = isCorrect ? prev.streak + 1 : 0;
      const nextBestStreak = Math.max(prev.bestStreak, nextStreak);
      const nextFirstTryCorrect =
        !currentCard.isRetry && isCorrect
          ? prev.firstTryCorrectCount + 1
          : prev.firstTryCorrectCount;

      let nextMissed = prev.missedItems;
      if (!isCorrect && !prev.missedItems.some((m) => m.key === currentCard.key)) {
        const missedEntry: MissedItem =
          currentCard.kind === 'orthoepy'
            ? { key: currentCard.key, kind: 'orthoepy', entry: currentCard.entry }
            : { key: currentCard.key, kind: 'paronyms', group: currentCard.group };
        nextMissed = [...prev.missedItems, missedEntry];
      }

      let nextDeck = prev.deck;
      let nextRequeuedKeys = prev.requeuedKeys;
      let nextSeq = prev.nextSeq;

      // Повторно ставим ошибочную карточку в колоду (максимум 1 раз за раунд)
      if (!isCorrect && !prev.requeuedKeys.includes(currentCard.key)) {
        const retryCard =
          currentCard.kind === 'orthoepy'
            ? createOrthoepyCard(currentCard.entry, true, nextSeq)
            : createParonymCard(currentCard.group, true, nextSeq);
        const insertIdx = Math.min(prev.deck.length, prev.currentIndex + 4);
        nextDeck = [
          ...prev.deck.slice(0, insertIdx),
          retryCard,
          ...prev.deck.slice(insertIdx),
        ];
        nextRequeuedKeys = [...prev.requeuedKeys, currentCard.key];
        nextSeq += 1;
      }

      return {
        ...prev,
        deck: nextDeck,
        selectedOptionIdx: optionIdx,
        streak: nextStreak,
        bestStreak: nextBestStreak,
        firstTryCorrectCount: nextFirstTryCorrect,
        requeuedKeys: nextRequeuedKeys,
        missedItems: nextMissed,
        nextSeq,
      };
    });
  }, []);

  const handleNext = useCallback(() => {
    setSession((prev) => {
      if (prev.finished || prev.selectedOptionIdx === null) return prev;
      const nextIdx = prev.currentIndex + 1;
      if (nextIdx >= prev.deck.length) {
        return {
          ...prev,
          selectedOptionIdx: null,
          finished: true,
        };
      }
      return {
        ...prev,
        currentIndex: nextIdx,
        selectedOptionIdx: null,
      };
    });
  }, []);

  useEffect(() => {
    if (session.finished || session.selectedOptionIdx === null) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      handleNext();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session.finished, session.selectedOptionIdx, handleNext]);

  const currentCard = session.deck[session.currentIndex];
  const answered = session.selectedOptionIdx !== null;
  const totalCards = session.deck.length;
  const progressPct =
    totalCards > 0
      ? Math.round(
          ((session.currentIndex + (answered ? 1 : 0)) / totalCards) * 100
        )
      : 100;

  if (session.finished || !currentCard) {
    const accuracyPct =
      session.initialCount > 0
        ? Math.round((session.firstTryCorrectCount / session.initialCount) * 100)
        : 0;

    return (
      <section
        className="mx-auto max-w-2xl rounded-2xl border p-4 sm:p-6"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
          boxShadow: 'var(--shadow-card)',
        }}
        aria-label="Итоги блиц-сессии"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className="inline-flex items-center rounded-full px-3 py-1 text-xs font-bold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {modeBadgeLabel}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--bg-hover)]"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-secondary)',
            }}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Закрыть</span>
          </button>
        </div>

        <div className="mt-5 text-center">
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
            style={{
              backgroundColor:
                accuracyPct >= 80 ? 'var(--success-soft)' : 'var(--accent-soft)',
              color: accuracyPct >= 80 ? 'var(--success)' : 'var(--accent)',
            }}
          >
            <Trophy className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2
            className="mt-3 font-serif-editorial text-xl font-bold sm:text-2xl"
            style={{ color: 'var(--text-primary)' }}
          >
            Раунд завершён!
          </h2>
          <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
            {session.missedItems.length === 0
              ? 'Идеально — все карточки пройдены с первой попытки.'
              : 'Ошибочные карточки были закреплены повторно в конце серии.'}
          </p>
        </div>

        {/* Метрики раунда */}
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div
            className="rounded-xl border p-3 text-center"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
            }}
          >
            <div
              className="font-mono-id text-xl font-bold sm:text-2xl"
              style={{
                color:
                  accuracyPct >= 80
                    ? 'var(--success)'
                    : accuracyPct >= 50
                      ? 'var(--warning)'
                      : 'var(--danger)',
              }}
            >
              {accuracyPct}%
            </div>
            <div className="mt-0.5 text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              Точность
            </div>
          </div>

          <div
            className="rounded-xl border p-3 text-center"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
            }}
          >
            <div
              className="font-mono-id text-xl font-bold sm:text-2xl"
              style={{ color: 'var(--text-primary)' }}
            >
              {session.firstTryCorrectCount}/{session.initialCount}
            </div>
            <div className="mt-0.5 text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              С первой попытки
            </div>
          </div>

          <div
            className="rounded-xl border p-3 text-center"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
            }}
          >
            <div
              className="font-mono-id text-xl font-bold sm:text-2xl"
              style={{ color: 'var(--accent)' }}
            >
              {session.bestStreak}
            </div>
            <div className="mt-0.5 text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              Лучшая серия
            </div>
          </div>
        </div>

        {/* Список слов/паронимов для запоминания */}
        {session.missedItems.length > 0 && (
          <div className="mt-5">
            <h3
              className="text-xs font-bold tracking-wide uppercase"
              style={{ color: 'var(--text-muted)' }}
            >
              Запомнить ({session.missedItems.length})
            </h3>
            <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto pr-1">
              {session.missedItems.map((item) =>
                item.kind === 'orthoepy' ? (
                  <li
                    key={item.key}
                    className="rounded-xl border p-3"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-color)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="font-serif-editorial text-base font-bold"
                        style={{ color: 'var(--success)' }}
                      >
                        {renderStressWord(item.entry.wordDisplay)}
                      </span>
                      <span
                        className="text-xs line-through"
                        style={{ color: 'var(--danger)' }}
                      >
                        {item.entry.wrongDisplay}
                      </span>
                    </div>
                    {item.entry.tip && (
                      <p
                        className="mt-1 text-xs leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {item.entry.tip}
                      </p>
                    )}
                  </li>
                ) : (
                  <li
                    key={item.key}
                    className="rounded-xl border p-3"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-color)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="text-xs font-bold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {item.group.title}
                      </span>
                      <span
                        className="rounded-full px-2 py-0.5 text-xs font-bold"
                        style={{
                          backgroundColor: 'var(--success-soft)',
                          color: 'var(--success)',
                        }}
                      >
                        {item.group.correctWord}
                      </span>
                    </div>
                    <p
                      className="mt-1 text-xs leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {item.group.explanation}
                    </p>
                  </li>
                )
              )}
            </ul>
          </div>
        )}

        {/* Кнопки действий */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-95"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Ещё 15 карточек</span>
          </button>

          {onSwitchMode && (
            <button
              type="button"
              onClick={() => onSwitchMode(otherMode)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-[var(--bg-hover)]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
              }}
            >
              <span>{otherModeLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-[var(--bg-hover)]"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-secondary)',
            }}
          >
            Закрыть
          </button>
        </div>
      </section>
    );
  }

  const chosenOption =
    session.selectedOptionIdx !== null ? currentCard.options[session.selectedOptionIdx] : null;
  const isChosenCorrect = Boolean(chosenOption?.isCorrect);
  const isLastCard = session.currentIndex === totalCards - 1;

  return (
    <section
      className="mx-auto max-w-2xl rounded-2xl border p-4 sm:p-6"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--accent-border)',
        boxShadow: 'var(--shadow-card)',
      }}
      aria-label={modeBadgeLabel}
    >
      {/* Шапка блиц-сессии */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center rounded-full px-3 py-1 text-xs font-bold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {modeBadgeLabel}
          </span>
          {onSwitchMode && (
            <button
              type="button"
              onClick={() => onSwitchMode(otherMode)}
              className="min-h-7 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors hover:bg-[var(--bg-hover)]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-secondary)',
              }}
              title="Переключить режим блица"
            >
              {otherModeLabel}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
            style={{
              backgroundColor: session.streak > 0 ? 'var(--warning-soft)' : 'var(--bg-subtle)',
              borderColor: session.streak > 0 ? 'var(--warning-border)' : 'var(--border-color)',
              color: session.streak > 0 ? 'var(--warning)' : 'var(--text-secondary)',
            }}
          >
            <span>🔥 Серия: {session.streak}</span>
          </span>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors hover:bg-[var(--bg-hover)]"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-color)',
              color: 'var(--text-secondary)',
            }}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Выйти</span>
          </button>
        </div>
      </div>

      {/* Прогресс-бар */}
      <div className="mt-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
            Карточка {session.currentIndex + 1} / {totalCards}
            {currentCard.isRetry && (
              <span
                className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold"
                style={{
                  backgroundColor: 'var(--warning-soft)',
                  color: 'var(--warning)',
                }}
              >
                Повтор
              </span>
            )}
          </span>
          <span className="font-mono-id text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {progressPct}%
          </span>
        </div>
        <div
          className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${progressPct}%`,
              backgroundColor: 'var(--accent)',
            }}
          />
        </div>
      </div>

      {/* Контент карточки */}
      <div className="mt-5">
        {currentCard.kind === 'orthoepy' ? (
          <div>
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-xs font-semibold tracking-wide uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                Выберите верное ударение
              </span>
              <span
                className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-secondary)',
                }}
              >
                {currentCard.entry.category}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {currentCard.options.map((opt, idx) => {
                const isSelected = session.selectedOptionIdx === idx;
                let bg = 'var(--bg-subtle)';
                let border = 'var(--border-color)';
                let textColor = 'var(--text-primary)';

                if (answered) {
                  if (opt.isCorrect) {
                    bg = 'var(--success-soft)';
                    border = 'var(--success-border)';
                    textColor = 'var(--success)';
                  } else if (isSelected) {
                    bg = 'var(--danger-soft)';
                    border = 'var(--danger-border)';
                    textColor = 'var(--danger)';
                  } else {
                    textColor = 'var(--text-muted)';
                  }
                }

                return (
                  <button
                    key={opt.text}
                    type="button"
                    disabled={answered}
                    onClick={() => handleSelectOption(idx)}
                    className="flex min-h-16 items-center justify-center gap-2 rounded-xl border px-4 py-4 font-serif-editorial text-xl font-bold tracking-wide transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] disabled:cursor-default sm:min-h-20 sm:text-2xl"
                    style={{
                      backgroundColor: bg,
                      borderColor: border,
                      color: textColor,
                    }}
                  >
                    <span>{renderStressWord(opt.text)}</span>
                    {answered && opt.isCorrect && (
                      <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                    )}
                    {answered && isSelected && !opt.isCorrect && (
                      <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-xs font-semibold tracking-wide uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                Вставьте подходящий пароним
              </span>
              <span
                className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-color)',
                  color: 'var(--text-secondary)',
                }}
              >
                {currentCard.group.title}
              </span>
            </div>

            <div
              className="mt-3 rounded-xl border p-4 font-serif-editorial text-base leading-relaxed sm:text-lg"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
              }}
            >
              {renderParonymSentence(
                currentCard.group.drillSentence,
                currentCard.group.correctWord,
                answered
              )}
            </div>

            <div
              className={`mt-4 grid gap-2.5 ${
                currentCard.options.length >= 3
                  ? 'grid-cols-1 sm:grid-cols-3'
                  : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {currentCard.options.map((opt, idx) => {
                const isSelected = session.selectedOptionIdx === idx;
                let bg = 'var(--bg-subtle)';
                let border = 'var(--border-color)';
                let textColor = 'var(--text-primary)';

                if (answered) {
                  if (opt.isCorrect) {
                    bg = 'var(--success-soft)';
                    border = 'var(--success-border)';
                    textColor = 'var(--success)';
                  } else if (isSelected) {
                    bg = 'var(--danger-soft)';
                    border = 'var(--danger-border)';
                    textColor = 'var(--danger)';
                  } else {
                    textColor = 'var(--text-muted)';
                  }
                }

                return (
                  <button
                    key={opt.text}
                    type="button"
                    disabled={answered}
                    onClick={() => handleSelectOption(idx)}
                    className="flex min-h-13 items-center justify-center gap-2 rounded-xl border px-3.5 py-3 text-sm font-bold transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] disabled:cursor-default sm:text-base"
                    style={{
                      backgroundColor: bg,
                      borderColor: border,
                      color: textColor,
                    }}
                  >
                    <span>{opt.text}</span>
                    {answered && opt.isCorrect && (
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    {answered && isSelected && !opt.isCorrect && (
                      <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Пояснение и кнопка «Дальше →» после ответа */}
        {answered && (
          <div
            className="mt-4 rounded-xl border p-3.5 sm:p-4"
            style={{
              backgroundColor: isChosenCorrect
                ? 'var(--success-soft)'
                : 'var(--danger-soft)',
              borderColor: isChosenCorrect
                ? 'var(--success-border)'
                : 'var(--danger-border)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div
                className="text-sm font-bold"
                style={{
                  color: isChosenCorrect ? 'var(--success)' : 'var(--danger)',
                }}
              >
                {isChosenCorrect
                  ? 'Верно!'
                  : currentCard.kind === 'orthoepy'
                    ? `Неверно. Правильно: ${currentCard.entry.wordDisplay}`
                    : `Неверно. Правильно: ${currentCard.group.correctWord}`}
              </div>
              {!isChosenCorrect && !currentCard.isRetry && (
                <span
                  className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Повторим чуть позже
                </span>
              )}
            </div>

            {currentCard.kind === 'orthoepy' && currentCard.entry.tip && (
              <p
                className="mt-1.5 text-xs leading-relaxed sm:text-sm"
                style={{ color: 'var(--text-primary)' }}
              >
                {currentCard.entry.tip}
              </p>
            )}

            {currentCard.kind === 'paronyms' && (
              <div className="mt-1.5 space-y-2">
                <p
                  className="text-xs leading-relaxed sm:text-sm"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {currentCard.group.explanation}
                </p>
                <div
                  className="grid gap-1.5 rounded-lg border p-2.5 text-xs"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-color)',
                  }}
                >
                  {currentCard.group.words.map((w) => (
                    <div key={w.word} style={{ color: 'var(--text-secondary)' }}>
                      <strong style={{ color: 'var(--text-primary)' }}>{w.word}</strong> —{' '}
                      {w.meaning}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="hidden text-[11px] sm:inline" style={{ color: 'var(--text-muted)' }}>
                Нажмите Enter или Пробел для продолжения
              </span>
              <button
                type="button"
                onClick={handleNext}
                className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold text-white transition-opacity hover:opacity-95"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <span>{isLastCard ? 'Итоги →' : 'Дальше →'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
