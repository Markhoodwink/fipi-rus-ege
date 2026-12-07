import { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  X,
} from 'lucide-react';
import { getEgeRule } from '../data/egeRules';

export interface RuleReferenceModalProps {
  open: boolean;
  egeNumber: number | null;
  onClose: () => void;
  onOpenDictionary?: (tab: 'orthoepy' | 'paronyms') => void;
}

export function RuleReferenceModal({
  open,
  egeNumber,
  onClose,
  onOpenDictionary,
}: RuleReferenceModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const guide = getEgeRule(egeNumber);
  const dictionaryTab = guide?.hasDictionary ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={
        guide ? `Правило: Задание №${guide.egeNumber}` : 'Справочник правил ЕГЭ'
      }
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border shadow-xl sm:rounded-xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-3 border-b px-5 py-4"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div className="min-w-0 flex-1">
            {guide ? (
              <>
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent-border)',
                      color: 'var(--accent)',
                    }}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Задание №{guide.egeNumber}
                  </span>
                </div>
                <h2
                  className="font-serif-editorial text-lg font-bold leading-snug sm:text-xl"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {guide.title}
                </h2>
                <p
                  className="mt-1 text-sm leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {guide.shortGoal}
                </p>
              </>
            ) : (
              <h2
                className="font-serif-editorial text-lg font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                Справочник по заданию
              </h2>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть справочник"
            className="shrink-0 rounded-lg p-1.5 transition-colors hover:opacity-75"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        {guide ? (
          <div className="space-y-5 overflow-y-auto px-5 py-5">
            {/* 1-tap dictionary button for tasks 4 & 5 */}
            {dictionaryTab && onOpenDictionary && (
              <button
                type="button"
                onClick={() => onOpenDictionary(dictionaryTab)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent)',
                }}
              >
                <span className="flex items-center gap-2.5 text-sm font-semibold">
                  <BookMarked className="h-4 w-4 shrink-0" />
                  {dictionaryTab === 'orthoepy'
                    ? 'Открыть словник ударений ФИПИ'
                    : 'Открыть словарь паронимов ФИПИ'}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            )}

            {/* Алгоритм решения */}
            <section aria-labelledby="rule-algorithm-heading">
              <h3
                id="rule-algorithm-heading"
                className="mb-2.5 text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                Алгоритм решения
              </h3>
              <ol className="space-y-2.5">
                {guide.algorithm.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 rounded-lg border px-3.5 py-2.5"
                    style={{
                      backgroundColor: 'var(--bg-page)',
                      borderColor: 'var(--border-color)',
                    }}
                  >
                    <span
                      className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: '#FFFFFF',
                      }}
                    >
                      {idx + 1}
                    </span>
                    <span
                      className="text-sm leading-relaxed"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
            </section>

            {/* Главные правила */}
            <section aria-labelledby="rule-key-heading">
              <h3
                id="rule-key-heading"
                className="mb-2.5 text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--text-muted)' }}
              >
                Главные правила
              </h3>
              <ul
                className="divide-y rounded-xl border"
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderColor: 'var(--border-color)',
                }}
              >
                {guide.keyRules.map((rule, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 px-3.5 py-3"
                    style={{ borderColor: 'var(--border-color)' }}
                  >
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0"
                      style={{ color: 'var(--accent)' }}
                    />
                    <span
                      className="text-sm leading-relaxed"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {rule}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Частые ловушки ФИПИ */}
            {guide.traps.length > 0 && (
              <section aria-labelledby="rule-traps-heading">
                <h3
                  id="rule-traps-heading"
                  className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--warning)' }}
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Частые ловушки ФИПИ
                </h3>
                <div
                  className="rounded-xl border px-4 py-3"
                  style={{
                    backgroundColor: 'var(--warning-soft)',
                    borderColor: 'var(--warning-border)',
                  }}
                >
                  <ul className="space-y-2">
                    {guide.traps.map((trap, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-sm leading-relaxed"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        <span
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: 'var(--warning)' }}
                        />
                        <span>{trap}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}

            {/* Примеры */}
            {guide.examples.length > 0 && (
              <section aria-labelledby="rule-examples-heading">
                <h3
                  id="rule-examples-heading"
                  className="mb-2.5 text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Примеры
                </h3>
                <div className="space-y-2.5">
                  {guide.examples.map((example, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border px-4 py-3"
                      style={{
                        backgroundColor: 'var(--bg-page)',
                        borderColor: 'var(--border-color)',
                      }}
                    >
                      <div className="space-y-1.5 text-sm">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span
                            className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase"
                            style={{
                              backgroundColor: 'var(--danger-soft)',
                              color: 'var(--danger)',
                            }}
                          >
                            Было
                          </span>
                          <span style={{ color: 'var(--text-primary)' }}>
                            {example.before}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span
                            className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase"
                            style={{
                              backgroundColor: 'var(--success-soft)',
                              color: 'var(--success)',
                            }}
                          >
                            Верно
                          </span>
                          <span
                            className="font-medium"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {example.after}
                          </span>
                        </div>
                      </div>
                      {example.note && (
                        <p
                          className="mt-2 border-t pt-2 text-xs leading-relaxed"
                          style={{
                            borderColor: 'var(--border-color)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {example.note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          <div className="px-5 py-8 text-center">
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Справочный материал для этого задания пока не найден.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
