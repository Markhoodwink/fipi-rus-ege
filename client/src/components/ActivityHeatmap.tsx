import type { DailyHeatmapDay } from '@shared/adaptiveEngine.js';
import { formatShortRussianDate } from '../lib/egeScoring';

interface ActivityHeatmapProps {
  days: DailyHeatmapDay[];
  currentDayStreak: number;
  bestDayStreak: number;
  dailyGoal: number;
}

const LEVEL_STYLES: Record<0 | 1 | 2 | 3 | 4, { bg: string; border: string }> = {
  0: { bg: 'var(--bg-subtle)', border: 'var(--border-color)' },
  1: { bg: 'color-mix(in srgb, var(--success) 24%, var(--bg-surface))', border: 'var(--success-border)' },
  2: { bg: 'color-mix(in srgb, var(--success) 48%, var(--bg-surface))', border: 'var(--success-border)' },
  3: { bg: 'color-mix(in srgb, var(--success) 75%, var(--bg-surface))', border: 'var(--success)' },
  4: { bg: 'var(--success)', border: 'var(--success)' },
};

export function ActivityHeatmap({
  days,
  currentDayStreak,
  bestDayStreak,
  dailyGoal,
}: ActivityHeatmapProps) {
  const activeDaysCount = days.filter((d) => d.solved > 0).length;
  const total30Solved = days.reduce((sum, d) => sum + d.solved, 0);

  return (
    <section
      className="rounded-xl border p-4 sm:p-5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-color)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-serif-editorial text-base font-bold">
            Календарь занятий за 30 дней
          </h3>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Активных дней: <strong>{activeDaysCount}</strong> • Решено за месяц:{' '}
            <strong>{total30Solved}</strong> • Серия: <strong>{currentDayStreak} дн.</strong>{' '}
            (рекорд: {bestDayStreak})
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <span>Меньше</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className="inline-block h-3 w-3 rounded-[3px] border"
              style={{
                backgroundColor: LEVEL_STYLES[lvl].bg,
                borderColor: LEVEL_STYLES[lvl].border,
              }}
            />
          ))}
          <span>Цель ({dailyGoal}+)</span>
        </div>
      </div>

      <div className="thin-scrollbar mt-3.5 overflow-x-auto pb-1">
        <div className="grid min-w-[300px] grid-cols-10 gap-1.5 sm:min-w-0 sm:grid-cols-15">
          {days.map((day) => {
            const st = LEVEL_STYLES[day.level];
            const label = formatShortRussianDate(day.date);
            return (
              <div
                key={day.date}
                title={`${label}: решено ${day.solved}, верно ${day.correct}`}
                className="group relative flex aspect-square flex-col items-center justify-center rounded-md border text-[10px] font-semibold transition-transform hover:scale-105"
                style={{
                  backgroundColor: st.bg,
                  borderColor: st.border,
                  color: day.level >= 3 ? '#FFFFFF' : 'var(--text-muted)',
                }}
              >
                <span className="font-mono-id leading-none">
                  {day.solved > 0 ? day.solved : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div
        className="mt-2 flex items-center justify-between text-[11px]"
        style={{ color: 'var(--text-muted)' }}
      >
        <span>{days[0] ? formatShortRussianDate(days[0].date) : ''}</span>
        <span>Сегодня</span>
      </div>
    </section>
  );
}
