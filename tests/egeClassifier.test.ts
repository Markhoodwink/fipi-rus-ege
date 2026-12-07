import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { classifyEgeTask } from '../shared/egeClassifier.js';
import { normalizeUserAnswer, encodeAnswerForFipi } from '../shared/answerNormalizer.js';
import { evaluateLearningState } from '../shared/adaptiveEngine.js';

describe('classifyEgeTask — классификация всех 27 заданий ЕГЭ по русскому языку', () => {
  const cases: { expected: number; input: Parameters<typeof classifyEgeTask>[0] }[] = [
    {
      expected: 1,
      input: {
        plainText:
          'Самостоятельно подберите производный предлог, который должен стоять на месте пропуска во втором (2) абзаце текста.',
        kesCodes: ['1.2'],
      },
    },
    {
      expected: 2,
      input: {
        plainText:
          'В тексте выделено пять слов. Укажите варианты ответов, в которых лексическое значение выделенного слова соответствует его значению в данном тексте.',
        kesCodes: ['3.3.3'],
      },
    },
    {
      expected: 3,
      input: {
        plainText:
          'Укажите варианты ответов, в которых даны верные характеристики фрагмента текста. Запишите номера этих ответов.',
        kesCodes: ['2.4'],
      },
    },
    {
      expected: 4,
      input: {
        plainText:
          'Укажите варианты ответов, в которых верно выделена буква, обозначающая ударный гласный звук.',
        kesCodes: ['3.2.3'],
      },
    },
    {
      expected: 5,
      input: {
        plainText:
          'В одном из приведённых ниже предложений НЕВЕРНО употреблено выделенное слово. Исправьте лексическую ошибку, подобрав к выделенному слову пароним.',
        kesCodes: ['3.3.3'],
      },
    },
    {
      expected: 6,
      input: {
        plainText:
          'Отредактируйте предложение: исправьте лексическую ошибку, исключив лишнее слово. Выпишите это слово.',
        kesCodes: ['3.3.3'],
      },
    },
    {
      expected: 7,
      input: {
        plainText:
          'В одном из выделенных ниже слов допущена ошибка в образовании формы слова. Исправьте ошибку и запишите слово правильно.',
        kesCodes: ['3.5.2'],
      },
    },
    {
      expected: 8,
      input: {
        plainText:
          'Установите соответствие между грамматическими ошибками и предложениями, в которых они допущены.',
        kesCodes: ['3.6.3', '3.6.6'],
        answerType: 'matching',
      },
    },
    {
      expected: 9,
      input: {
        plainText:
          'Укажите варианты ответов, в которых во всех словах одного ряда пропущена одна и та же буква.',
        kesCodes: ['3.7.2'],
        themes: ['3.7.2 Правописание гласных и согласных в корне'],
      },
    },
    {
      expected: 10,
      input: {
        plainText:
          'Укажите варианты ответов, в которых во всех словах одного ряда пропущена одна и та же буква.',
        kesCodes: ['3.7.3', '3.7.4'],
        themes: ['3.7.4 Правописание приставок. Буквы ы – и после приставок'],
      },
    },
    {
      expected: 11,
      input: {
        plainText:
          'Укажите варианты ответов, в которых в обоих словах одного ряда пропущена одна и та же буква.',
        kesCodes: ['3.7.5'],
        themes: ['3.7.5 Правописание суффиксов'],
      },
    },
    {
      expected: 12,
      input: {
        plainText:
          'Укажите варианты ответов, в которых в обоих словах одного ряда пропущена одна и та же буква.',
        kesCodes: ['3.7.5', '3.7.8'],
        themes: [
          '3.7.5 Правописание суффиксов',
          '3.7.8 Правописание окончаний имён существительных, имён прилагательных и глаголов',
        ],
      },
    },
    {
      expected: 13,
      input: {
        plainText:
          'Определите предложение, в котором НЕ со словом пишется СЛИТНО. Раскройте скобки и выпишите это слово.',
        kesCodes: ['3.7.7'],
      },
    },
    {
      expected: 14,
      input: {
        plainText:
          'Укажите варианты ответов, в которых все выделенные слова пишутся ЧЕРЕЗ ДЕФИС.',
        kesCodes: ['3.7.9'],
      },
    },
    {
      expected: 15,
      input: {
        plainText: 'Укажите все цифры, на месте которых пишется НН.',
        kesCodes: ['3.7.6'],
      },
    },
    {
      expected: 16,
      input: {
        plainText:
          'Расставьте знаки препинания. Укажите предложения, в которых нужно поставить ОДНУ запятую.',
        kesCodes: ['3.8.4', '3.8.7'],
      },
    },
    {
      expected: 17,
      input: {
        plainText:
          'Расставьте знаки препинания: укажите все цифры, на месте которых в предложении должны стоять запятые.',
        kesCodes: ['3.8.5'],
        themes: ['3.8.5 Знаки препинания при обособлении'],
      },
    },
    {
      expected: 18,
      input: {
        plainText:
          'Расставьте все недостающие знаки препинания: укажите цифру(-ы), на месте которой(-ых) должна(-ы) стоять запятая(-ые).',
        kesCodes: ['3.8.6'],
        themes: ['3.8.6 Знаки препинания в предложениях с вводными конструкциями, обращениями, междометиями'],
      },
    },
    {
      expected: 19,
      input: {
        plainText:
          'Расставьте знаки препинания: укажите цифру(-ы), на месте которой(-ых) в предложении должна(-ы) стоять запятая(-ые).',
        kesCodes: ['3.8.7'],
        themes: ['3.8.7 Знаки препинания в сложном предложении'],
      },
    },
    {
      expected: 20,
      input: {
        plainText:
          'Расставьте знаки препинания: укажите все цифры, на месте которых в предложении должны стоять запятые.',
        kesCodes: ['3.8.8'],
        themes: ['3.8.8 Знаки препинания в сложном предложении с разными видами связи'],
      },
    },
    {
      expected: 21,
      input: {
        plainText:
          'Найдите предложения, в которых тире ставится в соответствии с одним и тем же правилом пунктуации.',
        kesCodes: ['3.8.1', '3.8.3'],
      },
    },
    {
      expected: 22,
      input: {
        plainText:
          'Установите соответствие между предложениями и названиями изобразительно-выразительных средств языка, которые употреблены в них.',
        kesCodes: ['3.2.2', '3.3.2', '3.6.2'],
      },
    },
    {
      expected: 23,
      input: {
        plainText: 'Какие из высказываний соответствуют содержанию текста? Укажите номера ответов.',
        kesCodes: ['1.3'],
        hasSourceText: true,
      },
    },
    {
      expected: 24,
      input: {
        plainText:
          'Какие из перечисленных утверждений являются верными? В предложениях 1–3 представлено описание.',
        kesCodes: ['1.4'],
        hasSourceText: true,
      },
    },
    {
      expected: 25,
      input: {
        plainText: 'Из предложений 15–19 выпишите один фразеологизм.',
        kesCodes: ['3.3.6'],
        hasSourceText: true,
      },
    },
    {
      expected: 26,
      input: {
        plainText:
          'Среди предложений 10–18 найдите такое(-ие), которое(-ые) связано(-ы) с предыдущим при помощи указательного местоимения.',
        kesCodes: ['1.2'],
        hasSourceText: true,
      },
    },
    {
      expected: 27,
      input: {
        plainText: 'Напишите сочинение-рассуждение по прочитанному тексту.',
        answerType: 'extended',
        hasSourceText: true,
      },
    },
  ];

  for (const tc of cases) {
    it(`распознаёт задание №${tc.expected}`, () => {
      const res = classifyEgeTask(tc.input);
      expect(res.egeNumber).toBe(tc.expected);
      expect(res.egeTitle).toBeTruthy();
    });
  }

  it('возвращает null для полностью неинформативного текста без КЭС', () => {
    const res = classifyEgeTask({ plainText: 'Неизвестный фрагмент', kesCodes: [] });
    expect(res.egeNumber).toBeNull();
  });

  it('регрессия v1.5.1: задания №16 с КЭС 3.8.1 (1F509A, D924A1) строго относятся к №16, а не №21', () => {
    const res = classifyEgeTask({
      plainText:
        'Расставьте знаки препинания. Укажите предложения, в которых нужно поставить ОДНУ запятую. Запишите номера этих предложений. 1) Волк меняет шерсть да не повадки.',
      kesCodes: ['3.8.1', '3.8.3', '3.8.4', '3.8.5', '3.8.6', '3.8.7', '3.8.8', '3.8.9'],
      themes: ['3.8.1 Пунктуационный анализ предложения'],
      answerType: 'choice',
    });
    expect(res.egeNumber).toBe(16);
  });

  it('регрессия v1.5.1: задание №16 со словами «средства выразительности» в варианте (50D045) относится к №16, а не №22', () => {
    const res = classifyEgeTask({
      plainText:
        'Расставьте знаки препинания. Укажите два предложения, в которых нужно поставить ОДНУ запятую. 2) При анализе художественного текста следует указать как лексические средства создания образности так и синтаксические средства выразительности.',
      kesCodes: ['3.8.4', '3.8.7'],
      answerType: 'choice',
    });
    expect(res.egeNumber).toBe(16);
  });

  it('регрессия v1.5.1: задание СПП с цифрами в скобках и КЭС 3.8.4+3.8.7 (749E9D) относится к №19, а не №16', () => {
    const res = classifyEgeTask({
      plainText:
        'Расставьте знаки препинания: укажите цифру(-ы), на месте которой(-ых) в предложении должна(-ы) стоять запятая(-ые). Берингов пролив напоминает большое озеро (1) на берегах (2) которого (3) раскинулась неприветливая тундра.',
      kesCodes: ['3.8.4', '3.8.7'],
      answerType: 'short',
    });
    expect(res.egeNumber).toBe(19);
  });

  it('регрессия v1.5.1: микротекстовый пропуск из списка слов (823A3A) относится к №1, а не №26', () => {
    const res = classifyEgeTask({
      plainText:
        'Какое из приведённых ниже слов (сочетаний слов) должно стоять на месте пропуска в третьем (3) предложении текста? Выпишите это слово (сочетание слов).',
      kesCodes: ['1.2'],
      hasSourceText: true,
      answerType: 'short',
    });
    expect(res.egeNumber).toBe(1);
  });

  it('регрессия v1.5.1: настоящие задания №21 («в соответствии с одним и тем же правилом пунктуации») строго относятся к №21', () => {
    const res = classifyEgeTask({
      plainText:
        'Найдите предложения, в которых запятая ставится в соответствии с одним и тем же правилом пунктуации. Запишите номера этих предложений.',
      kesCodes: ['3.8.1', '3.8.4', '3.8.5', '3.8.6', '3.8.7'],
      answerType: 'short',
    });
    expect(res.egeNumber).toBe(21);
  });
});

describe('Полная проверка реальной базы data/tasks.json и адаптивного движка (v1.5.1)', () => {
  const rootDir = path.resolve(import.meta.dirname, '..');
  const tasksRaw = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'data', 'tasks.json'), 'utf8')
  ) as {
    meta: { totalTasks: number; unclassifiedCount: number; countByEgeNumber: Record<string, number> };
    tasks: Array<{
      fipiId: string;
      egeNumber: number | null;
      egeTitle: string | null;
      html?: string;
      themes?: string[];
      kesCodes?: string[];
    }>;
  };

  const stripHtml = (html?: string) =>
    String(html || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  it('в data/tasks.json нет нераспознанных заданий, все номера 1–27 заполнены, а meta.countByEgeNumber точен на 100%', () => {
    expect(tasksRaw.tasks.length).toBe(2090);
    expect(tasksRaw.meta.totalTasks).toBe(2090);
    expect(tasksRaw.meta.unclassifiedCount).toBe(0);

    const actualCounts: Record<string, number> = {};
    for (const t of tasksRaw.tasks) {
      expect(t.egeNumber).not.toBeNull();
      expect(t.egeTitle).toBeTruthy();
      const k = String(t.egeNumber);
      actualCounts[k] = (actualCounts[k] || 0) + 1;
    }

    for (let num = 1; num <= 27; num += 1) {
      const k = String(num);
      expect(actualCounts[k], `Пустой номер ЕГЭ №${num}`).toBeGreaterThan(0);
      expect(tasksRaw.meta.countByEgeNumber[k]).toBe(actualCounts[k]);
    }
  });

  it('в №21 нет ни одного задания с формулировкой «нужно поставить ОДНУ запятую», а в №16 — с «одним и тем же правилом пунктуации»', () => {
    const tasks21 = tasksRaw.tasks.filter((t) => t.egeNumber === 21);
    const tasks16 = tasksRaw.tasks.filter((t) => t.egeNumber === 16);

    const leaked16In21 = tasks21.filter((t) => /нужно\s+поставить\s+одну\s+запятую/i.test(stripHtml(t.html)));
    const leaked21In16 = tasks16.filter((t) =>
      /одним\s+и\s+тем\s+же\s+правилом\s+пунктуации/i.test(stripHtml(t.html))
    );

    expect(leaked16In21).toHaveLength(0);
    expect(leaked21In16).toHaveLength(0);

    expect(tasksRaw.tasks.find((t) => t.fipiId === '1F509A')?.egeNumber).toBe(16);
    expect(tasksRaw.tasks.find((t) => t.fipiId === 'D924A1')?.egeNumber).toBe(16);
    expect(tasksRaw.tasks.find((t) => t.fipiId === '50D045')?.egeNumber).toBe(16);
    expect(tasksRaw.tasks.find((t) => t.fipiId === '749E9D')?.egeNumber).toBe(19);
    expect(tasksRaw.tasks.find((t) => t.fipiId === '823A3A')?.egeNumber).toBe(1);
  });

  it('адаптивный движок пересчитывает прогресс ранее решённого задания (1F509A со старым egeNumber=21) в актуальный №16', () => {
    const taskIndex = new Map(tasksRaw.tasks.map((t) => [t.fipiId.toUpperCase(), t]));
    const legacyProgress = {
      schemaVersion: 2,
      tasks: {
        '1F509A': {
          fipiId: '1F509A',
          egeNumber: 21,
          status: 'correct',
          attempts: 1,
          correctAttempts: 1,
          wrongAttempts: 0,
          bookmarked: true,
          note: 'Запомнить правило ОЧП',
          lastAttemptAt: '2026-12-06T12:00:00.000Z',
          updatedAt: '2026-12-06T12:00:00.000Z',
        },
      },
      attemptHistory: [
        {
          id: 'att-1',
          fipiId: '1F509A',
          egeNumber: 21,
          correct: true,
          timestamp: '2026-12-06T12:00:00.000Z',
          source: 'bank',
        },
      ],
    };

    const state = evaluateLearningState(legacyProgress, {
      taskIndex,
      now: '2026-12-07T12:00:00.000Z',
    });

    const mastery16 = state.masteryByNumber.find((m) => m.egeNumber === 16);
    const mastery21 = state.masteryByNumber.find((m) => m.egeNumber === 21);

    expect(mastery16?.attempts).toBe(1);
    expect(mastery16?.uniqueSolved).toBe(1);
    expect(mastery21?.attempts).toBe(0);
    expect(mastery21?.uniqueSolved).toBe(0);
  });
});

describe('answerNormalizer — нормализация и кодирование ответов для ФИПИ', () => {
  it('нормализует словесный ответ (регистр, ё->е, пробелы)', () => {
    expect(normalizeUserAnswer('  НеЗачём! ', { answerType: 'short' })).toBe('незачем');
  });

  it('нормализует последовательность цифр, убирая пробелы и запятые', () => {
    expect(normalizeUserAnswer('1, 3, 4', { answerType: 'short' })).toBe('134');
  });

  it('кодирует выбор вариантов в битовую маску ФИПИ и обратно', () => {
    expect(
      encodeAnswerForFipi('2, 4', {
        answerType: 'choice',
        fipiCheckPayload: { mode: 'choice', optionCount: 5 },
      })
    ).toBe('01010');

    expect(normalizeUserAnswer('01010', { answerType: 'choice', optionCount: 5 })).toBe('24');
    expect(normalizeUserAnswer('4, 2', { answerType: 'choice', optionCount: 5 })).toBe('24');
  });

  it('сохраняет порядок цифр для заданий на соответствие', () => {
    expect(normalizeUserAnswer('3 5 4 1 6', { answerType: 'matching' })).toBe('35416');
  });
});
