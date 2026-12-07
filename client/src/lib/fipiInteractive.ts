import type { FipiTask } from '../types';

export type InteractiveMode = 'digit_rows' | 'inline_markers' | 'word_list' | 'none';

export interface WordListOption {
  index: number;
  label: string;
  answerValue: string;
}

export interface InteractiveAnalysis {
  mode: InteractiveMode;
  digits: number[];
  words: WordListOption[];
  hint: string;
}

export type InteractiveTaskInput = Pick<FipiTask, 'egeNumber' | 'answerType' | 'html'> &
  Partial<Pick<FipiTask, 'options' | 'matchingSlots'>>;

const EMPTY_ANALYSIS: InteractiveAnalysis = {
  mode: 'none',
  digits: [],
  words: [],
  hint: '',
};

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, '&')
    .replace(/&#160;/gi, ' ')
    .replace(/\u00a0/g, ' ');
}

function stripTagsToText(html: string): string {
  return decodeBasicEntities(
    html
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function addClassToAttrs(attrs: string, className: string): string {
  const classesToAdd = className.split(/\s+/).filter(Boolean);
  if (classesToAdd.length === 0) return attrs;
  const classMatch = attrs.match(/\bclass\s*=\s*(["'])([\s\S]*?)\1/i);
  if (classMatch) {
    const existing = new Set(classMatch[2].split(/\s+/).filter(Boolean));
    for (const c of classesToAdd) existing.add(c);
    const merged = Array.from(existing).join(' ');
    return attrs.replace(classMatch[0], `class="${merged}"`);
  }
  return `${attrs} class="${classesToAdd.join(' ')}"`;
}

function stripLegacyWidthAndAlign(attrs: string): string {
  let cleaned = attrs.replace(/\s*\bwidth\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  cleaned = cleaned.replace(/\s*\bvalign\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  cleaned = cleaned.replace(/\bstyle\s*=\s*(["'])([\s\S]*?)\1/gi, (_m, quote: string, body: string) => {
    const nextBody = body
      .replace(/(?:^|;)\s*(?:min-)?width\s*:[^;]+/gi, '')
      .replace(/(?:^|;)\s*vertical-align\s*:[^;]+/gi, '')
      .replace(/^;\s*/, '')
      .trim();
    return nextBody ? `style=${quote}${nextBody}${quote}` : '';
  });
  return cleaned;
}

function parseMarkerCell(innerHtml: string): { normalizedInner: string; digit: number | null } | null {
  if (/<(?:table|tr|td|th|img|input|select)\b/i.test(innerHtml)) return null;
  const text = stripTagsToText(innerHtml);
  if (!text || text.length > 10) return null;

  const isBold = /<(?:b|strong)\b/i.test(innerHtml);

  // 1) / 1 ) / 1. / 12)
  const numMatch = text.match(/^(\d{1,2})\s*([).])$/);
  if (numMatch) {
    const num = Number(numMatch[1]);
    const token = `${numMatch[1]}${numMatch[2]}`;
    return {
      normalizedInner: isBold ? `<b>${token}</b>` : token,
      digit: num >= 1 && num <= 9 ? num : null,
    };
  }

  // А) / Б ) / А.
  const letterMatch = text.match(/^([А-ЯЁA-Z])\s*([).])$/);
  if (letterMatch) {
    const token = `${letterMatch[1]}${letterMatch[2]}`;
    return {
      normalizedInner: isBold ? `<b>${token}</b>` : token,
      digit: null,
    };
  }

  // (1) / ( 1 )
  const parenMatch = text.match(/^\(\s*(\d{1,2})\s*\)$/);
  if (parenMatch) {
    const num = Number(parenMatch[1]);
    const token = `(${parenMatch[1]})`;
    return {
      normalizedInner: isBold ? `<b>${token}</b>` : token,
      digit: num >= 1 && num <= 9 ? num : null,
    };
  }

  return null;
}

function isSpacerCell(innerHtml: string): boolean {
  if (/<(?:table|tr|td|th|img|input|select)\b/i.test(innerHtml)) return false;
  return stripTagsToText(innerHtml).length === 0;
}

/**
 * Оборачивает только таблицы верхнего уровня в прокручиваемый контейнер `.fipi-table-wrap`,
 * не нарушая вложенные таблицы соответствия (№8, №22).
 */
export function wrapTopLevelTables(html: string): string {
  if (!html || !/<table\b/i.test(html)) return html;
  const tagRegex = /<\/?table\b[^>]*>/gi;
  let result = '';
  let lastIndex = 0;
  let depth = 0;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(html)) !== null) {
    const token = match[0];
    const isClosing = token.startsWith('</');
    result += html.slice(lastIndex, match.index);

    if (!isClosing) {
      if (depth === 0) {
        result += '<div class="fipi-table-wrap">';
      }
      depth += 1;
      result += token;
    } else {
      result += token;
      if (depth > 0) {
        depth -= 1;
        if (depth === 0) {
          result += '</div>';
        }
      }
    }
    lastIndex = match.index + token.length;
  }

  result += html.slice(lastIndex);
  return result;
}

/**
 * Нормализует HTML-таблицы ФИПИ для корректного отображения на мобильных экранах:
 * - склеивает разорванные маркеры (`1 )` -> `1)`, `А )` -> `А)`, `( 1 )` -> `(1)`);
 * - помечает узкие ячейки маркеров классом `fipi-td-marker` (nowrap + top-align) и убирает
 *   устаревшие инлайновые ширины, ломающие вёрстку;
 * - сворачивает пустые отступные ячейки `<td>&nbsp;&nbsp;</td>` в начале строки (`fipi-td-spacer`),
 *   не затрагивая разделители в двухколоночных таблицах соответствия (№8, №22).
 */
export function normalizeFipiTableHtml(html: string): string {
  if (!html || !/<table\b/i.test(html)) return html;

  // 1. Помечаем ведущую пустую ячейку-отступ в начале строки (включая внешние обёрточные таблицы)
  let out = html.replace(
    /(<tr\b[^>]*>\s*)<td\b([^>]*)>([\s\S]*?)<\/td>(\s*<td\b)/gi,
    (full, prefix: string, attrs: string, inner: string, nextTd: string) => {
      if (!isSpacerCell(inner)) return full;
      const nextAttrs = addClassToAttrs(stripLegacyWidthAndAlign(attrs), 'fipi-td-spacer');
      return `${prefix}<td${nextAttrs}></td>${nextTd}`;
    }
  );

  // 2. Обрабатываем листовые строки таблиц (без вложенных <tr>/<table> внутри строки)
  out = out.replace(
    /<tr\b([^>]*)>((?:(?!<tr\b)[\s\S])*?)<\/tr>/gi,
    (fullRow, rowAttrs: string, rowInner: string) => {
      if (/<table\b/i.test(rowInner)) return fullRow;

    const cells: { tag: string; attrs: string; inner: string }[] = [];
    const cellRegex = /<(td|th)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
    let m: RegExpExecArray | null;
    while ((m = cellRegex.exec(rowInner)) !== null) {
      cells.push({ tag: m[1].toLowerCase(), attrs: m[2], inner: m[3] });
    }
    if (cells.length < 2) return fullRow;

    let changed = false;
    let prevWasMarker = false;

    const rebuilt = cells.map((cell, idx) => {
      if (idx === 0 && isSpacerCell(cell.inner)) {
        changed = true;
        prevWasMarker = false;
        const attrs = addClassToAttrs(stripLegacyWidthAndAlign(cell.attrs), 'fipi-td-spacer');
        return `<${cell.tag}${attrs}></${cell.tag}>`;
      }

      const marker = parseMarkerCell(cell.inner);
      if (marker && idx < cells.length - 1) {
        changed = true;
        prevWasMarker = true;
        const attrs = addClassToAttrs(stripLegacyWidthAndAlign(cell.attrs), 'fipi-td-marker');
        return `<${cell.tag}${attrs}>${marker.normalizedInner}</${cell.tag}>`;
      }

      if (prevWasMarker) {
        changed = true;
        prevWasMarker = false;
        const attrs = addClassToAttrs(cell.attrs, 'fipi-td-text');
        return `<${cell.tag}${attrs}>${cell.inner}</${cell.tag}>`;
      }

      prevWasMarker = false;
      return `<${cell.tag}${cell.attrs}>${cell.inner}</${cell.tag}>`;
    });

    if (!changed) return fullRow;
    return `<tr${rowAttrs}>${rebuilt.join('')}</tr>`;
  });

  // 3. Оборачиваем таблицы верхнего уровня в .fipi-table-wrap
  return wrapTopLevelTables(out);
}

/**
 * Разбирает выбранные цифры `1..9` из строки ввода пользователя.
 */
export function parseSelectedDigits(answerInput: string, allowedDigits?: number[]): Set<number> {
  const allowedSet = allowedDigits && allowedDigits.length > 0 ? new Set(allowedDigits) : null;
  const result = new Set<number>();
  for (const ch of String(answerInput || '')) {
    if (ch >= '1' && ch <= '9') {
      const n = Number(ch);
      if (!allowedSet || allowedSet.has(n)) {
        result.add(n);
      }
    }
  }
  return result;
}

/**
 * Переключает цифру в строке ответа и возвращает отсортированную по возрастанию строку (например, `135`).
 */
export function toggleDigitInAnswer(
  answerInput: string,
  digit: number,
  allowedDigits?: number[]
): string {
  if (!Number.isInteger(digit) || digit < 1 || digit > 9) return answerInput;
  const selected = parseSelectedDigits(answerInput, allowedDigits);
  if (selected.has(digit)) selected.delete(digit);
  else selected.add(digit);
  return Array.from(selected)
    .sort((a, b) => a - b)
    .join('');
}

/**
 * Нормализует слово из списка вариантов (например, `нАчавший` -> `начавший`, `(лиса) ловкА` -> `ловка`).
 */
export function normalizeWordOptionValue(rawLabel: string): string {
  return decodeBasicEntities(rawLabel)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^[\s.,;:!?«»"'–—-]+|[\s.,;:!?«»"'–—-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('ru-RU');
}

/**
 * Переключает выбранное слово: повторный клик по уже выбранному слову очищает ответ.
 */
export function toggleWordInAnswer(currentAnswer: string, wordValue: string): string {
  const normalizedCurrent = normalizeWordOptionValue(currentAnswer);
  const normalizedTarget = normalizeWordOptionValue(wordValue);
  if (!normalizedTarget) return currentAnswer;
  return normalizedCurrent === normalizedTarget ? '' : normalizedTarget;
}

function extractPromptAndBody(html: string): { promptText: string; bodyHtml: string } {
  const tableIdx = html.search(/<table\b/i);
  const firstPMatch = html.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);

  if (tableIdx > 0) {
    return {
      promptText: stripTagsToText(html.slice(0, tableIdx)),
      bodyHtml: html.slice(tableIdx),
    };
  }

  if (firstPMatch && firstPMatch.index !== undefined) {
    const afterFirstP = html.slice(firstPMatch.index + firstPMatch[0].length);
    if (stripTagsToText(afterFirstP).length > 0) {
      return {
        promptText: stripTagsToText(firstPMatch[1]),
        bodyHtml: afterFirstP,
      };
    }
  }

  return {
    promptText: stripTagsToText(html),
    bodyHtml: html,
  };
}

function extractInlineMarkerDigits(bodyHtml: string): number[] | null {
  const textOnly = bodyHtml.replace(/<[^>]+>/g, ' ');
  // Если встречаются двузначные номера вроде (10), не включаем однозначный режим
  if (/\(\s*\d{2,}\s*\)/.test(textOnly)) return null;

  const digitSet = new Set<number>();
  const matches = textOnly.matchAll(/\(\s*([1-9])\s*\)/g);
  for (const m of matches) {
    digitSet.add(Number(m[1]));
  }
  const digits = Array.from(digitSet).sort((a, b) => a - b);
  return digits.length >= 2 ? digits : null;
}

function extractDigitFromRowHtml(rowInner: string): number | null {
  if (/<table\b/i.test(rowInner)) return null;
  const cells: string[] = [];
  const cellRegex = /<(?:td|th)\b[^>]*>([\s\S]*?)<\/(?:td|th)>/gi;
  let m: RegExpExecArray | null;
  while ((m = cellRegex.exec(rowInner)) !== null) {
    cells.push(m[1]);
  }
  for (const cell of cells) {
    if (isSpacerCell(cell)) continue;
    const marker = parseMarkerCell(cell);
    if (marker && marker.digit !== null) return marker.digit;
    const text = stripTagsToText(cell);
    const leading = text.match(/^([1-9])\s*[).]\s+\S/);
    if (leading) return Number(leading[1]);
    return null;
  }
  return null;
}

function extractDigitRows(bodyHtml: string): number[] {
  const digits = new Set<number>();

  // Вариант 1: строки таблицы <tr>
  const rowMatches = bodyHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi);
  for (const rm of rowMatches) {
    const d = extractDigitFromRowHtml(rm[1]);
    if (d !== null) digits.add(d);
  }
  if (digits.size >= 2) {
    return Array.from(digits).sort((a, b) => a - b);
  }

  // Вариант 2: нумерованные абзацы <p> / <li> / <div>
  digits.clear();
  const blockMatches = bodyHtml.matchAll(/<(?:p|li|div)\b[^>]*>([\s\S]*?)<\/(?:p|li|div)>/gi);
  for (const bm of blockMatches) {
    if (/<(?:table|tr|p|li|div)\b/i.test(bm[1])) continue;
    const text = stripTagsToText(bm[1]);
    const leading = text.match(/^([1-9])\s*[).]\s+\S/);
    if (leading) digits.add(Number(leading[1]));
  }
  return digits.size >= 2 ? Array.from(digits).sort((a, b) => a - b) : [];
}

function isValidWordListLabel(rawLabel: string): { label: string; answerValue: string } | null {
  const label = decodeBasicEntities(rawLabel).replace(/\s+/g, ' ').trim();
  if (!label || label.length > 42) return null;
  // Исключаем слова с пропусками (№9–12 старого формата) и скобками с прописными буквами (№13–14)
  if (/\.\.|…/.test(label)) return null;
  if (/\([А-ЯЁ\s-]+\)/.test(label)) return null;
  if (/[.?!:;]/.test(label)) return null;

  const answerValue = normalizeWordOptionValue(label);
  if (!answerValue || answerValue.length < 2) return null;
  if (!/^[а-яё-]+(?:\s+[а-яё-]+){0,2}$/u.test(answerValue)) return null;

  return { label, answerValue };
}

function extractWordListOptions(bodyHtml: string): WordListOption[] {
  const candidates: string[] = [];

  // Вариант 1: строки таблицы <tr> (типично для ЕГЭ №4 «Выпишите это слово»)
  if (/<table\b/i.test(bodyHtml)) {
    const rowMatches = bodyHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi);
    for (const rm of rowMatches) {
      if (/<table\b/i.test(rm[1])) continue;
      const cellMatches = [...rm[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)];
      const contentCells = cellMatches
        .map((cm) => cm[1])
        .filter((inner) => !isSpacerCell(inner) && !parseMarkerCell(inner));
      if (contentCells.length !== 1) return [];
      candidates.push(stripTagsToText(contentCells[0]));
    }
  } else {
    // Вариант 2: список абзацев <p> (например, ЕГЭ №26 со списком вводных/союзов)
    const pMatches = [...bodyHtml.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)];
    for (const pm of pMatches) {
      const text = stripTagsToText(pm[1]);
      if (text) candidates.push(text);
    }
  }

  if (candidates.length < 2 || candidates.length > 9) return [];

  const parsed: WordListOption[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < candidates.length; i++) {
    const valid = isValidWordListLabel(candidates[i]);
    if (!valid) return [];
    if (seen.has(valid.answerValue)) return [];
    seen.add(valid.answerValue);
    parsed.push({
      index: i,
      label: valid.label,
      answerValue: valid.answerValue,
    });
  }

  return parsed;
}

/**
 * Определяет интерактивный режим быстрого выбора ответа для задания ФИПИ.
 * Исключает задания с уже встроенными виджетами ФИПИ (`choice` с options, `matching`) и сочинение №27.
 */
export function detectInteractiveMode(task: InteractiveTaskInput | null | undefined): InteractiveAnalysis {
  if (!task || !task.html) return EMPTY_ANALYSIS;
  if (task.answerType === 'extended' || task.egeNumber === 27) return EMPTY_ANALYSIS;
  if (task.answerType === 'matching' || (task.matchingSlots && task.matchingSlots.length > 0)) {
    return EMPTY_ANALYSIS;
  }
  if (task.answerType === 'choice' && task.options && task.options.length > 0) {
    return EMPTY_ANALYSIS;
  }

  const { promptText, bodyHtml } = extractPromptAndBody(task.html);
  const promptLower = promptText.toLocaleLowerCase('ru-RU');

  // 1. Режим inline_markers: встроенные позиции (1), (2), (3)... в тексте (№15, №17–21)
  const isInlineMarkerPrompt =
    /укажите\s+(?:все\s+)?цифр/i.test(promptLower) ||
    /цифр[уыа]?[\s(–—-]*ы?\)?,?\s+на\s+месте\s+котор/i.test(promptLower) ||
    (/найдите\s+(?:все\s+)?предложени/i.test(promptLower) &&
      /(?:запишите|укажите)\s+номер/i.test(promptLower));

  if (isInlineMarkerPrompt) {
    const inlineDigits = extractInlineMarkerDigits(bodyHtml);
    if (inlineDigits && inlineDigits.length >= 2) {
      const isSentencePick = /найдите\s+(?:все\s+)?предложени/i.test(promptLower);
      return {
        mode: 'inline_markers',
        digits: inlineDigits,
        words: [],
        hint: isSentencePick
          ? 'Нажимайте на номера (1), (2)... прямо в тексте — ответ соберётся сам'
          : 'Нажимайте на цифры (1), (2)... прямо в тексте — ответ соберётся сам',
      };
    }
  }

  // 2. Режим digit_rows: нумерованные строки 1), 2), 3)... или 1., 2.... когда нужны цифры
  const isTransformPrompt =
    /(?:исправьте|пароним|образовании\s+форм|вставив\s+пропущенн|на\s+месте\s+пропуска\s+пишется|раскройте\s+скобки|заменив\s+неверно|исключив\s+лишнее|запишите\s+(?:подобранное\s+)?слово|выпишите\s+(?:это\s+)?слово|запишите\s+слово\s+правильно)/i.test(
      promptLower
    );

  const isDigitRowsPrompt =
    /укажите\s+(?:все\s+|два\s+)?(?:вариант|номер|предложени|цифр)/i.test(promptLower) ||
    /запишите\s+номер[а(]?\s+(?:ответ|эт|выбран|предложени)/i.test(promptLower) ||
    /какие\s+из\s+(?:высказывани|перечисленных|утверждени)/i.test(promptLower) ||
    /найдите\s+(?:все\s+)?предложени/i.test(promptLower) ||
    /выпишите\s+цифр/i.test(promptLower);

  if (isDigitRowsPrompt && !isTransformPrompt) {
    const rowDigits = extractDigitRows(bodyHtml);
    if (rowDigits.length >= 2) {
      return {
        mode: 'digit_rows',
        digits: rowDigits,
        words: [],
        hint: 'Нажимайте на строки выше — цифры соберутся сами',
      };
    }
  }

  // 3. Режим word_list: выбор одного слова из списка (например, ЕГЭ №4 «Выпишите это слово»)
  const isWordTransformPrompt =
    /(?:исправьте|пароним|образовании\s+форм|вставив\s+пропущенн|на\s+месте\s+пропуска\s+пишется|раскройте\s+скобки|заменив\s+неверно|исключив\s+лишнее|из\s+предложений\s+\d)/i.test(
      promptLower
    );
  const isWordListPrompt = /(?:выпишите|запишите)\s+это\s+слово/i.test(promptLower);

  if (isWordListPrompt && !isWordTransformPrompt) {
    const words = extractWordListOptions(bodyHtml);
    if (words.length >= 2) {
      return {
        mode: 'word_list',
        digits: [],
        words,
        hint: 'Нажмите прямо на нужное слово выше',
      };
    }
  }

  return EMPTY_ANALYSIS;
}

/**
 * Определяет, нужно ли показывать резервную панель цифр под условием задания.
 * Не отображается, если цели уже кликабельны прямо в HTML (`word_list`, `digit_rows`, `inline_markers`)
 * или если у задания есть встроенные карточки вариантов (`hasNativeOptions`).
 */
export function shouldRenderFallbackDigitBar(
  analysis: InteractiveAnalysis,
  hasNativeOptions: boolean,
  fallbackDigits?: number[]
): boolean {
  if (analysis.mode !== 'none' || hasNativeOptions) {
    return false;
  }
  return Boolean(fallbackDigits && fallbackDigits.length > 0);
}

function replaceInlineMarkersInHtml(
  html: string,
  digits: number[],
  selectedDigits: Set<number>
): string {
  const allowed = new Set(digits);
  // Не трогаем первый абзац с формулировкой задания, если есть последующие абзацы
  const firstP = html.match(/<p\b[^>]*>[\s\S]*?<\/p>/i);
  let prefix = '';
  let target = html;
  if (firstP && firstP.index !== undefined) {
    const splitAt = firstP.index + firstP[0].length;
    if (stripTagsToText(html.slice(splitAt)).length > 0) {
      prefix = html.slice(0, splitAt);
      target = html.slice(splitAt);
    }
  }

  // Разбиваем на HTML-теги и текстовые фрагменты, заменяя (N) только в тексте
  const enhanced = target
    .split(/(<[^>]+>)/g)
    .map((part) => {
      if (part.startsWith('<')) return part;
      return part.replace(/\(\s*([1-9])\s*\)/g, (full, dStr: string) => {
        const d = Number(dStr);
        if (!allowed.has(d)) return full;
        const active = selectedDigits.has(d);
        return `<button type="button" class="fipi-inline-marker${active ? ' is-selected' : ''}" data-fipi-digit="${d}" aria-pressed="${active ? 'true' : 'false'}" aria-label="Выбрать цифру ${d}">(${d})</button>`;
      });
    })
    .join('');

  return prefix + enhanced;
}

function decorateDigitRowsInHtml(
  html: string,
  digits: number[],
  selectedDigits: Set<number>
): string {
  const allowed = new Set(digits);
  let matchedRows = 0;

  // Вариант 1: строки таблицы <tr>
  const withTableRows = html.replace(
    /<tr\b([^>]*)>([\s\S]*?)<\/tr>/gi,
    (full, attrs: string, inner: string) => {
      const d = extractDigitFromRowHtml(inner);
      if (d === null || !allowed.has(d)) return full;
      matchedRows += 1;
      const active = selectedDigits.has(d);
      const nextAttrs = addClassToAttrs(
        attrs,
        active ? 'fipi-interactive-row is-selected' : 'fipi-interactive-row'
      );
      return `<tr${nextAttrs} data-fipi-digit="${d}" role="button" tabindex="0" aria-pressed="${active ? 'true' : 'false'}">${inner}</tr>`;
    }
  );

  if (matchedRows >= 2) return withTableRows;

  // Вариант 2: нумерованные абзацы <p> / <li> / <div>
  return html.replace(
    /<(p|li|div)\b([^>]*)>([\s\S]*?)<\/\1>/gi,
    (full, tag: string, attrs: string, inner: string) => {
      if (/<(?:table|tr|p|li|div)\b/i.test(inner)) return full;
      const text = stripTagsToText(inner);
      const leading = text.match(/^([1-9])\s*[).]\s+\S/);
      if (!leading) return full;
      const d = Number(leading[1]);
      if (!allowed.has(d)) return full;
      const active = selectedDigits.has(d);
      const nextAttrs = addClassToAttrs(
        attrs,
        active ? 'fipi-interactive-row fipi-interactive-block is-selected' : 'fipi-interactive-row fipi-interactive-block'
      );
      return `<${tag}${nextAttrs} data-fipi-digit="${d}" role="button" tabindex="0" aria-pressed="${active ? 'true' : 'false'}">${inner}</${tag}>`;
    }
  );
}

function decorateWordListInHtml(
  html: string,
  words: WordListOption[],
  selectedWord: string
): string {
  const wordByNormalized = new Map(words.map((w) => [w.answerValue, w]));
  let matchedRows = 0;

  // Вариант 1: строки таблицы <tr> (ЕГЭ №4)
  const withTableRows = html.replace(
    /<tr\b([^>]*)>([\s\S]*?)<\/tr>/gi,
    (full, attrs: string, inner: string) => {
      if (/<table\b/i.test(inner)) return full;
      const cellMatches = [...inner.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)];
      const contentCells = cellMatches
        .map((cm) => cm[1])
        .filter((cellInner) => !isSpacerCell(cellInner) && !parseMarkerCell(cellInner));
      if (contentCells.length !== 1) return full;
      const normalized = normalizeWordOptionValue(stripTagsToText(contentCells[0]));
      const opt = wordByNormalized.get(normalized);
      if (!opt) return full;
      matchedRows += 1;
      const active = selectedWord === opt.answerValue;
      const nextAttrs = addClassToAttrs(
        attrs,
        active
          ? 'fipi-interactive-row fipi-word-row is-selected'
          : 'fipi-interactive-row fipi-word-row'
      );
      return `<tr${nextAttrs} data-fipi-word="${escapeHtmlAttr(opt.answerValue)}" role="button" tabindex="0" aria-pressed="${active ? 'true' : 'false'}">${inner}</tr>`;
    }
  );

  if (matchedRows >= 2) return withTableRows;

  // Вариант 2: список абзацев <p> (после первого абзаца-формулировки)
  const firstP = html.match(/<p\b[^>]*>[\s\S]*?<\/p>/i);
  const splitAt = firstP && firstP.index !== undefined ? firstP.index + firstP[0].length : 0;
  const prefix = html.slice(0, splitAt);
  const rest = html.slice(splitAt);

  const enhancedRest = rest.replace(
    /<p\b([^>]*)>([\s\S]*?)<\/p>/gi,
    (full, attrs: string, inner: string) => {
      const normalized = normalizeWordOptionValue(stripTagsToText(inner));
      const opt = wordByNormalized.get(normalized);
      if (!opt) return full;
      const active = selectedWord === opt.answerValue;
      const nextAttrs = addClassToAttrs(
        attrs,
        active
          ? 'fipi-interactive-row fipi-interactive-block fipi-word-row is-selected'
          : 'fipi-interactive-row fipi-interactive-block fipi-word-row'
      );
      return `<p${nextAttrs} data-fipi-word="${escapeHtmlAttr(opt.answerValue)}" role="button" tabindex="0" aria-pressed="${active ? 'true' : 'false'}">${inner}</p>`;
    }
  );

  return prefix + enhancedRest;
}

/**
 * Подготавливает HTML задания ФИПИ к рендеру:
 * 1) подставляет пути к локальным ассетам;
 * 2) нормализует таблицы для мобильного экрана (Deliverable 2);
 * 3) добавляет интерактивные маркеры/строки при активном режиме быстрого ответа (Deliverable 1).
 */
export function enhanceTaskHtml(
  rawHtml: string,
  analysis: InteractiveAnalysis = EMPTY_ANALYSIS,
  selectedAnswer = '',
  resolveAsset?: (src: string) => string
): string {
  if (!rawHtml) return '';

  const withAssets = resolveAsset
    ? rawHtml.replace(/src="(fipi-assets\/[^"]+)"/g, (_m, p1: string) => {
        return `src="${resolveAsset(p1)}"`;
      })
    : rawHtml;

  let html = normalizeFipiTableHtml(withAssets);

  if (analysis.mode === 'inline_markers' && analysis.digits.length >= 2) {
    const selectedDigits = parseSelectedDigits(selectedAnswer, analysis.digits);
    html = replaceInlineMarkersInHtml(html, analysis.digits, selectedDigits);
  } else if (analysis.mode === 'digit_rows' && analysis.digits.length >= 2) {
    const selectedDigits = parseSelectedDigits(selectedAnswer, analysis.digits);
    html = decorateDigitRowsInHtml(html, analysis.digits, selectedDigits);
  } else if (analysis.mode === 'word_list' && analysis.words.length >= 2) {
    const selectedWord = normalizeWordOptionValue(selectedAnswer);
    html = decorateWordListInHtml(html, analysis.words, selectedWord);
  }

  return html;
}
