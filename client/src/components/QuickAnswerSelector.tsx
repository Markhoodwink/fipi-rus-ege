import { Eraser } from 'lucide-react';
import type { InteractiveAnalysis } from '../lib/fipiInteractive';
import {
  parseSelectedDigits,
  shouldRenderFallbackDigitBar,
} from '../lib/fipiInteractive';

interface QuickAnswerSelectorProps {
  /** Анализ интерактивного режима для short-заданий */
  analysis: InteractiveAnalysis;
  /** Цифры вариантов из встроенных choice-заданий */
  choiceDigits?: number[];
  /** Резервные цифры для редких заданий без кликабельных целей в условии */
  fallbackDigits?: number[];
  /** Отображаются ли выше нативные кликабельные карточки вариантов */
  hasNativeOptions?: boolean;
  answerInput: string;
  onToggleDigit: (digit: number) => void;
  onToggleWord?: (wordValue: string) => void;
  onClear: () => void;
}

export function QuickAnswerSelector({
  analysis,
  choiceDigits,
  fallbackDigits,
  hasNativeOptions,
  answerInput,
  onToggleDigit,
  onClear,
}: QuickAnswerSelectorProps) {
  const resolvedFallbackDigits = fallbackDigits ?? choiceDigits ?? [];
  const resolvedHasNativeOptions =
    hasNativeOptions ?? Boolean(choiceDigits && choiceDigits.length > 0);
  const showFallbackDigits = shouldRenderFallbackDigitBar(
    analysis,
    resolvedHasNativeOptions,
    resolvedFallbackDigits
  );
  const hasInteractiveTargets =
    analysis.mode !== 'none' || resolvedHasNativeOptions || showFallbackDigits;

  if (!hasInteractiveTargets) {
    return null;
  }

  const selectedDigits = showFallbackDigits
    ? parseSelectedDigits(answerInput, resolvedFallbackDigits)
    : new Set<number>();
  const hasAnswer = answerInput.trim().length > 0;

  const hintText =
    analysis.mode !== 'none'
      ? analysis.hint
      : resolvedHasNativeOptions
        ? 'Нажимайте на варианты выше — цифры соберутся сами'
        : 'Нажимайте на цифры — ответ соберётся сам';

  return (
    <div
      className="no-scroll-anchor space-y-2 rounded-lg border px-3 py-2"
      style={{
        borderColor: 'var(--border-color)',
        backgroundColor: 'var(--bg-subtle)',
      }}
    >
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
        {hintText && (
          <p className="text-[11px] leading-snug font-medium" style={{ color: 'var(--text-secondary)' }}>
            {hintText}
          </p>
        )}
        {hasAnswer && (
          <button
            type="button"
            onClick={onClear}
            className="ml-auto inline-flex min-h-7 shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-opacity select-none hover:opacity-80"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
            }}
          >
            <Eraser className="h-3 w-3" />
            <span>Очистить</span>
          </button>
        )}
      </div>

      {showFallbackDigits && resolvedFallbackDigits.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Быстрый выбор цифр ответа"
        >
          {resolvedFallbackDigits.map((digit) => {
            const active = selectedDigits.has(digit);
            return (
              <button
                key={digit}
                type="button"
                onClick={() => onToggleDigit(digit)}
                aria-pressed={active}
                className="font-mono-id flex h-11 min-w-11 items-center justify-center rounded-lg border px-2.5 text-sm font-bold transition-all select-none sm:h-9 sm:min-w-9"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border-strong)',
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                  color: active ? '#FFFFFF' : 'var(--text-primary)',
                  boxShadow: active ? '0 0 0 2px var(--accent-soft)' : 'none',
                }}
              >
                {digit}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
