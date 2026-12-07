import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import {
  FIPI_ORTHOEPY_WORDS,
  FIPI_PARONYM_GROUPS,
  ORTHOEPY_CATEGORIES,
  type OrthoepyCategory,
} from '../data/fipiDictionaries';

export interface DictionariesModalProps {
  open: boolean;
  initialTab?: 'orthoepy' | 'paronyms';
  onClose: () => void;
  onStartBlitz?: (mode: 'orthoepy' | 'paronyms') => void;
}

type DictionaryTab = 'orthoepy' | 'paronyms';

function normalizeQuery(value: string): string {
  return value.trim().toLowerCase().replace(/ё/g, 'е');
}

function renderStressedWord(wordDisplay: string) {
  const parts: Array<{ text: string; stressed: boolean }> = [];
  let buffer = '';

  for (const ch of wordDisplay) {
    const isStressed = ch !== ch.toLowerCase() && ch === ch.toUpperCase();
    if (isStressed) {
      if (buffer) {
        parts.push({ text: buffer, stressed: false });
        buffer = '';
      }
      parts.push({ text: ch, stressed: true });
    } else {
      buffer += ch;
    }
  }
  if (buffer) {
    parts.push({ text: buffer, stressed: false });
  }

  return parts.map((part, idx) =>
    part.stressed ? (
      <strong key={idx} className="font-bold" style={{ color: 'var(--accent)' }}>
        {part.text}
      </strong>
    ) : (
      <span key={idx}>{part.text}</span>
    )
  );
}

export function DictionariesModal({
  open,
  initialTab,
  onClose,
  onStartBlitz,
}: DictionariesModalProps) {
  const [activeTab, setActiveTab] = useState<DictionaryTab>(initialTab ?? 'orthoepy');
  const [orthoepyQuery, setOrthoepyQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | OrthoepyCategory>('all');
  const [paronymQuery, setParonymQuery] = useState('');

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab ?? 'orthoepy');
    }
  }, [open, initialTab]);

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

  const filteredOrthoepy = useMemo(() => {
    const query = normalizeQuery(orthoepyQuery);
    return FIPI_ORTHOEPY_WORDS.filter((entry) => {
      if (selectedCategory !== 'all' && entry.category !== selectedCategory) {
        return false;
      }
      if (!query) return true;
      return normalizeQuery(entry.normalized).includes(query);
    });
  }, [orthoepyQuery, selectedCategory]);

  const filteredParonyms = useMemo(() => {
    const query = normalizeQuery(paronymQuery);
    if (!query) return FIPI_PARONYM_GROUPS;
    return FIPI_PARONYM_GROUPS.filter((group) => {
      if (normalizeQuery(group.title).includes(query)) return true;
      return group.words.some(
        (item) =>
          normalizeQuery(item.word).includes(query) ||
          normalizeQuery(item.meaning).includes(query)
      );
    });
  }, [paronymQuery]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Словари ФИПИ для заданий №4 и №5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border shadow-xl sm:rounded-xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-color)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="border-b px-5 pt-4 pb-3"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <h2
                  className="font-serif-editorial text-lg font-bold sm:text-xl"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Словари ФИПИ
                </h2>
              </div>
              <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Орфоэпический словник (№4) и словарь паронимов (№5)
              </p>
            </div>

            <div className="flex items-center gap-2">
              {onStartBlitz && (
                <button
                  type="button"
                  onClick={() => onStartBlitz(activeTab)}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent)',
                    borderColor: 'var(--accent)',
                    color: '#FFFFFF',
                  }}
                >
                  ⚡ Тренировать в блице
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть словари"
                className="rounded-lg p-1.5 transition-colors hover:opacity-75"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div
            className="mt-3 flex gap-1.5 rounded-xl p-1"
            role="tablist"
            aria-label="Выбор словаря"
            style={{ backgroundColor: 'var(--bg-subtle)' }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'orthoepy'}
              onClick={() => setActiveTab('orthoepy')}
              className="flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:text-sm"
              style={
                activeTab === 'orthoepy'
                  ? {
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--accent)',
                      boxShadow: '0 1px 2px rgba(0, 0, 0, 0.06)',
                    }
                  : {
                      color: 'var(--text-secondary)',
                    }
              }
            >
              Ударения (№4)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'paronyms'}
              onClick={() => setActiveTab('paronyms')}
              className="flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:text-sm"
              style={
                activeTab === 'paronyms'
                  ? {
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--accent)',
                      boxShadow: '0 1px 2px rgba(0, 0, 0, 0.06)',
                    }
                  : {
                      color: 'var(--text-secondary)',
                    }
              }
            >
              Паронимы (№5)
            </button>
          </div>
        </div>

        {/* Tab content */}
        {activeTab === 'orthoepy' ? (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Search & Category filters */}
            <div
              className="space-y-3 border-b px-5 py-3.5"
              style={{
                backgroundColor: 'var(--bg-page)',
                borderColor: 'var(--border-color)',
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                    style={{ color: 'var(--text-muted)' }}
                  />
                  <input
                    type="text"
                    value={orthoepyQuery}
                    onChange={(e) => setOrthoepyQuery(e.target.value)}
                    placeholder="Найти слово (например, звонит, торты)..."
                    aria-label="Поиск по словнику ударений"
                    className="w-full rounded-lg border py-2 pr-3 pl-9 text-sm focus:outline-none"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
                {orthoepyQuery.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setOrthoepyQuery('')}
                    className="shrink-0 rounded-lg border px-3 py-2 text-xs font-medium transition-opacity hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-color)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Очистить поиск
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className="rounded-full border px-2.5 py-1 text-xs font-medium transition-colors"
                  style={
                    selectedCategory === 'all'
                      ? {
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent-border)',
                          color: 'var(--accent)',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-color)',
                          color: 'var(--text-secondary)',
                        }
                  }
                >
                  Все
                </button>
                {ORTHOEPY_CATEGORIES.map((category) => {
                  const isActive = selectedCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setSelectedCategory(category)}
                      className="rounded-full border px-2.5 py-1 text-xs font-medium transition-colors"
                      style={
                        isActive
                          ? {
                              backgroundColor: 'var(--accent-soft)',
                              borderColor: 'var(--accent-border)',
                              color: 'var(--accent)',
                            }
                          : {
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-color)',
                              color: 'var(--text-secondary)',
                            }
                      }
                    >
                      {category}
                    </button>
                  );
                })}
              </div>

              <div
                className="flex items-center justify-between text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                <span>
                  Показано слов:{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {filteredOrthoepy.length}
                  </strong>
                  {(orthoepyQuery.trim() !== '' || selectedCategory !== 'all') &&
                    ` из ${FIPI_ORTHOEPY_WORDS.length}`}
                </span>
              </div>
            </div>

            {/* Orthoepy list */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {filteredOrthoepy.length > 0 ? (
                <ul className="space-y-2">
                  {filteredOrthoepy.map((entry) => (
                    <li
                      key={`${entry.category}-${entry.wordDisplay}`}
                      className="rounded-xl border px-4 py-3"
                      style={{
                        backgroundColor: 'var(--bg-page)',
                        borderColor: 'var(--border-color)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className="font-serif-editorial text-base tracking-wide sm:text-lg"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {renderStressedWord(entry.wordDisplay)}
                        </span>
                        <span
                          className="rounded-md px-2 py-0.5 text-[11px] font-medium"
                          style={{
                            backgroundColor: 'var(--bg-subtle)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {entry.category}
                        </span>
                      </div>
                      {entry.tip && (
                        <p
                          className="mt-1.5 text-xs leading-relaxed"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {entry.tip}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="py-10 text-center">
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    По вашему запросу слова в словнике не найдены.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setOrthoepyQuery('');
                      setSelectedCategory('all');
                    }}
                    className="mt-3 rounded-lg border px-3 py-1.5 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--bg-page)',
                      borderColor: 'var(--border-color)',
                      color: 'var(--accent)',
                    }}
                  >
                    Сбросить фильтры
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Search bar for paronyms */}
            <div
              className="space-y-2.5 border-b px-5 py-3.5"
              style={{
                backgroundColor: 'var(--bg-page)',
                borderColor: 'var(--border-color)',
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                    style={{ color: 'var(--text-muted)' }}
                  />
                  <input
                    type="text"
                    value={paronymQuery}
                    onChange={(e) => setParonymQuery(e.target.value)}
                    placeholder="Найти пароним или значение (например, адресат, эффектный)..."
                    aria-label="Поиск по словарю паронимов"
                    className="w-full rounded-lg border py-2 pr-3 pl-9 text-sm focus:outline-none"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
                {paronymQuery.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setParonymQuery('')}
                    className="shrink-0 rounded-lg border px-3 py-2 text-xs font-medium transition-opacity hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-color)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Очистить поиск
                  </button>
                )}
              </div>

              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Показано групп:{' '}
                <strong style={{ color: 'var(--text-primary)' }}>
                  {filteredParonyms.length}
                </strong>
                {paronymQuery.trim() !== '' && ` из ${FIPI_PARONYM_GROUPS.length}`}
              </div>
            </div>

            {/* Paronym groups */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {filteredParonyms.length > 0 ? (
                <div className="space-y-3">
                  {filteredParonyms.map((group) => (
                    <article
                      key={group.id}
                      className="rounded-xl border px-4 py-3.5"
                      style={{
                        backgroundColor: 'var(--bg-page)',
                        borderColor: 'var(--border-color)',
                      }}
                    >
                      <h3
                        className="font-serif-editorial text-base font-bold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {group.title}
                      </h3>
                      <dl className="mt-2.5 space-y-2.5">
                        {group.words.map((item) => (
                          <div
                            key={item.word}
                            className="border-l-2 pl-3"
                            style={{ borderColor: 'var(--accent-border)' }}
                          >
                            <dt
                              className="text-sm font-bold"
                              style={{ color: 'var(--accent)' }}
                            >
                              {item.word}
                            </dt>
                            <dd
                              className="mt-0.5 text-sm leading-relaxed"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {item.meaning}
                            </dd>
                            <dd
                              className="mt-0.5 text-xs italic"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {item.example}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="py-10 text-center">
                  <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                    По вашему запросу паронимы не найдены.
                  </p>
                  <button
                    type="button"
                    onClick={() => setParonymQuery('')}
                    className="mt-3 rounded-lg border px-3 py-1.5 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--bg-page)',
                      borderColor: 'var(--border-color)',
                      color: 'var(--accent)',
                    }}
                  >
                    Очистить поиск
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
