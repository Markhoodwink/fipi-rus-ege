import type { EgeDirectoryItem, PresetGroup } from '../types';

interface EgeNumberStripProps {
  directory: EgeDirectoryItem[];
  presetGroups: PresetGroup[];
  selectedNumbers: number[];
  onToggleNumber: (num: number) => void;
  onSelectNumbers: (nums: number[]) => void;
}

export function EgeNumberStrip({
  directory,
  presetGroups,
  selectedNumbers,
  onToggleNumber,
  onSelectNumbers,
}: EgeNumberStripProps) {
  const selectedSet = new Set(selectedNumbers);

  const isPresetActive = (nums: number[]) =>
    nums.length === selectedNumbers.length && nums.every((n) => selectedSet.has(n));

  return (
    <section
      className="rounded-xl border p-3.5 sm:p-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-color)',
        boxShadow: 'var(--shadow-card)',
      }}
      aria-label="Выбор номеров заданий ЕГЭ"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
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

      {/* Сетка номеров 1–27 */}
      <div className="mt-3 grid grid-cols-6 gap-1.5 sm:grid-cols-9 md:grid-cols-14">
        {directory.map((item) => {
          const active = selectedSet.has(item.number);
          return (
            <button
              key={item.number}
              type="button"
              onClick={() => onToggleNumber(item.number)}
              title={`Задание №${item.number} — ${item.shortTitle} (${item.count} шт.)`}
              className="flex flex-col items-center justify-center rounded-lg border px-1 py-1.5 text-center transition-all"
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
