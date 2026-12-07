import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Star,
  Copy,
  Check,
  ExternalLink,
  BookOpenText,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Eye,
  StickyNote,
  Loader2,
  HelpCircle,
  BookOpen,
} from 'lucide-react';
import { FIPI_BANK_URL, ESSAY_CHECKLIST } from '@shared/egeMeta.js';
import { isCorrectStatus, isWrongStatus } from '@shared/progressMerge.js';
import type {
  AttemptSource,
  CheckAnswerResponse,
  FipiTask,
  RevealCacheResponse,
  TaskProgress,
} from '../types';
import { checkAnswer, revealCachedAnswer, resolveAssetUrl } from '../lib/api';
import {
  detectInteractiveMode,
  enhanceTaskHtml,
  normalizeWordOptionValue,
  parseSelectedDigits,
  toggleDigitInAnswer,
  toggleWordInAnswer,
} from '../lib/fipiInteractive';
import { QuickAnswerSelector } from './QuickAnswerSelector';
import { RuleReferenceModal } from './RuleReferenceModal';

interface TaskCardProps {
  task: FipiTask;
  progress?: TaskProgress;
  isFavorite: boolean;
  note: string;
  onToggleFavorite: (fipiId: string) => void;
  onSaveNote: (fipiId: string, text: string) => void;
  onRecordAttempt: (
    fipiId: string,
    egeNumber: number | null,
    answer: string,
    correct: boolean | null,
    meta?: { source?: AttemptSource; kesCodes?: string[]; themes?: string[] }
  ) => void;
  onSelfCheck: (
    fipiId: string,
    egeNumber: number | null,
    passed: boolean,
    meta?: { source?: AttemptSource }
  ) => void;
  attemptSource?: AttemptSource;
  /** Режим экзаменационного варианта: ввод сохраняется без мгновенной проверки */
  examMode?: boolean;
  examValue?: string;
  onExamValueChange?: (value: string) => void;
  examResult?: CheckAnswerResponse | null;
  defaultTextOpen?: boolean;
  indexLabel?: string;
  onOpenDictionary?: (tab: 'orthoepy' | 'paronyms') => void;
}

function preparePlainFipiHtml(html: string): string {
  if (!html) return '';
  return enhanceTaskHtml(html, undefined, '', resolveAssetUrl);
}

export function TaskCard({
  task,
  progress,
  isFavorite,
  note,
  onToggleFavorite,
  onSaveNote,
  onRecordAttempt,
  onSelfCheck,
  attemptSource = 'bank',
  examMode = false,
  examValue,
  onExamValueChange,
  examResult,
  defaultTextOpen = false,
  indexLabel,
  onOpenDictionary,
}: TaskCardProps) {
  const [answerInput, setAnswerInput] = useState(examValue ?? '');
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<CheckAnswerResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [sourceOpen, setSourceOpen] = useState(defaultTextOpen);
  const [noteOpen, setNoteOpen] = useState(Boolean(note));
  const [noteDraft, setNoteDraft] = useState(note);
  const [criteriaOpen, setCriteriaOpen] = useState(false);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [revealData, setRevealData] = useState<RevealCacheResponse | null>(null);
  const [revealOpen, setRevealOpen] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [explanationOpen, setExplanationOpen] = useState(false);
  const [explanationText, setExplanationText] = useState<string | null>(null);
  const [loadingExplanation, setLoadingExplanation] = useState(false);

  const initialExamValueRef = useRef(examValue);
  const initialNoteRef = useRef(note);
  const taskContentRef = useRef<HTMLDivElement | null>(null);
  initialExamValueRef.current = examValue;
  initialNoteRef.current = note;

  // Синхронизация состояния при переключении карточки (например, в режиме фокуса)
  useEffect(() => {
    setAnswerInput(initialExamValueRef.current ?? '');
    setCheckResult(null);
    setRevealData(null);
    setRevealOpen(false);
    setExplanationOpen(false);
    setExplanationText(null);
    setRuleOpen(false);
    setSourceOpen(defaultTextOpen);
    setNoteDraft(initialNoteRef.current);
    setNoteOpen(Boolean(initialNoteRef.current));
  }, [task.fipiId, defaultTextOpen]);

  useEffect(() => {
    if (examMode && examValue !== undefined) {
      setAnswerInput(examValue);
    }
  }, [examMode, examValue]);

  const effectiveResult = examMode ? examResult ?? null : checkResult ?? examResult ?? null;

  const interactiveAnalysis = useMemo(() => detectInteractiveMode(task), [task]);

  const processedHtml = useMemo(
    () => enhanceTaskHtml(task.html, interactiveAnalysis, '', resolveAssetUrl),
    [task.html, interactiveAnalysis]
  );
  const processedSourceHtml = useMemo(
    () => (task.sourceTextHtml ? preparePlainFipiHtml(task.sourceTextHtml) : ''),
    [task.sourceTextHtml]
  );

  // Синхронизация подсветки интерактивных строк/маркеров в DOM без пересборки HTML и без скачков прокрутки
  useEffect(() => {
    const container = taskContentRef.current;
    if (!container) return;

    if (
      interactiveAnalysis.mode === 'inline_markers' ||
      interactiveAnalysis.mode === 'digit_rows'
    ) {
      const selected = parseSelectedDigits(answerInput, interactiveAnalysis.digits);
      const nodes = container.querySelectorAll<HTMLElement>('[data-fipi-digit]');
      nodes.forEach((el) => {
        const d = Number(el.dataset.fipiDigit);
        const active = selected.has(d);
        el.classList.toggle('is-selected', active);
        el.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    } else if (interactiveAnalysis.mode === 'word_list') {
      const selectedWord = normalizeWordOptionValue(answerInput);
      const nodes = container.querySelectorAll<HTMLElement>('[data-fipi-word]');
      nodes.forEach((el) => {
        const word = el.dataset.fipiWord || '';
        const active = Boolean(selectedWord) && selectedWord === word;
        el.classList.toggle('is-selected', active);
        el.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }
  }, [answerInput, interactiveAnalysis, processedHtml]);

  const choiceDigits = useMemo(() => {
    if (task.answerType !== 'choice' || !task.options || task.options.length === 0) return [];
    return task.options.map((opt) => opt.number);
  }, [task.answerType, task.options]);

  // Текущие выбранные пункты для заданий с выбором вариантов
  const selectedChoiceSet = useMemo(() => {
    if (task.answerType !== 'choice') return new Set<number>();
    return parseSelectedDigits(answerInput, choiceDigits);
  }, [answerInput, task.answerType, choiceDigits]);

  const updateAnswer = (next: string) => {
    setAnswerInput(next);
    if (examMode && onExamValueChange) {
      onExamValueChange(next);
    }
  };

  const toggleChoiceOption = (num: number) => {
    const allowed =
      interactiveAnalysis.digits.length > 0 ? interactiveAnalysis.digits : choiceDigits;
    updateAnswer(toggleDigitInAnswer(answerInput, num, allowed));
  };

  const toggleWordOption = (wordValue: string) => {
    updateAnswer(toggleWordInAnswer(answerInput, wordValue));
  };

  const handleTaskContentClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (interactiveAnalysis.mode === 'none') return;
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(
      '[data-fipi-digit], [data-fipi-word]'
    );
    if (!target || !taskContentRef.current?.contains(target)) return;

    if (target.dataset.fipiDigit) {
      const digit = Number(target.dataset.fipiDigit);
      if (Number.isInteger(digit) && digit >= 1 && digit <= 9) {
        updateAnswer(toggleDigitInAnswer(answerInput, digit, interactiveAnalysis.digits));
      }
      return;
    }

    if (target.dataset.fipiWord) {
      updateAnswer(toggleWordInAnswer(answerInput, target.dataset.fipiWord));
    }
  };

  const handleTaskContentKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (interactiveAnalysis.mode === 'none') return;
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target as HTMLElement | null;
    if (!el || el.tagName === 'BUTTON') return;
    const target = el.closest<HTMLElement>('[data-fipi-digit], [data-fipi-word]');
    if (!target || !taskContentRef.current?.contains(target)) return;

    e.preventDefault();
    if (target.dataset.fipiDigit) {
      const digit = Number(target.dataset.fipiDigit);
      if (Number.isInteger(digit) && digit >= 1 && digit <= 9) {
        updateAnswer(toggleDigitInAnswer(answerInput, digit, interactiveAnalysis.digits));
      }
    } else if (target.dataset.fipiWord) {
      updateAnswer(toggleWordInAnswer(answerInput, target.dataset.fipiWord));
    }
  };

  // Значения слотов для заданий на соответствие (А, Б, В, Г, Д)
  const matchingValues = useMemo(() => {
    const slots = task.matchingSlots || [];
    const digits = answerInput.replace(/\D/g, '');
    return slots.map((_, idx) => digits[idx] || '');
  }, [answerInput, task.matchingSlots]);

  const updateMatchingSlot = (slotIdx: number, val: string) => {
    const slots = task.matchingSlots || [];
    const arr = slots.map((_, i) => matchingValues[i] || ' ');
    arr[slotIdx] = val || ' ';
    updateAnswer(arr.join('').trimEnd());
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(task.fipiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Игнорируем отказ буфера обмена
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (examMode || checking) return;
    const trimmed = answerInput.trim();
    if (!trimmed) return;
    setChecking(true);
    setExplanationOpen(false);
    setExplanationText(null);
    try {
      const res = await checkAnswer(task.fipiId, trimmed);
      setCheckResult(res);
      if (res.explanation) {
        setExplanationText(res.explanation);
      }
      onRecordAttempt(task.fipiId, task.egeNumber, trimmed, res.correct, {
        source: attemptSource,
        kesCodes: task.kesCodes,
        themes: task.themes,
      });
    } catch (err) {
      setCheckResult({
        correct: null,
        source: 'unavailable',
        message:
          err instanceof Error
            ? err.message
            : 'Не удалось выполнить проверку. Попробуйте чуть позже.',
      });
    } finally {
      setChecking(false);
    }
  };

  const handleRevealCache = async () => {
    if (revealing) return;
    if (revealData) {
      setRevealOpen((v) => !v);
      return;
    }
    setRevealing(true);
    try {
      const res = await revealCachedAnswer(task.fipiId);
      setRevealData(res);
      setRevealOpen(true);
      if (res.explanation) {
        setExplanationText(res.explanation);
      }
    } catch {
      setRevealData({
        available: false,
        answer: null,
        message: 'Не удалось запросить базу проверенных ответов.',
      });
      setRevealOpen(true);
    } finally {
      setRevealing(false);
    }
  };

  const handleToggleSuccessExplanation = async () => {
    if (explanationOpen) {
      setExplanationOpen(false);
      return;
    }
    const known = effectiveResult?.explanation || explanationText || revealData?.explanation;
    if (known) {
      setExplanationText(known);
      setExplanationOpen(true);
      return;
    }
    if (loadingExplanation) return;
    setLoadingExplanation(true);
    try {
      const res = await revealCachedAnswer(task.fipiId);
      setRevealData((prev) => prev || res);
      setExplanationText(res.explanation || 'Подробный разбор для этого задания пока не добавлен.');
      setExplanationOpen(true);
    } catch {
      setExplanationText('Не удалось загрузить разбор задания.');
      setExplanationOpen(true);
    } finally {
      setLoadingExplanation(false);
    }
  };

  const handleResetInput = () => {
    updateAnswer('');
    setCheckResult(null);
  };

  const status = progress?.status || 'unsolved';
  const primaryTheme = task.themes[0] || '';
  const shortTheme =
    primaryTheme.length > 52 ? `${primaryTheme.slice(0, 49)}…` : primaryTheme;

  return (
    <article
      className="rounded-xl border transition-shadow"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-color)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {/* Шапка карточки */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-5"
        style={{ borderColor: 'var(--border-color)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          {indexLabel && (
            <span
              className="font-mono-id text-xs font-semibold"
              style={{ color: 'var(--text-muted)' }}
            >
              {indexLabel}
            </span>
          )}
          <span
            className="rounded-md px-2.5 py-1 text-xs font-bold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            {task.egeNumber ? `Задание №${task.egeNumber}` : 'Задание ФИПИ'}
          </span>
          {task.egeTitle && (
            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              {task.egeTitle}
            </span>
          )}
          {shortTheme && (
            <span
              title={task.themes.join('\n')}
              className="hidden rounded-full border px-2.5 py-0.5 text-[11px] sm:inline-block"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              КЭС: {shortTheme}
            </span>
          )}
          {task.egeNumber === 22 && task.taskFormat === 'new_2027' && (
            <span
              title="Актуальный формат ЕГЭ 2025–2027: соответствие А–Д (предложения) и 1–9 (средства выразительности) без исходного текста"
              className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
              style={{
                borderColor: 'var(--success-border)',
                backgroundColor: 'var(--success-soft)',
                color: 'var(--success)',
              }}
            >
              Формат ЕГЭ (без текста)
            </span>
          )}
          {task.egeNumber === 22 && task.taskFormat === 'legacy_text' && (
            <span
              title="Старый формат ФИПИ: фрагмент рецензии (А–Г) и «Список терминов» по исходному тексту"
              className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              Старый формат (с текстом)
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Статус решения */}
          {!examMode && isCorrectStatus(status) && (
            <span
              className="flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold"
              style={{
                borderColor: 'var(--success-border)',
                backgroundColor: 'var(--success-soft)',
                color: 'var(--success)',
              }}
            >
              <CheckCircle2 className="h-3 w-3" />
              <span>Решено</span>
            </span>
          )}
          {!examMode && isWrongStatus(status) && (
            <span
              className="flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold"
              style={{
                borderColor: 'var(--danger-border)',
                backgroundColor: 'var(--danger-soft)',
                color: 'var(--danger)',
              }}
            >
              <XCircle className="h-3 w-3" />
              <span>Ошибка</span>
            </span>
          )}

          {/* Кнопка «Правило» */}
          {task.egeNumber && (
            <button
              type="button"
              onClick={() => setRuleOpen(true)}
              title={`Правило и алгоритм для задания №${task.egeNumber}`}
              className="flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors hover:opacity-85"
              style={{
                borderColor: 'var(--accent-border)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <BookOpen className="h-3 w-3 shrink-0" />
              <span>Правило</span>
            </button>
          )}

          {/* Номер ФИПИ + копирование */}
          <button
            type="button"
            onClick={handleCopyId}
            title="Нажмите, чтобы скопировать номер ФИПИ"
            className="font-mono-id flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors hover:opacity-80"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            {copied ? (
              <>
                <Check className="h-3 w-3" style={{ color: 'var(--success)' }} />
                <span>Скопировано</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>{task.fipiId}</span>
              </>
            )}
          </button>

          {/* Ссылка на банк ФИПИ */}
          <a
            href={FIPI_BANK_URL}
            target="_blank"
            rel="noreferrer"
            title="Открыть открытый банк ФИПИ"
            className="flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors hover:opacity-80"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <ExternalLink className="h-3 w-3" />
            <span className="hidden md:inline">ФИПИ</span>
          </a>

          {/* Избранное */}
          <button
            type="button"
            onClick={() => onToggleFavorite(task.fipiId)}
            title={isFavorite ? 'Убрать из избранного' : 'Добавить в избранное'}
            aria-label={isFavorite ? 'Убрать из избранного' : 'В избранное'}
            className="rounded-md border p-1.5 transition-colors"
            style={{
              borderColor: isFavorite ? 'var(--warning-border)' : 'var(--border-color)',
              backgroundColor: isFavorite ? 'var(--warning-soft)' : 'var(--bg-subtle)',
              color: isFavorite ? 'var(--warning)' : 'var(--text-muted)',
            }}
          >
            <Star className="h-3.5 w-3.5" fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      {/* Тело задания */}
      <div className="space-y-4 overflow-x-hidden px-3.5 py-4 break-words sm:px-5 sm:py-5">
        {/* Исходный текст к заданию (для №1–3, 22–27) */}
        {processedSourceHtml && (
          <div
            className="overflow-hidden rounded-lg border"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => setSourceOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold transition-colors"
              style={{ color: 'var(--text-primary)' }}
            >
              <span className="flex items-center gap-2">
                <BookOpenText className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>Исходный текст к заданию</span>
              </span>
              <span className="flex items-center gap-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                <span>{sourceOpen ? 'Свернуть текст' : 'Развернуть текст'}</span>
                {sourceOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </span>
            </button>
            {sourceOpen && (
              <div
                className="border-t border-l-4 px-4 py-3.5 sm:px-5"
                style={{
                  borderTopColor: 'var(--border-color)',
                  borderLeftColor: 'var(--accent)',
                  backgroundColor: 'var(--bg-page)',
                }}
              >
                <div
                  className="fipi-content"
                  dangerouslySetInnerHTML={{ __html: processedSourceHtml }}
                />
              </div>
            )}
          </div>
        )}

        {/* Условие задания */}
        <div
          ref={taskContentRef}
          onClick={handleTaskContentClick}
          onKeyDown={handleTaskContentKeyDown}
          className="fipi-content"
          dangerouslySetInnerHTML={{ __html: processedHtml }}
        />

        {/* Интерактивные варианты выбора (choice) */}
        {task.answerType === 'choice' && task.options && task.options.length > 0 && (
          <div className="space-y-2" role="group" aria-label="Варианты ответа">
            {task.options.map((opt) => {
              const checked = selectedChoiceSet.has(opt.number);
              return (
                <button
                  key={opt.number}
                  type="button"
                  onClick={() => toggleChoiceOption(opt.number)}
                  className="flex w-full items-start gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-all"
                  style={{
                    borderColor: checked ? 'var(--accent)' : 'var(--border-color)',
                    backgroundColor: checked ? 'var(--accent-soft)' : 'var(--bg-page)',
                  }}
                >
                  <span
                    className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-bold transition-colors select-none"
                    style={{
                      borderColor: checked ? 'var(--accent)' : 'var(--border-strong)',
                      backgroundColor: checked ? 'var(--accent)' : 'var(--bg-surface)',
                      color: checked ? '#FFFFFF' : 'var(--text-secondary)',
                    }}
                  >
                    {opt.number}
                  </span>
                  <div
                    className="fipi-option-html min-w-0 flex-1 break-words"
                    dangerouslySetInnerHTML={{ __html: preparePlainFipiHtml(opt.html) }}
                  />
                </button>
              );
            })}
          </div>
        )}

        {/* Интерактивные селекторы соответствия (matching: А, Б, В, Г, Д) */}
        {task.answerType === 'matching' &&
          task.matchingSlots &&
          task.matchingSlots.length > 0 && (
            <div
              className="rounded-lg border p-3.5"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
              }}
            >
              <p className="mb-2.5 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Подберите номер для каждой буквы:
              </p>
              <div className="flex flex-wrap gap-2.5">
                {task.matchingSlots.map((slot, idx) => (
                  <label
                    key={slot.label}
                    className="flex flex-col items-center gap-1 rounded-lg border px-2.5 py-2"
                    style={{
                      borderColor: 'var(--border-color)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  >
                    <span className="text-xs font-bold" style={{ color: 'var(--accent)' }}>
                      {slot.label}
                    </span>
                    <select
                      value={matchingValues[idx] || ''}
                      onChange={(e) => updateMatchingSlot(idx, e.target.value)}
                      className="font-mono-id min-h-10 rounded border px-2.5 py-1.5 text-base font-semibold focus:outline-none sm:min-h-0 sm:px-2 sm:py-1 sm:text-sm"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--bg-page)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <option value="">—</option>
                      {slot.choices.map((ch) => (
                        <option key={ch} value={ch}>
                          {ch}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </div>
          )}

        {/* Панель ответа / самопроверки */}
        {task.answerType === 'extended' || !task.canAutoCheck ? (
          <div
            className="space-y-3 rounded-lg border p-3.5 sm:p-4"
            style={{
              borderColor: 'var(--border-color)',
              backgroundColor: 'var(--bg-subtle)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <span className="text-xs font-semibold">
                  Самопроверка развёрнутого задания (макс. 22 первичных балла)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCriteriaOpen((v) => !v)}
                className="text-xs font-medium underline underline-offset-2"
                style={{ color: 'var(--accent)' }}
              >
                {criteriaOpen ? 'Скрыть критерии К1–К10' : 'Показать критерии К1–К10'}
              </button>
            </div>

            {criteriaOpen && (
              <div
                className="rounded-lg border p-3 text-xs"
                style={{
                  borderColor: 'var(--border-color)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <p className="mb-2 font-semibold">Памятка по критериям сочинения ЕГЭ (2025/2026):</p>
                <ul className="space-y-1.5">
                  {ESSAY_CHECKLIST.map((item) => (
                    <li
                      key={item.code}
                      className="flex items-start justify-between gap-2 border-b pb-1 last:border-b-0 last:pb-0"
                      style={{ borderColor: 'var(--border-color)' }}
                    >
                      <span>
                        <strong style={{ color: 'var(--accent)' }}>{item.code}:</strong> {item.title}
                      </span>
                      <span
                        className="shrink-0 font-mono-id font-semibold"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        до {item.max} б.
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {!examMode && (
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={() =>
                    onSelfCheck(task.fipiId, task.egeNumber, true, { source: attemptSource })
                  }
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3.5 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 sm:min-h-0 sm:py-2"
                  style={{ backgroundColor: 'var(--success)' }}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Засчитать как выполненное</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSelfCheck(task.fipiId, task.egeNumber, false, { source: attemptSource })
                  }
                  className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-opacity hover:opacity-85 sm:min-h-0 sm:py-2"
                  style={{
                    borderColor: 'var(--danger-border)',
                    backgroundColor: 'var(--danger-soft)',
                    color: 'var(--danger)',
                  }}
                >
                  <XCircle className="h-4 w-4 shrink-0" />
                  <span>Нужно повторить</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <QuickAnswerSelector
              analysis={interactiveAnalysis}
              choiceDigits={choiceDigits}
              hasNativeOptions={
                task.answerType === 'choice' && Boolean(task.options && task.options.length > 0)
              }
              answerInput={answerInput}
              onToggleDigit={toggleChoiceOption}
              onToggleWord={toggleWordOption}
              onClear={() => updateAnswer('')}
            />

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-2">
              <div className="min-w-0 flex-1">
                <input
                  type="text"
                  value={answerInput}
                  onChange={(e) => updateAnswer(e.target.value)}
                  placeholder={
                    task.answerType === 'choice' ||
                    interactiveAnalysis.mode === 'digit_rows' ||
                    interactiveAnalysis.mode === 'inline_markers'
                      ? 'Выберите пункты или введите цифры (например, 24)'
                      : interactiveAnalysis.mode === 'word_list'
                        ? 'Нажмите на слово выше или введите ответ…'
                        : task.answerType === 'matching'
                          ? 'Выберите цифры или введите ряд (например, 35416)'
                          : 'Введите ваш ответ…'
                  }
                  aria-label="Поле ввода ответа"
                  className="min-h-11 w-full rounded-lg border px-3.5 py-2.5 text-base font-medium focus:outline-none sm:text-sm"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              {!examMode && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={!answerInput.trim()}
                    aria-disabled={checking || !answerInput.trim()}
                    aria-busy={checking}
                    className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-50 sm:flex-initial ${
                      checking ? 'cursor-wait opacity-75' : ''
                    }`}
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    {checking ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Проверяем…</span>
                      </>
                    ) : (
                      <span>Проверить ответ</span>
                    )}
                  </button>

                  {effectiveResult && (
                    <button
                      type="button"
                      onClick={handleResetInput}
                      title="Очистить и попробовать ещё раз"
                      className="flex min-h-11 items-center justify-center gap-1 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors"
                      style={{
                        borderColor: 'var(--border-color)',
                        backgroundColor: 'var(--bg-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Ещё раз</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleRevealCache}
                    aria-disabled={revealing}
                    aria-busy={revealing}
                    title={
                      task.hasVerifiedAnswer || task.hasCachedAnswer
                        ? 'Показать подтверждённый ответ и разбор из базы'
                        : 'Показать ответ, если он уже сохранён в базе проверенных решений'
                    }
                    className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors hover:opacity-80 ${
                      revealing ? 'cursor-wait opacity-65' : ''
                    }`}
                    style={{
                      borderColor:
                        task.hasVerifiedAnswer || task.hasCachedAnswer
                          ? 'var(--accent-border)'
                          : 'var(--border-color)',
                      backgroundColor:
                        task.hasVerifiedAnswer || task.hasCachedAnswer
                          ? 'var(--accent-soft)'
                          : 'var(--bg-subtle)',
                      color:
                        task.hasVerifiedAnswer || task.hasCachedAnswer
                          ? 'var(--accent)'
                          : 'var(--text-secondary)',
                    }}
                  >
                    <Eye className="h-4 w-4 shrink-0" />
                    {task.hasVerifiedAnswer || task.hasCachedAnswer ? (
                      <span>{revealOpen ? 'Скрыть ответ и разбор' : 'Показать ответ и разбор'}</span>
                    ) : (
                      <>
                        <span className="sm:hidden">Показать ответ</span>
                        <span className="hidden sm:inline">Показать ответ (если известен)</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Результат проверки */}
            {effectiveResult && (
              <div
                className="no-scroll-anchor flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm"
                style={{
                  borderColor:
                    effectiveResult.correct === true
                      ? 'var(--success-border)'
                      : effectiveResult.correct === false
                        ? 'var(--danger-border)'
                        : 'var(--warning-border)',
                  backgroundColor:
                    effectiveResult.correct === true
                      ? 'var(--success-soft)'
                      : effectiveResult.correct === false
                        ? 'var(--danger-soft)'
                        : 'var(--warning-soft)',
                  color:
                    effectiveResult.correct === true
                      ? 'var(--success)'
                      : effectiveResult.correct === false
                        ? 'var(--danger)'
                        : 'var(--warning)',
                }}
              >
                {effectiveResult.correct === true ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : effectiveResult.correct === false ? (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <HelpCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">{effectiveResult.message}</p>
                    {effectiveResult.correct === true &&
                      (effectiveResult.explanation ||
                        task.hasExplanation ||
                        task.hasVerifiedAnswer ||
                        task.hasCachedAnswer) && (
                        <button
                          type="button"
                          onClick={handleToggleSuccessExplanation}
                          disabled={loadingExplanation}
                          className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-opacity hover:opacity-85"
                          style={{
                            borderColor: 'var(--success-border)',
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--success)',
                          }}
                        >
                          {loadingExplanation ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : explanationOpen ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                          <span>{explanationOpen ? 'Скрыть разбор' : 'Показать разбор'}</span>
                        </button>
                      )}
                  </div>
                  {effectiveResult.correct === true && explanationOpen && explanationText && (
                    <div
                      className="rounded-md border px-3 py-2 text-xs leading-relaxed"
                      style={{
                        borderColor: 'var(--success-border)',
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span className="font-semibold" style={{ color: 'var(--success)' }}>
                        Разбор:{' '}
                      </span>
                      {explanationText}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Показ ответа и разбора из базы */}
            {revealOpen && revealData && (
              <div
                className="no-scroll-anchor space-y-2 rounded-lg border px-3.5 py-3 text-xs"
                style={{
                  borderColor: revealData.available ? 'var(--accent-border)' : 'var(--border-color)',
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                {revealData.available && revealData.answer ? (
                  <>
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <p>
                        Подтверждённый ответ:{' '}
                        <strong className="font-mono-id text-sm" style={{ color: 'var(--success)' }}>
                          {revealData.answer}
                        </strong>
                      </p>
                      {revealData.acceptedAnswers &&
                        revealData.acceptedAnswers.filter((a) => a !== revealData.answer).length > 0 && (
                          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            Допустимые варианты:{' '}
                            <span className="font-mono-id font-medium">
                              {revealData.acceptedAnswers
                                .filter((a) => a !== revealData.answer)
                                .join(', ')}
                            </span>
                          </p>
                        )}
                    </div>
                    {revealData.explanation && (
                      <div
                        className="rounded-md border px-3 py-2 text-xs leading-relaxed"
                        style={{
                          borderColor: 'var(--border-color)',
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                          Разбор:{' '}
                        </span>
                        {revealData.explanation}
                      </div>
                    )}
                  </>
                ) : (
                  <p>{revealData.message}</p>
                )}
              </div>
            )}

            {/* История последних попыток */}
            {!examMode && progress && progress.attempts.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span style={{ color: 'var(--text-muted)' }}>Попытки:</span>
                {progress.attempts.slice(-5).map((att, idx) => (
                  <span
                    key={`${att.at}-${idx}`}
                    className="font-mono-id rounded border px-1.5 py-0.5"
                    style={{
                      borderColor:
                        att.correct === true
                          ? 'var(--success-border)'
                          : att.correct === false
                            ? 'var(--danger-border)'
                            : 'var(--border-color)',
                      backgroundColor:
                        att.correct === true
                          ? 'var(--success-soft)'
                          : att.correct === false
                            ? 'var(--danger-soft)'
                            : 'var(--bg-subtle)',
                      color:
                        att.correct === true
                          ? 'var(--success)'
                          : att.correct === false
                            ? 'var(--danger)'
                            : 'var(--text-secondary)',
                    }}
                  >
                    {att.answer}
                  </span>
                ))}
              </div>
            )}
          </form>
        )}

        {/* Личная заметка / разбор */}
        {!examMode && (
          <div className="border-t pt-3" style={{ borderColor: 'var(--border-color)' }}>
            <button
              type="button"
              onClick={() => setNoteOpen((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-medium transition-opacity hover:opacity-80"
              style={{ color: note ? 'var(--warning)' : 'var(--text-muted)' }}
            >
              <StickyNote className="h-3.5 w-3.5" />
              <span>{note ? 'Личная заметка / разбор (есть запись)' : 'Добавить личную заметку / разбор'}</span>
              {noteOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>

            {noteOpen && (
              <div className="mt-2 space-y-2">
                <textarea
                  rows={3}
                  value={noteDraft}
                  onChange={(e) => {
                    setNoteDraft(e.target.value);
                    onSaveNote(task.fipiId, e.target.value);
                  }}
                  placeholder="Запишите правило, исключение или подсказку для себя (сохраняется автоматически)…"
                  className="w-full rounded-lg border px-3 py-2 text-base leading-relaxed focus:outline-none sm:text-xs"
                  style={{
                    borderColor: 'var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>

      <RuleReferenceModal
        open={ruleOpen}
        egeNumber={task.egeNumber}
        onClose={() => setRuleOpen(false)}
        onOpenDictionary={
          onOpenDictionary
            ? (tab) => {
                setRuleOpen(false);
                onOpenDictionary(tab);
              }
            : undefined
        }
      />
    </article>
  );
}
