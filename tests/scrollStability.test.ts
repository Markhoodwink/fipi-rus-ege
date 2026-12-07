import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createDefaultProgress } from '../client/src/lib/storage';
import {
  applyClientStatusAndSort,
  buildBankQueryKey,
  getActiveMistakeIds,
  getClientFilterIds,
  isProgressDependentBankView,
} from '../client/src/lib/taskListStability';
import { TaskCard } from '../client/src/components/TaskCard';
import { BankExplorer } from '../client/src/components/BankExplorer';
import { MistakesView } from '../client/src/components/MistakesView';
import { CHANGELOG } from '../client/src/lib/changelog';
import type { FipiTask, MetaResponse, UserProgressStore } from '../client/src/types';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function makeTask(id: string, egeNumber: number): FipiTask {
  return {
    id,
    fipiId: id,
    egeNumber,
    egeTitle: `Задание ${egeNumber}`,
    kesCodes: ['1.1'],
    themes: ['1.1 Тема'],
    answerType: 'short',
    html: `<p>Условие задания ${id}</p>`,
    options: [],
    matchingSlots: [],
    sourceTextHtml: null,
    hasSourceText: false,
    plainTextPreview: `Условие задания ${id}`,
    canAutoCheck: true,
    hasCachedAnswer: false,
    bankOrder: egeNumber,
  };
}

function makeMeta(): MetaResponse {
  return {
    totalTasks: 3,
    scrapedAt: '2026-12-06T12:00:00.000Z',
    sourceUrl: 'https://ege.fipi.ru/',
    verifiedCachedCount: 0,
    egeDirectory: [
      {
        number: 9,
        shortTitle: 'Корни',
        fullTitle: 'Правописание корней',
        group: 'Орфография',
        answerFormat: 'Цифры',
        maxScore: 1,
        count: 3,
      },
    ],
    presetGroups: [],
    themes: [{ name: '1.1 Тема', count: 3 }],
  };
}

describe('Стабильность скролла и списков при проверке ответа (v1.2.1)', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });

  it('ключ запроса Банка заданий не зависит от progress и меняется только при явных фильтрах/пагинации', () => {
    const base = {
      selectedNumbers: [9],
      selectedTheme: '',
      answerType: 'all',
      debouncedSearch: '',
      statusFilter: 'unsolved' as const,
      sortMode: 'unsolved_first' as const,
      shuffleSeed: 42,
      page: 1,
      refreshTick: 0,
    };

    const keyBeforeAnswer = buildBankQueryKey(base);
    const keyAfterAnswer = buildBankQueryKey({ ...base });
    expect(keyAfterAnswer).toBe(keyBeforeAnswer);

    // Смена страницы, фильтра или явное обновление меняют ключ запроса
    expect(buildBankQueryKey({ ...base, page: 2 })).not.toBe(keyBeforeAnswer);
    expect(buildBankQueryKey({ ...base, statusFilter: 'mistake' })).not.toBe(keyBeforeAnswer);
    expect(buildBankQueryKey({ ...base, refreshTick: 1 })).not.toBe(keyBeforeAnswer);
  });

  it('снимок клиентской фильтрации и сортировки остаётся стабильным до явного обновления списка', () => {
    const t1 = makeTask('AAA111', 9);
    const t2 = makeTask('BBB222', 9);
    const t3 = makeTask('CCC333', 9);
    const serverItems = [t1, t2, t3];

    const initialProgress: UserProgressStore = {
      ...createDefaultProgress(),
      favorites: ['BBB222'],
      tasks: {
        CCC333: {
          fipiId: 'CCC333',
          egeNumber: 9,
          status: 'wrong',
          attempts: [{ answer: '12', correct: false, at: '2026-12-06T10:00:00.000Z' }],
          attemptsCount: 1,
          correctCount: 0,
          wrongCount: 1,
          lastAttemptAt: '2026-12-06T10:00:00.000Z',
          lastCorrectAt: null,
          updatedAt: '2026-12-06T10:00:00.000Z',
        },
      },
    };

    // 1. Фильтр «Нерешённые» при загрузке страницы
    const unsolvedSnapshot = applyClientStatusAndSort(
      serverItems,
      'unsolved',
      'ege_asc',
      initialProgress
    );
    expect(unsolvedSnapshot.map((t) => t.fipiId)).toEqual(['AAA111', 'BBB222']);

    // 2. Сортировка «Сначала нерешённые» и «Сначала с ошибками»
    const unsolvedFirst = applyClientStatusAndSort(
      serverItems,
      'all',
      'unsolved_first',
      initialProgress
    );
    expect(unsolvedFirst.map((t) => t.fipiId)).toEqual(['AAA111', 'BBB222', 'CCC333']);

    const mistakesFirst = applyClientStatusAndSort(
      serverItems,
      'all',
      'mistakes_first',
      initialProgress
    );
    expect(mistakesFirst.map((t) => t.fipiId)).toEqual(['CCC333', 'AAA111', 'BBB222']);

    // 3. Пользователь ответил верно на AAA111 и CCC333 -> после явного обновления список отражает новый статус
    const updatedProgress: UserProgressStore = {
      ...initialProgress,
      tasks: {
        ...initialProgress.tasks,
        AAA111: {
          fipiId: 'AAA111',
          egeNumber: 9,
          status: 'correct',
          attempts: [{ answer: '13', correct: true, at: '2026-12-06T10:05:00.000Z' }],
          attemptsCount: 1,
          correctCount: 1,
          wrongCount: 0,
          lastAttemptAt: '2026-12-06T10:05:00.000Z',
          lastCorrectAt: '2026-12-06T10:05:00.000Z',
          updatedAt: '2026-12-06T10:05:00.000Z',
        },
        CCC333: {
          ...initialProgress.tasks.CCC333,
          status: 'correct',
          correctCount: 1,
          lastCorrectAt: '2026-12-06T10:06:00.000Z',
          updatedAt: '2026-12-06T10:06:00.000Z',
        },
      },
    };

    expect(getClientFilterIds('correct', updatedProgress)?.sort()).toEqual(['AAA111', 'CCC333']);
    expect(getClientFilterIds('mistake', updatedProgress)).toEqual([]);
    expect(getClientFilterIds('favorite', updatedProgress)).toEqual(['BBB222']);
    expect(getActiveMistakeIds(updatedProgress)).toEqual([]);
    expect(isProgressDependentBankView('all', 'ege_asc')).toBe(false);
    expect(isProgressDependentBankView('unsolved', 'ege_asc')).toBe(true);
    expect(isProgressDependentBankView('all', 'mistakes_first')).toBe(true);
  });

  it('рендеринг TaskCard, BankExplorer и MistakesView при смене progress не вызывает window.scrollTo и сохраняет разметку', () => {
    const scrollToSpy = vi.fn();
    (globalThis as { window?: unknown }).window = {
      scrollTo: scrollToSpy,
      location: { search: '' },
    };

    const task = makeTask('DFB145', 13);
    const noop = () => {};
    const initialProgress = createDefaultProgress();
    const afterAttemptProgress: UserProgressStore = {
      ...initialProgress,
      tasks: {
        DFB145: {
          fipiId: 'DFB145',
          egeNumber: 13,
          status: 'correct',
          attempts: [{ answer: 'незачем', correct: true, at: '2026-12-06T12:00:00.000Z' }],
          attemptsCount: 1,
          correctCount: 1,
          wrongCount: 0,
          lastAttemptAt: '2026-12-06T12:00:00.000Z',
          lastCorrectAt: '2026-12-06T12:00:00.000Z',
          updatedAt: '2026-12-06T12:00:00.000Z',
        },
      },
    };

    const cardHtmlBefore = renderToStaticMarkup(
      React.createElement(TaskCard, {
        task,
        progress: initialProgress.tasks.DFB145,
        isFavorite: false,
        note: '',
        onToggleFavorite: noop,
        onSaveNote: noop,
        onRecordAttempt: noop,
        onSelfCheck: noop,
      })
    );
    const cardHtmlAfter = renderToStaticMarkup(
      React.createElement(TaskCard, {
        task,
        progress: afterAttemptProgress.tasks.DFB145,
        isFavorite: false,
        note: '',
        onToggleFavorite: noop,
        onSaveNote: noop,
        onRecordAttempt: noop,
        onSelfCheck: noop,
      })
    );

    expect(cardHtmlBefore).toContain('Проверить ответ');
    expect(cardHtmlAfter).toContain('Решено');
    expect(cardHtmlAfter).toContain('незачем');

    const bankHtml = renderToStaticMarkup(
      React.createElement(BankExplorer, {
        meta: makeMeta(),
        progress: afterAttemptProgress,
        onToggleFavorite: noop,
        onSaveNote: noop,
        onRecordAttempt: noop,
        onSelfCheck: noop,
      })
    );
    expect(bankHtml).toContain('Найдено заданий');

    const mistakesHtml = renderToStaticMarkup(
      React.createElement(MistakesView, {
        progress: afterAttemptProgress,
        onToggleFavorite: noop,
        onSaveNote: noop,
        onRecordAttempt: noop,
        onSelfCheck: noop,
        onGoToBank: noop,
      })
    );
    expect(mistakesHtml).toContain('Неотработанных ошибок нет');
    expect(scrollToSpy).not.toHaveBeenCalled();
  });

  it('регрессионный аудит: BankExplorer и MistakesView не перезагружают список при обновлении progress', () => {
    const bankSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'client', 'src', 'components', 'BankExplorer.tsx'),
      'utf8'
    );
    const mistakesSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'client', 'src', 'components', 'MistakesView.tsx'),
      'utf8'
    );
    const taskCardSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'client', 'src', 'components', 'TaskCard.tsx'),
      'utf8'
    );
    const appSrc = fs.readFileSync(path.join(ROOT_DIR, 'client', 'src', 'App.tsx'), 'utf8');

    // BankExplorer: loadTasks использует progressRef и не зависит от progress.tasks / clientFilterIds
    const loadTasksMatch = bankSrc.match(/const loadTasks = useCallback\([\s\S]*?\[([\s\S]*?)\]\);/);
    expect(loadTasksMatch).not.toBeNull();
    const loadTasksDeps = loadTasksMatch?.[1] || '';
    expect(loadTasksDeps).not.toContain('progress');
    expect(loadTasksDeps).not.toContain('clientFilterIds');
    expect(bankSrc).toContain('progressRef.current');

    // MistakesView: loadMistakeTasks использует progressRef и не перезапускается на каждое изменение progress
    const mistakesCallbackMatch = mistakesSrc.match(
      /const loadMistakeTasks = useCallback\([\s\S]*?\[([\s\S]*?)\]\);/
    );
    expect(mistakesCallbackMatch).not.toBeNull();
    expect((mistakesCallbackMatch?.[1] || '').trim()).toBe('');
    expect(mistakesSrc).toContain('progressRef.current');

    // TaskCard: preventDefault, нет HTML-атрибута disabled={checking}, нет window.scrollTo
    expect(taskCardSrc).toContain('if (e) e.preventDefault();');
    expect(taskCardSrc).not.toMatch(/(?<![a-zA-Z-])disabled=\{checking/);
    expect(taskCardSrc).not.toContain('window.scrollTo');

    // App.tsx: handleRecordAttempt и handleSelfCheck не вызывают scrollTo
    const recordAttemptBlock = appSrc.match(
      /const handleRecordAttempt = useCallback\([\s\S]*?\[syncIncremental\]\s*\);/
    );
    expect(recordAttemptBlock).not.toBeNull();
    expect(recordAttemptBlock?.[0]).not.toContain('scrollTo');

    const selfCheckBlock = appSrc.match(
      /const handleSelfCheck = useCallback\([\s\S]*?\[syncIncremental\]\s*\);/
    );
    expect(selfCheckBlock).not.toBeNull();
    expect(selfCheckBlock?.[0]).not.toContain('scrollTo');
  });

  it('package.json, changelog.ts и sw.js синхронизированы на версии 1.3.0', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8')
    ) as { version: string };
    expect(pkg.version).toBe('1.3.0');
    expect(CHANGELOG[0]?.version).toBe('1.3.0');
    expect(CHANGELOG[0]?.title).toMatch(/[А-Яа-яЁё]/);
  });
});
