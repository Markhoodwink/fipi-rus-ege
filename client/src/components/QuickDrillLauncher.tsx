import { useMemo, useState } from 'react';
import { BookOpen, Loader2 } from 'lucide-react';
import type { EgeMasteryItem, StatusTier } from '@shared/adaptiveEngine.js';
import { EGE_META_BY_NUMBER } from '@shared/egeMeta.js';
import type { Ege22FormatFilter } from '../types';

export interface QuickDrillLauncherProps {
  masteryByNumber?: EgeMasteryItem[];
  loading?: boolean;
  compact?: boolean;
  onStartQuickDrill: (egeNumber: number, count: number, format22?: Ege22FormatFilter) => void;
  onStartBlitz: (mode: 'orthoepy' | 'paronyms') => void;
  onOpenDictionaries?: (tab: 'orthoepy' | 'paronyms') => void;
}

const DRILL_COUNTS = [5, 10, 15, 20] as const;
const EGE_NUMBERS = Array.from({ length: 26 }, (_, idx) => idx + 1);

const MASTERY_DOT_COLOR: Record<StatusTier, string> = {
  mastered: 'var(--success)',
  needs_work: 'var(--warning)',
  critical: 'var(--danger)',
  untested: 'var(--border-strong)',
};

const MASTERY_STATUS_HINT: Record<StatusTier, string> = {
  mastered: 'Уверенно',
  needs_work: 'Закрепить',
  critical: 'Критично',
  untested: 'Не проверено',
};

export function QuickDrillLauncher({
  masteryByNumber,
  loading = false,
  compact = false,
  onStartQuickDrill,
  onStartBlitz,
  onOpenDictionaries,
}: QuickDrillLauncherProps) {
  const [selectedCount, setSelectedCount] = useState<number>(10);
  const [ege22NewOnly, setEge22NewOnly] = useState<boolean>(true);

  const masteryMap = useMemo(() => {
    const map = new Map<number, EgeMasteryItem>();
    if (masteryByNumber) {
      for (const item of masteryByNumber) {
        map.set(item.egeNumber, item);
      }
    }
    return map;
  }, [masteryByNumber]);

  const hasMastery = Boolean(masteryByNumber && masteryByNumber.length > 0);

  return (
    <section
      className={`rounded-xl border ${compact ? 'p-3 sm:p-3.5' : 'p-4 sm:p-5'}`}
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-color)',
        boxShadow: 'var(--shadow-card)',
      }}
      aria-label="Быстрая тренировка по номеру"
    >
      {/* Верхняя строка: заголовок и выбор длины серии */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2
              className={`font-serif-editorial font-bold tracking-tight ${
                compact ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
              }`}
              style={{ color: 'var(--text-primary)' }}
            >
              Быстрая тренировка по номеру
            </h2>
            {loading && (
              <Loader2
                className="h-4 w-4 shrink-0 animate-spin"
                style={{ color: 'var(--accent)' }}
                aria-label="Загрузка серии"
              />
            )}
          </div>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Выберите любой номер №1–№26 для мгновенной серии
          </p>
        </div>

        {/* Переключатель количества заданий */}
        <div
          className="flex shrink-0 items-center gap-1 self-start rounded-lg border p-0.5 sm:self-auto"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-color)',
          }}
          role="group"
          aria-label="Количество заданий в быстрой тренировке"
        >
          <span
            className="hidden px-2 text-[11px] font-medium sm:inline"
            style={{ color: 'var(--text-muted)' }}
          >
            Заданий:
          </span>
          {DRILL_COUNTS.map((count) => {
            const active = selectedCount === count;
            return (
              <button
                key={count}
                type="button"
                onClick={() => setSelectedCount(count)}
                aria-pressed={active}
                className="min-h-8 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                  boxShadow: active ? '0 1px 2px rgba(0, 0, 0, 0.06)' : 'none',
                }}
              >
                {count}
              </button>
            );
          })}
        </div>
      </div>

      {/* Сетка номеров №1–№26 */}
      <div
        className={`grid grid-cols-5 gap-1.5 sm:grid-cols-9 lg:grid-cols-13 ${
          compact ? 'mt-2.5' : 'mt-3.5'
        }`}
      >
        {EGE_NUMBERS.map((num) => {
          const masteryItem = masteryMap.get(num);
          const shortTitle =
            masteryItem?.shortTitle || EGE_META_BY_NUMBER[num]?.shortTitle || `Задание №${num}`;
          const dotColor = masteryItem ? MASTERY_DOT_COLOR[masteryItem.statusTier] : null;
          const statusHint = masteryItem ? MASTERY_STATUS_HINT[masteryItem.statusTier] : null;

          return (
            <button
              key={num}
              type="button"
              disabled={loading}
              onClick={() =>
                onStartQuickDrill(
                  num,
                  selectedCount,
                  num === 22 ? (ege22NewOnly ? 'new_2027' : 'all') : undefined
                )
              }
              title={
                num === 22
                  ? `${shortTitle} • ${
                      ege22NewOnly ? 'Актуальный формат ЕГЭ (без текста)' : 'Все форматы ФИПИ'
                    }`
                  : shortTitle
              }
              aria-label={`№${num} — ${shortTitle}${statusHint ? ` (${statusHint})` : ''}, ${selectedCount} заданий`}
              className="group relative flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-1.5 py-1 text-xs font-semibold transition-colors hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] disabled:cursor-wait disabled:opacity-60"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-primary)',
              }}
            >
              <span className="font-mono-id tracking-tight group-hover:text-[var(--accent)]">
                №{num}
              </span>
              {hasMastery && dotColor && (
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: dotColor }}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Нижняя панель: блиц-режимы и словники ФИПИ */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-t ${
          compact ? 'mt-2.5 pt-2.5' : 'mt-3.5 pt-3'
        }`}
        style={{ borderColor: 'var(--border-color)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => onStartBlitz('orthoepy')}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--accent-soft)] disabled:opacity-60"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--accent-border)',
              color: 'var(--accent)',
            }}
          >
            <span>⚡ Блиц: Ударения (№4)</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => onStartBlitz('paronyms')}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--accent-soft)] disabled:opacity-60"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--accent-border)',
              color: 'var(--accent)',
            }}
          >
            <span>⚡ Блиц: Паронимы (№5)</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEge22NewOnly((v) => !v)}
            aria-pressed={ege22NewOnly}
            title="Для быстрой тренировки по №22 по умолчанию подбираются задания актуального формата ЕГЭ (А–Д, без текста)"
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors"
            style={{
              backgroundColor: ege22NewOnly ? 'var(--success-soft)' : 'var(--bg-subtle)',
              borderColor: ege22NewOnly ? 'var(--success-border)' : 'var(--border-color)',
              color: ege22NewOnly ? 'var(--success)' : 'var(--text-secondary)',
            }}
          >
            <span>
              №22: {ege22NewOnly ? 'Актуальный формат ЕГЭ (без текста)' : 'Все форматы'}
            </span>
          </button>

          {onOpenDictionaries && (
            <button
              type="button"
              onClick={() => onOpenDictionaries('orthoepy')}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:bg-[var(--bg-hover)]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-color)',
                color: 'var(--text-secondary)',
              }}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Словники ФИПИ</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
