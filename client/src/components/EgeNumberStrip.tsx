import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { EgeDirectoryItem, PresetGroup } from '../types';

interface EgeNumberStripProps {
  directory: EgeDirectoryItem[];
  presetGroups: PresetGroup[];
  selectedNumbers: number[];
  onToggleNumber: (num: number) => void;
  onSelectNumbers: (nums: number[]) => void;
}

const MOBILE_PRESET_SHORT_LABELS: Record<string, string> = {
  orthography: 'Орфография',
  punctuation: 'Пунктуация',
  norms: 'Нормы',
  text: 'Текст',
  essay: 'Сочинение',
};

function formatSelectedSummary(selectedNumbers: number[]): string {
  if (selectedNumbers.length === 0) return 'Все номера (1–27)';
  if (selectedNumbers.length <= 3) {
    return `Номера ЕГЭ: ${selectedNumbers.map((n) => `№${n}`).join(', ')}`;
  }
  return `Номера ЕГЭ: ${selectedNumbers
    .slice(0, 3)
    .map((n) => `№${n}`)
    .join(', ')} (+${selectedNumbers.length - 3})`;
}

export function EgeNumberStrip({
  directory,
  presetGroups,
  selectedNumbers,
  onToggleNumber,
  onSelectNumbers,
}: EgeNumberStripProps) {
  const [mobileGridOpen, setMobileGridOpen] = useState(false);
  const selectedSet = new Set(selectedNumbers);

  const isPresetActive = (nums: number[]) =>
    nums.length === selectedNumbers.length && nums.every((n) => selectedSet.has(n));

  return (
    <section
      className="rounded-xl border p-3 sm:p-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-color)',
        boxShadow: 'var(--shadow-card)',
      }}
      aria-label="Выбор номеров заданий ЕГЭ"
    >
      {/* Компактная шапка на мобильных (< md) */}
      <div className="flex items-center justify-between gap-2 md:hidden">
        <div className="min-w-0">
          <div className="truncate text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
            {formatSelectedSummary(selectedNumbers)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileGridOpen((v) => !v)}
          aria-expanded={mobileGridOpen}
          className="flex min-h-9 shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors"
          style={{
            borderColor: mobileGridOpen ? 'var(--accent)' : 'var(--border-color)',
            backgroundColor: mobileGridOpen ? 'var(--accent-soft)' : 'var(--bg-subtle)',
            color: mobileGridOpen ? 'var(--accent)' : 'var(--text-primary)',
          }}
        >
          <span>{mobileGridOpen ? 'Свернуть №1–27' : 'Выбрать №1–27'}</span>
          {mobileGridOpen ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Горизонтальная лента быстрых тем на мобильных (< md) */}
      <div className="no-scrollbar mt-2.5 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 md:hidden">
        <button
          type="button"
          onClick={() => onSelectNumbers([])}
          className="min-h-8 shrink-0 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors"
          style={{
            borderColor: selectedNumbers.length === 0 ? 'var(--accent)' : 'var(--border-color)',
            backgroundColor: selectedNumbers.length === 0 ? 'var(--accent-soft)' : 'var(--bg-subtle)',
            color: selectedNumbers.length === 0 ? 'var(--accent)' : 'var(--text-secondary)',
          }}
        >
          Все
        </button>
        {presetGroups.map((group) => {
          const active = isPresetActive(group.numbers);
          const shortLabel = MOBILE_PRESET_SHORT_LABELS[group.id] || group.label;
          return (
            <button
              key={group.id}
              type="button"
              onClick={() => onSelectNumbers(active ? [] : group.numbers)}
              className="min-h-8 shrink-0 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors"
              style={{
                borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                color: active ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {shortLabel}
            </button>
          );
        })}
      </div>

      {/* Десктопная шапка и группы (md+) */}
      <div className="hidden flex-wrap items-center justify-between gap-2 md:flex">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-semibold tracking-wide uppercase" style={{ color: 'var(--text-muted)' }}>
            Номера заданий ЕГЭ (1–27)
          </h2>
          {selectedNumbers.length > 0 && (
            <span
              className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              Выбрано: {selectedNumbers.length}
            </span>
          )}
        </div>

        {/* Быстрые тематические группы */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectNumbers([])}
            className="rounded-md border px-2 py-1 text-xs font-medium transition-colors"
            style={{
              borderColor: selectedNumbers.length === 0 ? 'var(--accent)' : 'var(--border-color)',
              backgroundColor: selectedNumbers.length === 0 ? 'var(--accent-soft)' : 'var(--bg-subtle)',
              color: selectedNumbers.length === 0 ? 'var(--accent)' : 'var(--text-secondary)',
            }}
          >
            Все номера
          </button>
          {presetGroups.map((group) => {
            const active = isPresetActive(group.numbers);
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => onSelectNumbers(active ? [] : group.numbers)}
                className="rounded-md border px-2 py-1 text-xs font-medium transition-colors"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {group.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Сетка номеров 1–27 (на мобильных раскрывается по кнопке «Выбрать №1–27») */}
      <div
        className={`mt-3 grid-cols-5 gap-1.5 sm:grid-cols-9 md:grid md:grid-cols-14 ${
          mobileGridOpen ? 'grid' : 'hidden'
        }`}
      >
        {directory.map((item) => {
          const active = selectedSet.has(item.number);
          return (
            <button
              key={item.number}
              type="button"
              onClick={() => onToggleNumber(item.number)}
              title={`Задание №${item.number} — ${item.shortTitle} (${item.count} шт.)`}
              className="flex min-h-11 flex-col items-center justify-center rounded-lg border px-1 py-1.5 text-center transition-all md:min-h-0"
              style={{
                borderColor: active ? 'var(--accent)' : 'var(--border-color)',
                backgroundColor: active ? 'var(--accent)' : 'var(--bg-page)',
                color: active ? '#FFFFFF' : 'var(--text-primary)',
              }}
            >
              <span className="text-xs font-bold leading-tight">№{item.number}</span>
              <span
                className="mt-0.5 text-[10px] leading-none"
                style={{
                  color: active ? 'rgba(255,255,255,0.85)' : 'var(--text-muted)',
                }}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Подпись активного одиночного задания */}
      {selectedNumbers.length === 1 && (
        <div
          className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t pt-2.5 text-xs"
          style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
        >
          {(() => {
            const info = directory.find((d) => d.number === selectedNumbers[0]);
            if (!info) return null;
            return (
              <>
                <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                  Задание №{info.number}:
                </span>
                <span>{info.fullTitle}</span>
                <span style={{ color: 'var(--text-muted)' }}>
                  • Формат ответа: {info.answerFormat} • Макс. баллов: {info.maxScore}
                </span>
              </>
            );
          })()}
        </div>
      )}
    </section>
  );
}
