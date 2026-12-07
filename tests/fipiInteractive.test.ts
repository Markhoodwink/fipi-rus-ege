import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { QuickAnswerSelector } from '../client/src/components/QuickAnswerSelector';
import {
  detectInteractiveMode,
  enhanceTaskHtml,
  normalizeFipiTableHtml,
  normalizeWordOptionValue,
  parseSelectedDigits,
  shouldRenderFallbackDigitBar,
  toggleDigitInAnswer,
  toggleWordInAnswer,
} from '../client/src/lib/fipiInteractive';
import type { FipiTask } from '../client/src/types';

describe('fipiInteractive — быстрый выбор ответов и нормализация таблиц ФИПИ', () => {
  it('распознаёт режим digit_rows для заданий с нумерованными строками 1), 2)... и 1., 2....', () => {
    const ege9 = detectInteractiveMode({
      egeNumber: 9,
      answerType: 'short',
      html: `<p>Укажите варианты ответов, в которых во всех словах одного ряда пропущена одна и та же буква. Запишите номера ответов.</p>
        <table><tbody>
          <tr><td>&nbsp;&nbsp;</td><td>1)</td><td><p>г..рдиться, к..саться</p></td></tr>
          <tr><td>&nbsp;&nbsp;</td><td>2)</td><td><p>заг..реть, прик..снуться</p></td></tr>
          <tr><td>&nbsp;&nbsp;</td><td>3)</td><td><p>р..сти, прил..жить</p></td></tr>
          <tr><td>&nbsp;&nbsp;</td><td>4)</td><td><p>бл..стеть, соб..ру</p></td></tr>
          <tr><td>&nbsp;&nbsp;</td><td>5)</td><td><p>выб..рать, расст..лать</p></td></tr>
        </tbody></table>`,
    });
    expect(ege9.mode).toBe('digit_rows');
    expect(ege9.digits).toEqual([1, 2, 3, 4, 5]);

    const ege16 = detectInteractiveMode({
      egeNumber: 16,
      answerType: 'short',
      html: `<p>Расставьте знаки препинания. Укажите предложения, в которых нужно поставить ОДНУ запятую. Запишите номера этих предложений.</p>
        <p>1. Ветер стих и наступила тишина.</p>
        <p>2. В саду росли яблони груши и вишни.</p>
        <p>3. Дождь шёл долго но быстро закончился.</p>`,
    });
    expect(ege16.mode).toBe('digit_rows');
    expect(ege16.digits).toEqual([1, 2, 3]);

    const ege23 = detectInteractiveMode({
      egeNumber: 23,
      answerType: 'short',
      html: `<p>Какие из высказываний соответствуют содержанию текста? Укажите номера ответов.</p>
        <p>1) Герой вернулся домой весной.</p>
        <p>2) Автор описывает осенний лес.</p>
        <p>3) Рассказчик встретил старого друга.</p>`,
    });
    expect(ege23.mode).toBe('digit_rows');
    expect(ege23.digits).toEqual([1, 2, 3]);
  });

  it('распознаёт режим inline_markers для №15, №17–20 и №21 с позициями (1), (2), (3)...', () => {
    const ege15 = detectInteractiveMode({
      egeNumber: 15,
      answerType: 'short',
      html: `<p>Укажите все цифры, на месте которых пишется <b>НН</b>.</p>
        <p>В 60–70-х годах начинается подли(1)ый фольклорный бум, отношение к це(2)ому памятнику ещё не сформирова(3)о.</p>`,
    });
    expect(ege15.mode).toBe('inline_markers');
    expect(ege15.digits).toEqual([1, 2, 3]);

    const ege19 = detectInteractiveMode({
      egeNumber: 19,
      answerType: 'short',
      html: `<p><b>Расставьте знаки препинания:</b> укажите цифру(-ы), на месте которой(-ых) в предложении должна(-ы) стоять запятая(-ые).</p>
        <p>Специальные краски (1) в состав (2) которых (3) входит клей (4) предназначены для росписи по стеклу.</p>`,
    });
    expect(ege19.mode).toBe('inline_markers');
    expect(ege19.digits).toEqual([1, 2, 3, 4]);

    const ege21 = detectInteractiveMode({
      egeNumber: 21,
      answerType: 'short',
      html: `<p>Найдите предложения, в которых <b>запятая(-ые)</b> ставится(-ятся) в соответствии с одним и тем же правилом пунктуации. Запишите номера этих предложений.</p>
        <p>(1)Первое предложение. (2)Второе предложение, с запятой. (3)Третье предложение, тоже.</p>`,
    });
    expect(ege21.mode).toBe('inline_markers');
    expect(ege21.digits).toEqual([1, 2, 3]);
  });

  it('распознаёт режим word_list для ЕГЭ №4 «Выпишите это слово» и нормализует контекстные пояснения', () => {
    const ege4 = detectInteractiveMode({
      egeNumber: 4,
      answerType: 'short',
      html: `<p>В одном из приведённых ниже слов допущена ошибка в постановке ударения: <b>НЕВЕРНО</b> выделена буква, обозначающая ударный гласный звук. Выпишите это слово.</p>
        <table><tbody>
          <tr><td>&nbsp;&nbsp;</td><td><p>полилА</p></td></tr>
          <tr><td>&nbsp;&nbsp;</td><td><p>нАчавший</p></td></tr>
          <tr><td>&nbsp;&nbsp;</td><td><p>вОвремя</p></td></tr>
          <tr><td>&nbsp;&nbsp;</td><td><p>(лиса) ловкА</p></td></tr>
          <tr><td>&nbsp;&nbsp;</td><td><p>нарвалА</p></td></tr>
        </tbody></table>`,
    });
    expect(ege4.mode).toBe('word_list');
    expect(ege4.words.map((w) => w.answerValue)).toEqual([
      'полила',
      'начавший',
      'вовремя',
      'ловка',
      'нарвала',
    ]);
  });

  it('возвращает none для паронимов (№5), грамматики (№7), лексики (№6), пропусков (№9–12), скобок (№13–14), встроенных choice/matching и сочинения (№27)', () => {
    const ege5 = detectInteractiveMode({
      egeNumber: 5,
      answerType: 'short',
      html: `<p>В одном из приведённых ниже предложений <b>НЕВЕРНО</b> употреблено выделенное слово. Исправьте лексическую ошибку, подобрав к выделенному слову пароним. Запишите подобранное слово.</p>
        <table><tbody>
          <tr><td>&nbsp;&nbsp;</td><td>&nbsp;1)&nbsp;</td><td><p>Герой испытывал ГОРДОСТЬ за свою страну.</p></td></tr>
          <tr><td>&nbsp;&nbsp;</td><td>&nbsp;2)&nbsp;</td><td><p>СРАВНИМЫЙ анализ помог выявить методы.</p></td></tr>
        </tbody></table>`,
    });
    expect(ege5.mode).toBe('none');

    const ege7 = detectInteractiveMode({
      egeNumber: 7,
      answerType: 'short',
      html: `<p>В одном из выделенных ниже слов допущена ошибка в образовании формы слова. Исправьте ошибку и запишите слово правильно.</p>
        <table><tbody>
          <tr><td>&nbsp;&nbsp;</td><td>1)</td><td><p>к ОБЕИМ подругам</p></td></tr>
          <tr><td>&nbsp;&nbsp;</td><td>2)</td><td><p>бабушка ПЕКЁТ пироги</p></td></tr>
        </tbody></table>`,
    });
    expect(ege7.mode).toBe('none');

    const ege6 = detectInteractiveMode({
      egeNumber: 6,
      answerType: 'short',
      html: `<p>Отредактируйте предложение: исправьте лексическую ошибку, исключив лишнее слово. Выпишите это слово.</p>
        <p><b>Ответная контратака противника была отбита.</b></p>`,
    });
    expect(ege6.mode).toBe('none');

    const nativeChoice = detectInteractiveMode({
      egeNumber: 9,
      answerType: 'choice',
      html: `<p>Укажите варианты ответов. Запишите номера ответов.</p>`,
      options: [
        { number: 1, html: '<p>ряд 1</p>' },
        { number: 2, html: '<p>ряд 2</p>' },
      ],
    });
    expect(nativeChoice.mode).toBe('none');

    const matching = detectInteractiveMode({
      egeNumber: 8,
      answerType: 'matching',
      html: `<table><tbody><tr><td>А)</td><td>ошибка</td></tr></tbody></table>`,
      matchingSlots: [{ label: 'А', choices: ['1', '2'] }],
    });
    expect(matching.mode).toBe('none');

    const essay = detectInteractiveMode({
      egeNumber: 27,
      answerType: 'extended',
      html: `<p>Напишите сочинение по прочитанному тексту.</p>`,
    });
    expect(essay.mode).toBe('none');
  });

  it('корректно переключает цифры (сортировка по возрастанию), разбирает ввод и переключает слова', () => {
    let ans = '';
    ans = toggleDigitInAnswer(ans, 3, [1, 2, 3, 4, 5]);
    expect(ans).toBe('3');
    ans = toggleDigitInAnswer(ans, 1, [1, 2, 3, 4, 5]);
    expect(ans).toBe('13');
    ans = toggleDigitInAnswer(ans, 5, [1, 2, 3, 4, 5]);
    expect(ans).toBe('135');
    ans = toggleDigitInAnswer(ans, 3, [1, 2, 3, 4, 5]);
    expect(ans).toBe('15');

    expect(Array.from(parseSelectedDigits('5, 2 4', [1, 2, 3, 4, 5]))).toEqual([5, 2, 4]);
    expect(normalizeWordOptionValue('нАчавший')).toBe('начавший');
    expect(normalizeWordOptionValue('(лиса) ловкА')).toBe('ловка');
    expect(toggleWordInAnswer('', 'начавший')).toBe('начавший');
    expect(toggleWordInAnswer('начавший', 'начавший')).toBe('');
    expect(toggleWordInAnswer('начавший', 'полила')).toBe('полила');
  });

  it('нормализует маркерные ячейки таблиц ФИПИ («1 )» -> «1)») без поломки двухколоночных таблиц соответствия', () => {
    const brokenParonymTable = `<table><tbody>
      <tr><td>&nbsp;&nbsp;</td><td width="10" style="width: 12px; vertical-align: middle">&nbsp;1&nbsp;)&nbsp;</td><td><p>Герой испытывал ГОРДОСТЬ за свою страну.</p></td></tr>
      <tr><td>&nbsp;&nbsp;</td><td>2<br>)</td><td><p>СРАВНИМЫЙ анализ.</p></td></tr>
    </tbody></table>`;

    const normalized = normalizeFipiTableHtml(brokenParonymTable);
    expect(normalized).toContain('class="fipi-td-spacer"');
    expect(normalized).toContain('class="fipi-td-marker">1)</td>');
    expect(normalized).toContain('class="fipi-td-marker">2)</td>');
    expect(normalized).toContain('class="fipi-td-text"');
    expect(normalized).not.toContain('width="10"');
    expect(normalized).not.toContain('width: 12px');

    // Проверяем вложенную таблицу соответствия (№8): оборачивается только внешняя таблица
    const matchingTable = `<table><tbody><tr><td>&nbsp;&nbsp;</td><td><table><tbody>
      <tr><td><b><u>ОШИБКИ</u></b></td><td>&nbsp;</td><td><b><u>ПРЕДЛОЖЕНИЯ</u></b></td></tr>
      <tr><td><table><tbody><tr><td><b>А )</b>&nbsp;</td><td><p>Ошибка А</p></td></tr></tbody></table></td>
          <td>&nbsp;&nbsp;&nbsp;</td>
          <td><table><tbody><tr><td><b>1 )</b>&nbsp;</td><td><p>Предложение 1</p></td></tr></tbody></table></td></tr>
    </tbody></table></td></tr></tbody></table>`;

    const normalizedMatching = normalizeFipiTableHtml(matchingTable);
    const wrapCount = (normalizedMatching.match(/class="fipi-table-wrap"/g) || []).length;
    expect(wrapCount).toBe(1);
    expect(normalizedMatching).toContain('class="fipi-td-marker"><b>А)</b></td>');
    expect(normalizedMatching).toContain('class="fipi-td-marker"><b>1)</b></td>');
    // Средний разделитель между колонками не должен помечаться как leading spacer
    expect(normalizedMatching).toContain('<td>&nbsp;&nbsp;&nbsp;</td>');
  });

  it('встраивает кликабельные кнопки (1), (2)... в enhanceTaskHtml без изменения текста условия', () => {
    const task = {
      egeNumber: 17,
      answerType: 'short' as const,
      html: `<p>Укажите цифры, на месте которых должны стоять запятые.</p><p>Люди (1) стоявшие у входа (2) обернулись.</p>`,
    };
    const analysis = detectInteractiveMode(task);
    const enhanced = enhanceTaskHtml(task.html, analysis, '2');
    expect(enhanced).toContain('data-fipi-digit="1"');
    expect(enhanced).toContain('data-fipi-digit="2"');
    expect(enhanced).toContain('class="fipi-inline-marker is-selected" data-fipi-digit="2"');
    expect(enhanced).toContain('aria-pressed="true"');
  });

  it('не даёт ложных срабатываний на всём реальном банке из 2090 заданий ФИПИ', () => {
    const tasksPath = path.resolve(import.meta.dirname, '..', 'data', 'tasks.json');
    if (!fs.existsSync(tasksPath)) return;
    const raw = JSON.parse(fs.readFileSync(tasksPath, 'utf8')) as { tasks: FipiTask[] };
    const tasks = raw.tasks;
    expect(tasks.length).toBeGreaterThan(2000);

    for (const task of tasks) {
      const res = detectInteractiveMode(task);

      // Задания с трансформацией слова, свободным вводом, встроенными виджетами и сочинение -> строго none
      const isFreeTextTask1 =
        task.egeNumber === 1 && !/какое\s+из\s+привед[её]нных\s+ниже\s+слов/i.test(task.html || '');
      if (
        isFreeTextTask1 ||
        task.egeNumber === 5 ||
        task.egeNumber === 6 ||
        task.egeNumber === 7 ||
        task.egeNumber === 8 ||
        task.egeNumber === 27 ||
        task.answerType === 'matching' ||
        (task.answerType === 'choice' && task.options.length > 0)
      ) {
        expect(res.mode, `Ложное срабатывание для ${task.fipiId} (№${task.egeNumber})`).toBe('none');
      }

      // Все short-задания №4 («Выпишите это слово») должны определяться как word_list
      if (task.egeNumber === 4 && task.answerType === 'short') {
        expect(res.mode, `Ожидался word_list для ${task.fipiId}`).toBe('word_list');
        expect(res.words.length).toBe(5);
      }

      // Все short-задания №15, №17–21 должны определяться как inline_markers
      if (
        task.answerType === 'short' &&
        task.egeNumber !== null &&
        [15, 17, 18, 19, 20, 21].includes(task.egeNumber)
      ) {
        expect(res.mode, `Ожидался inline_markers для ${task.fipiId} (№${task.egeNumber})`).toBe(
          'inline_markers'
        );
        expect(res.digits.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('возвращает лаконичные подсказки для прямого клика без упоминания дублирующих кнопок', () => {
    const inlineDigits = detectInteractiveMode({
      egeNumber: 17,
      answerType: 'short',
      html: `<p>Укажите все цифры, на месте которых должны стоять запятые.</p><p>Солнце (1) взойдя (2) осветило лес.</p>`,
    });
    expect(inlineDigits.hint).toBe('Нажимайте на цифры (1), (2)... прямо в тексте — ответ соберётся сам');

    const inlineSentences = detectInteractiveMode({
      egeNumber: 21,
      answerType: 'short',
      html: `<p>Найдите предложения, в которых тире ставится в соответствии с одним правилом. Запишите номера этих предложений.</p><p>(1)Первое — тире. (2)Второе — тоже.</p>`,
    });
    expect(inlineSentences.hint).toBe(
      'Нажимайте на номера (1), (2)... прямо в тексте — ответ соберётся сам'
    );

    const digitRows = detectInteractiveMode({
      egeNumber: 9,
      answerType: 'short',
      html: `<p>Укажите варианты ответов. Запишите номера ответов.</p><p>1) слово</p><p>2) слово</p>`,
    });
    expect(digitRows.hint).toBe('Нажимайте на строки выше — цифры соберутся сами');

    const wordList = detectInteractiveMode({
      egeNumber: 4,
      answerType: 'short',
      html: `<p>Выпишите это слово.</p><table><tbody><tr><td>полилА</td></tr><tr><td>нАчавший</td></tr></tbody></table>`,
    });
    expect(wordList.hint).toBe('Нажмите прямо на нужное слово выше');
  });

  it('shouldRenderFallbackDigitBar возвращает true только при mode === none, !hasNativeOptions и наличии fallbackDigits', () => {
    const wordAnalysis = detectInteractiveMode({
      egeNumber: 4,
      answerType: 'short',
      html: `<p>Выпишите это слово.</p><table><tbody><tr><td>полилА</td></tr><tr><td>нАчавший</td></tr></tbody></table>`,
    });
    expect(shouldRenderFallbackDigitBar(wordAnalysis, false, [1, 2])).toBe(false);

    const rowsAnalysis = detectInteractiveMode({
      egeNumber: 9,
      answerType: 'short',
      html: `<p>Укажите варианты ответов.</p><p>1) а</p><p>2) б</p>`,
    });
    expect(shouldRenderFallbackDigitBar(rowsAnalysis, false, [1, 2])).toBe(false);

    const inlineAnalysis = detectInteractiveMode({
      egeNumber: 15,
      answerType: 'short',
      html: `<p>Укажите все цифры.</p><p>сло(1)о и (2)о</p>`,
    });
    expect(shouldRenderFallbackDigitBar(inlineAnalysis, false, [1, 2])).toBe(false);

    const noneAnalysis = detectInteractiveMode({
      egeNumber: 22,
      answerType: 'short',
      html: `<p>Укажите номера предложений из текста, в которых используется метафора.</p>`,
    });
    expect(noneAnalysis.mode).toBe('none');
    expect(shouldRenderFallbackDigitBar(noneAnalysis, true, [1, 2, 3])).toBe(false);
    expect(shouldRenderFallbackDigitBar(noneAnalysis, false, [])).toBe(false);
    expect(shouldRenderFallbackDigitBar(noneAnalysis, false, undefined)).toBe(false);
    expect(shouldRenderFallbackDigitBar(noneAnalysis, false, [1, 2, 3, 4])).toBe(true);
  });

  it('QuickAnswerSelector не рендерит дублирующие кнопки слов и цифр для word_list, digit_rows, inline_markers и native choice', () => {
    const noop = () => {};

    const wordAnalysis = detectInteractiveMode({
      egeNumber: 4,
      answerType: 'short',
      html: `<p>Выпишите это слово.</p><table><tbody><tr><td>полилА</td></tr><tr><td>нАчавший</td></tr></tbody></table>`,
    });
    const wordHtml = renderToStaticMarkup(
      createElement(QuickAnswerSelector, {
        analysis: wordAnalysis,
        choiceDigits: [],
        answerInput: '',
        onToggleDigit: noop,
        onToggleWord: noop,
        onClear: noop,
      })
    );
    expect(wordHtml).toContain('Нажмите прямо на нужное слово выше');
    expect(wordHtml).not.toContain('полилА');
    expect(wordHtml).not.toContain('нАчавший');
    expect(wordHtml).not.toContain('Очистить');
    expect(wordHtml).not.toContain('Быстрый выбор');

    const rowsAnalysis = detectInteractiveMode({
      egeNumber: 9,
      answerType: 'short',
      html: `<p>Укажите варианты ответов.</p><p>1) а</p><p>2) б</p>`,
    });
    const rowsHtml = renderToStaticMarkup(
      createElement(QuickAnswerSelector, {
        analysis: rowsAnalysis,
        choiceDigits: [],
        answerInput: '1',
        onToggleDigit: noop,
        onToggleWord: noop,
        onClear: noop,
      })
    );
    expect(rowsHtml).toContain('Нажимайте на строки выше — цифры соберутся сами');
    expect(rowsHtml).toContain('Очистить');
    expect(rowsHtml).not.toContain('Быстрый выбор цифр ответа');

    const inlineAnalysis = detectInteractiveMode({
      egeNumber: 17,
      answerType: 'short',
      html: `<p>Укажите все цифры.</p><p>Текст (1) и (2).</p>`,
    });
    const inlineHtml = renderToStaticMarkup(
      createElement(QuickAnswerSelector, {
        analysis: inlineAnalysis,
        choiceDigits: [],
        answerInput: '2',
        onToggleDigit: noop,
        onToggleWord: noop,
        onClear: noop,
      })
    );
    expect(inlineHtml).toContain('Нажимайте на цифры (1), (2)... прямо в тексте — ответ соберётся сам');
    expect(inlineHtml).not.toContain('Быстрый выбор цифр ответа');

    const nativeChoiceAnalysis = detectInteractiveMode({
      egeNumber: 9,
      answerType: 'choice',
      html: `<p>Укажите варианты ответов.</p>`,
      options: [
        { number: 1, html: '<p>вар 1</p>' },
        { number: 2, html: '<p>вар 2</p>' },
      ],
    });
    const nativeChoiceHtml = renderToStaticMarkup(
      createElement(QuickAnswerSelector, {
        analysis: nativeChoiceAnalysis,
        choiceDigits: [1, 2],
        answerInput: '',
        onToggleDigit: noop,
        onToggleWord: noop,
        onClear: noop,
      })
    );
    expect(nativeChoiceHtml).toContain('Нажимайте на варианты выше — цифры соберутся сами');
    expect(nativeChoiceHtml).not.toContain('Быстрый выбор цифр ответа');

    const fallbackHtml = renderToStaticMarkup(
      createElement(QuickAnswerSelector, {
        analysis: nativeChoiceAnalysis,
        hasNativeOptions: false,
        fallbackDigits: [1, 2, 3, 4],
        answerInput: '2',
        onToggleDigit: noop,
        onToggleWord: noop,
        onClear: noop,
      })
    );
    expect(fallbackHtml).toContain('Быстрый выбор цифр ответа');
    expect(fallbackHtml).toContain('aria-pressed="true"');
    expect(fallbackHtml).toContain('Очистить');
  });
});
