import { Eraser } from 'lucide-react';
import type { InteractiveAnalysis } from '../lib/fipiInteractive';
import { normalizeWordOptionValue, parseSelectedDigits } from '../lib/fipiInteractive';

interface QuickAnswerSelectorProps {
  /** Анализ интерактивного режима для short-заданий */
  analysis: InteractiveAnalysis;
  /** Дополнительные цифры для встроенных choice-заданий (быстрый тап-бар над полем ввода) */
  choiceDigits?: number[];
  answerInput: string;
  onToggleDigit: (digit: number) => void;
  onToggleWord: (wordValue: string) => void;
  onClear: () => void;
}

export function QuickAnswerSelector({
  analysis,
  choiceDigits,
  answerInput,
  onToggleDigit,
  onToggleWord,
  onClear,
}: QuickAnswerSelectorProps) {
  const hasNativeChoiceDigits = Boolean(choiceDigits && choiceDigits.length > 0);
  const showDigitBar =
    analysis.mode === 'digit_rows' ||
    analysis.mode === 'inline_markers' ||
    hasNativeChoiceDigits;
  const showWordBar = analysis.mode === 'word_list' && analysis.words.length > 0;

  if (!showDigitBar && !showWordBar) {
    return null;
  }

  const digits = showDigitBar
    ? analysis.digits.length > 0
      ? analysis.digits
      : choiceDigits || []
    : [];

  const selectedDigits = showDigitBar ? parseSelectedDigits(answerInput, digits) : new Set<number>();
  const normalizedWord = showWordBar ? normalizeWordOptionValue(answerInput) : '';
  const hasAnswer = answerInput.trim().length > 0;

  const hintText =
    analysis.hint ||
    (hasNativeChoiceDigits ? 'Нажимайте на варианты выше или на цифры — ответ соберётся сам' : '');

  return (
    <div
      className="no-scroll-anchor space-y-2 rounded-lg border px-3 py-2.5"
      style={{
        borderColor: 'var(--border-color)',
        backgroundColor: 'var(--bg-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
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

      {showDigitBar && digits.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Быстрый выбор цифр ответа"
        >
          {digits.map((digit) => {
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

      {showWordBar && (
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Быстрый выбор слова ответа"
        >
          {analysis.words.map((opt) => {
            const active = normalizedWord === opt.answerValue;
            return (
              <button
                key={opt.answerValue}
                type="button"
                onClick={() => onToggleWord(opt.answerValue)}
                aria-pressed={active}
                className="min-h-11 rounded-lg border px-3 py-1.5 text-sm font-medium transition-all select-none sm:min-h-9 sm:text-xs"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border-strong)',
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                  color: active ? '#FFFFFF' : 'var(--text-primary)',
                  boxShadow: active ? '0 0 0 2px var(--accent-soft)' : 'none',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
