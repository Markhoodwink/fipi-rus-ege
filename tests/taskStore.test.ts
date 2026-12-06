import { describe, it, expect } from 'vitest';
import { TaskStore } from '../server/services/taskStore.js';

function makeSampleTasks() {
  return {
    meta: {
      scrapedAt: '2026-12-06T12:00:00.000Z',
      sourceUrl: 'https://ege.fipi.ru/bank/index.php?proj=AF0ED3F2557F8FFC4C06F80B6803FD26',
    },
    tasks: [
      {
        id: 'A10001',
        fipiId: 'A10001',
        egeNumber: 4,
        egeTitle: 'Ударения (орфоэпия)',
        kesCodes: ['3.2.3'],
        themes: ['3.2.3 Нормы ударения'],
        answerType: 'choice',
        html: '<p>Укажите верное ударение в слове звонит</p>',
        options: [
          { number: 1, html: 'звонИт' },
          { number: 2, html: 'тОрты' },
        ],
        matchingSlots: [],
        sourceTextHtml: null,
        hasSourceText: false,
        plainTextPreview: 'Укажите верное ударение в слове звонит',
        fipiCheckPayload: { guid: 'G1', proj: 'P', mode: 'choice', optionCount: 2 },
        bankOrder: 1,
      },
      {
        id: 'B20002',
        fipiId: 'B20002',
        egeNumber: 9,
        egeTitle: 'Правописание корней',
        kesCodes: ['3.7.2'],
        themes: ['3.7.2 Правописание корней'],
        answerType: 'choice',
        html: '<p>Правописание безударной гласной в корне слова</p>',
        options: [],
        matchingSlots: [],
        sourceTextHtml: null,
        hasSourceText: false,
        plainTextPreview: 'Правописание безударной гласной в корне слова',
        fipiCheckPayload: { guid: 'G2', proj: 'P', mode: 'choice', optionCount: 5 },
        bankOrder: 2,
      },
      {
        id: 'C30003',
        fipiId: 'C30003',
        egeNumber: 13,
        egeTitle: 'Правописание НЕ и НИ',
        kesCodes: ['3.7.7'],
        themes: ['3.7.7 Правописание не и ни'],
        answerType: 'short',
        html: '<p>НЕ со словом пишется СЛИТНО: (НЕ)ЗАЧЕМ думать</p>',
        options: [],
        matchingSlots: [],
        sourceTextHtml: null,
        hasSourceText: false,
        plainTextPreview: 'НЕ со словом пишется СЛИТНО: (НЕ)ЗАЧЕМ думать',
        fipiCheckPayload: { guid: 'G3', proj: 'P', mode: 'short' },
        bankOrder: 3,
      },
      {
        id: 'D40004',
        fipiId: 'D40004',
        egeNumber: 27,
        egeTitle: 'Сочинение (часть 2)',
        kesCodes: ['1.4'],
        themes: ['1.4 Сочинение'],
        answerType: 'extended',
        html: '<p>Напишите сочинение-рассуждение по тексту о памяти</p>',
        options: [],
        matchingSlots: [],
        sourceTextHtml: '<p>Исходный текст о памяти.</p>',
        hasSourceText: true,
        plainTextPreview: 'Напишите сочинение-рассуждение по тексту о памяти',
        fipiCheckPayload: null,
        bankOrder: 4,
      },
      {
        id: 'E50005',
        fipiId: 'E50005',
        egeNumber: 13,
        egeTitle: 'Правописание НЕ и НИ',
        kesCodes: ['3.7.7'],
        themes: ['3.7.7 Правописание не и ни'],
        answerType: 'short',
        html: '<p>НЕ со словом пишется РАЗДЕЛЬНО: отнюдь (НЕ)ВЕРНО</p>',
        options: [],
        matchingSlots: [],
        sourceTextHtml: null,
        hasSourceText: false,
        plainTextPreview: 'НЕ со словом пишется РАЗДЕЛЬНО: отнюдь (НЕ)ВЕРНО',
        fipiCheckPayload: { guid: 'G5', proj: 'P', mode: 'short' },
        bankOrder: 5,
      },
    ],
  };
}

describe('TaskStore — фильтрация, поиск, сортировка и генерация вариантов', () => {
  it('фильтрует по нескольким номерам ЕГЭ', () => {
    const store = new TaskStore({ initialData: makeSampleTasks() });
    const res = store.queryTasks({ egeNumber: '4,13' });
    expect(res.pagination.total).toBe(3);
    expect(res.items.every((t) => t.egeNumber === 4 || t.egeNumber === 13)).toBe(true);
  });

  it('ищет по русскому тексту и по ID ФИПИ без учёта регистра', () => {
    const store = new TaskStore({ initialData: makeSampleTasks() });
    const byText = store.queryTasks({ q: 'слитно незачем'.replace('незачем', '(не)зачем') });
    expect(byText.pagination.total).toBe(1);
    expect(byText.items[0].fipiId).toBe('C30003');

    const byId = store.queryTasks({ q: 'd40004' });
    expect(byId.pagination.total).toBe(1);
    expect(byId.items[0].fipiId).toBe('D40004');
  });

  it('фильтрует по типу ответа (short vs extended)', () => {
    const store = new TaskStore({ initialData: makeSampleTasks() });
    const ext = store.queryTasks({ answerType: 'extended' });
    expect(ext.pagination.total).toBe(1);
    expect(ext.items[0].egeNumber).toBe(27);

    const short = store.queryTasks({ answerType: 'short' });
    expect(short.pagination.total).toBe(4);
  });

  it('обеспечивает детерминированную случайную сортировку по seed без дублей при пагинации', () => {
    const store = new TaskStore({ initialData: makeSampleTasks() });
    const p1 = store.queryTasks({ sort: 'random', seed: 42, page: 1, limit: 2 });
    const p2 = store.queryTasks({ sort: 'random', seed: 42, page: 2, limit: 2 });
    const p3 = store.queryTasks({ sort: 'random', seed: 42, page: 3, limit: 2 });
    const combinedIds = [...p1.items, ...p2.items, ...p3.items].map((t) => t.fipiId);
    expect(new Set(combinedIds).size).toBe(5);

    // Повторный запрос с тем же seed даёт точно такой же порядок
    const p1Repeat = store.queryTasks({ sort: 'random', seed: 42, page: 1, limit: 2 });
    expect(p1Repeat.items.map((t) => t.fipiId)).toEqual(p1.items.map((t) => t.fipiId));
  });

  it('генерирует пользовательскую тренировку, предпочитая нерешённые задания', () => {
    const store = new TaskStore({ initialData: makeSampleTasks() });
    const variant = store.generateVariant({
      mode: 'custom',
      egeNumbers: [13],
      count: 1,
      excludeIds: ['C30003'],
      seed: 7,
    });
    expect(variant.tasks).toHaveLength(1);
    expect(variant.tasks[0].fipiId).toBe('E50005');
  });
});
