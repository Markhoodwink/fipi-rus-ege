/**
 * Нормализация ответов для ЕГЭ по русскому языку и кодирование в формат ФИПИ (solve.php).
 */

/**
 * Приводит пользовательский ответ к каноническому виду для сравнения и кэширования.
 * @param {string} rawAnswer
 * @param {{ answerType?: string, optionCount?: number }} [taskMeta]
 */
export function normalizeUserAnswer(rawAnswer, taskMeta = {}) {
  if (rawAnswer === null || rawAnswer === undefined) return '';
  let value = String(rawAnswer).trim();
  if (!value) return '';

  const answerType = taskMeta.answerType || 'short';

  if (answerType === 'choice') {
    const optionCount = Number(taskMeta.optionCount) || 5;
    // Пользователь может ввести либо номера вариантов ("24", "2, 4", "2 4"), либо уже готовую битовую маску "01010"
    if (/^[01]+$/.test(value) && value.length === optionCount) {
      const digits = [];
      for (let i = 0; i < value.length; i++) {
        if (value[i] === '1') digits.push(String(i + 1));
      }
      return digits.join('');
    }
    const digits = Array.from(
      new Set(
        value
          .replace(/[^1-9]/g, '')
          .split('')
          .filter((d) => Number(d) >= 1 && Number(d) <= optionCount)
      )
    ).sort((a, b) => Number(a) - Number(b));
    return digits.join('');
  }

  if (answerType === 'matching') {
    // Порядок цифр важен (например, АБВГД -> 35416)
    return value.replace(/[\s,.;:-]+/g, '');
  }

  // Краткий ответ: если состоит только из цифр и разделителей (пробелы, запятые, точки с запятой, дефисы)
  if (/^[\d\s,.;-]+$/.test(value)) {
    return value.replace(/[\s,.;-]+/g, '');
  }

  // Словесный ответ ЕГЭ: нижний регистр, убираем лишние пробелы и знаки препинания по краям
  value = value
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/^[\s.,;:!?«»"'()]+|[\s.,;:!?«»"'()]+$/g, '')
    .replace(/\s+/g, '');

  return value;
}

/**
 * Преобразует пользовательский ответ в строку `answer`, которую ожидает ФИПИ `solve.php`.
 * @param {string} rawAnswer
 * @param {{ answerType?: string, fipiCheckPayload?: { mode?: string, optionCount?: number } }} task
 */
export function encodeAnswerForFipi(rawAnswer, task) {
  const payload = task?.fipiCheckPayload || {};
  const mode = payload.mode || task?.answerType || 'short';

  if (mode === 'choice') {
    const optionCount = Number(payload.optionCount) || 5;
    const trimmed = String(rawAnswer || '').trim();
    if (/^[01]+$/.test(trimmed) && trimmed.length === optionCount) {
      return trimmed;
    }
    const selected = new Set(
      trimmed
        .replace(/[^1-9]/g, '')
        .split('')
        .map(Number)
    );
    let bitmask = '';
    for (let i = 1; i <= optionCount; i++) {
      bitmask += selected.has(i) ? '1' : '0';
    }
    return bitmask;
  }

  if (mode === 'matching') {
    return String(rawAnswer || '').replace(/[\s,.;:-]+/g, '');
  }

  // Для краткого текстового ответа ФИПИ принимает и регистр, и исходную строку без лишних пробелов
  const cleaned = String(rawAnswer || '').trim();
  if (/^[\d\s,.;-]+$/.test(cleaned)) {
    return cleaned.replace(/[\s,.;-]+/g, '');
  }
  return cleaned;
}

/**
 * Преобразует нормализованный ответ в человекочитаемый вид для показа пользователю.
 */
export function formatDisplayAnswer(normalized, answerType = 'short') {
  if (!normalized) return '';
  if (answerType === 'choice') {
    return normalized.split('').join(', ');
  }
  return normalized;
}
