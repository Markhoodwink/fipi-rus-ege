import { X, Sparkles, Database } from 'lucide-react';
import { CHANGELOG } from '../lib/changelog';
import { formatRussianDate } from '../lib/egeScoring';

interface ChangelogModalProps {
  open: boolean;
  onClose: () => void;
  totalTasks: number;
  scrapedAt: string | null;
}

export function ChangelogModal({ open, onClose, totalTasks, scrapedAt }: ChangelogModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="changelog-title"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-xl border p-5 shadow-xl sm:p-6"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b pb-3.5" style={{ borderColor: 'var(--border-color)' }}>
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              <h2 id="changelog-title" className="font-serif-editorial text-lg font-bold">
                История обновлений
              </h2>
            </div>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              Тренажёр ЕГЭ по русскому языку на основе открытого банка ФИПИ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="rounded-lg p-1.5 transition-colors hover:opacity-75"
            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border px-3.5 py-2.5 text-xs"
          style={{
            borderColor: 'var(--border-color)',
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <Database className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <span>
            Загружено заданий: <strong style={{ color: 'var(--text-primary)' }}>{totalTasks.toLocaleString('ru-RU')}</strong>
          </span>
          <span>•</span>
          <span>
            Синхронизация базы: <strong style={{ color: 'var(--text-primary)' }}>{formatRussianDate(scrapedAt)}</strong>
          </span>
        </div>

        <div className="mt-5 space-y-5">
          {CHANGELOG.map((entry) => (
            <div key={entry.version}>
              <div className="flex items-center gap-2">
                <span
                  className="font-mono-id rounded-md px-2 py-0.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  v{entry.version}
                </span>
                <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  {entry.date}
                </span>
              </div>
              <h3 className="mt-1.5 text-sm font-semibold">{entry.title}</h3>
              <ul className="mt-2 space-y-1.5 pl-4 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {entry.items.map((item, idx) => (
                  <li key={idx} className="list-disc">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Понятно
          </button>
        </div>
      </div>
    </div>
  );
}
