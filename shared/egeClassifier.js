import { EGE_META_BY_NUMBER } from './egeMeta.js';

/**
 * Детерминированный классификатор заданий открытого банка ФИПИ ЕГЭ по русскому языку (№1–27).
 * Настроен по реальным кодам КЭС ФИПИ 2025/2026 и устойчивым формулировкам КИМ ЕГЭ.
 *
 * @param {{
 *   plainText: string,
 *   kesCodes?: string[],
 *   themes?: string[],
 *   answerType?: string,
 *   hasSourceText?: boolean,
 *   hint?: string
 * }} input
 * @returns {{ egeNumber: number | null, egeTitle: string | null, confidence: 'high' | 'medium' | 'low' }}
 */
export function classifyEgeTask(input) {
  const text = (input.plainText || '').replace(/\s+/g, ' ').trim();
  const lower = text.toLowerCase();
  const codes = (input.kesCodes || []).map((c) => String(c).trim().replace(/\.$/, ''));
  const kesJoined = (input.themes || []).join(' ').toLowerCase();
  const answerType = input.answerType || 'short';
  const hasCode = (prefix) => codes.some((c) => c === prefix || c.startsWith(`${prefix}.`));

  const result = (num, confidence = 'high') => ({
    egeNumber: num,
    egeTitle: num ? EGE_META_BY_NUMBER[num]?.shortTitle || null : null,
    confidence,
  });

  // --- №27: Сочинение (развёрнутый ответ) ---
  if (
    answerType === 'extended' ||
    /напишите сочинение(?:-рассуждение)?\s+по\s+прочитанному\s+тексту/i.test(text) ||
    /сформулируйте\s+одну\s+из\s+проблем,\s+поставленных\s+автором\s+текста/i.test(text) ||
    /прокомментируйте\s+сформулированную\s+проблему/i.test(text)
  ) {
    return result(27, 'high');
  }

  // --- №1: Самостоятельный подбор средства связи (микротекст, в т.ч. формат ФИПИ с выбором из списка) ---
  if (
    /самостоятельно\s+подберите[\s\S]{0,140}на\s+месте\s+пропуска/i.test(text) ||
    /самостоятельно\s+подберите\s+(?:подчинительный|сочинительный|противительный|уступительный|причинный|производный|указательное|относительное|определительное|личное|притяжательное|вводн|нареч|частиц|предлог|союз|местоимен|союзное\s+слово)/i.test(
      text
    ) ||
    /какое\s+из\s+привед[её]нных\s+ниже\s+слов[\s\S]{0,80}на\s+месте\s+пропуска/i.test(text)
  ) {
    return result(1, 'high');
  }

  // --- №2: Лексическое значение слова в тексте ---
  if (
    /лексическое\s+значение\s+(?:выделенного\s+)?слова\s+соответствует\s+его\s+значению\s+в\s+(?:данном\s+)?тексте/i.test(
      text
    ) ||
    /определите\s+значение,\s+в\s+котором\s+(?:это\s+)?слово\s+употреблено\s+в\s+тексте/i.test(text) ||
    /в\s+тексте\s+выделено\s+(?:пять\s+)?слов[\s\S]{0,120}лексическ/i.test(text)
  ) {
    return result(2, 'high');
  }

  // --- №3: Стилистический анализ текста ---
  if (
    /даны\s+верные\s+характеристики\s+фрагмента\s+текста/i.test(text) ||
    /укажите\s+варианты\s+ответов,\s+в\s+которых\s+даны\s+верные\s+характеристики/i.test(text)
  ) {
    return result(3, 'high');
  }

  // --- Безошибочные формулировки №16 и №21 проверяем ДО №22 и любых широких КЭС ---
  // №16: Одна запятая (ОЧП + ССП) — официальная формулировка КИМ всегда имеет приоритет над КЭС 3.8.1 и словами в вариантах ответа
  if (
    /нужно\s+поставить\s+одну\s+запятую/i.test(lower) ||
    /ставится\s+одна\s+запятая/i.test(lower)
  ) {
    return result(16, 'high');
  }

  // №21: Пунктуационный анализ (одно правило пунктуации — тире / двоеточие / запятая)
  if (
    /(?:тире|двоеточие|запятая|запятые)\s+став(?:ится|ятся)\s+в\s+соответствии\s+с\s+одним\s+и\s+тем\s+же\s+правилом/i.test(
      text
    ) ||
    /одним\s+и\s+тем\s+же\s+правилом\s+пунктуации/i.test(lower)
  ) {
    return result(21, 'high');
  }

  // --- №22: Изобразительно-выразительные средства языка (проверяем ДО №4, т.к. КЭС 3.2.2 — фонетика выразительности!) ---
  if (
    /соответствие\s+между\s+предложениями\s+и\s+названиями\s+изобразительно-выразительных\s+средств/i.test(
      text
    ) ||
    /изобразительно-выразительн(?:ых|ые)\s+средств/i.test(text) ||
    /прочитайте\s+фрагмент\s+рецензии/i.test(text) ||
    /список\s+терминов/i.test(lower) ||
    (answerType === 'matching' && /средств[а]?\s+выразительности/i.test(lower)) ||
    (hasCode('3.2.2') && (hasCode('3.3.2') || hasCode('3.6.2'))) ||
    (hasCode('3.3.2') && hasCode('3.6.2'))
  ) {
    return result(22, 'high');
  }

  // --- №4: Орфоэпические нормы (ударения) — КЭС 3.2.3 ---
  if (
    /ударн(?:ый|ого)\s+гласн/i.test(text) ||
    /постановке\s+ударения/i.test(text) ||
    hasCode('3.2.3')
  ) {
    return result(4, 'high');
  }

  // --- №5: Паронимы ---
  if (/пароним/i.test(lower)) {
    return result(5, 'high');
  }

  // --- №6: Лексическая ошибка (исключить или заменить слово) ---
  if (
    /отредактируйте\s+предложение:\s+исправьте\s+лексическую\s+ошибку/i.test(text) ||
    /исключив\s+лишнее\s+слово/i.test(text) ||
    /заменив\s+неверно\s+употребл[её]нное\s+слово/i.test(text)
  ) {
    return result(6, 'high');
  }

  // --- №7: Морфологические нормы (КЭС 3.5.2–3.5.6) ---
  if (
    /допущена\s+ошибка\s+в\s+образовании\s+формы\s+слова/i.test(text) ||
    hasCode('3.5.2') ||
    hasCode('3.5.3') ||
    hasCode('3.5.4') ||
    hasCode('3.5.5') ||
    hasCode('3.5.6')
  ) {
    return result(7, 'high');
  }

  // --- №8: Грамматические ошибки (соответствие, КЭС 3.6.3–3.6.7) ---
  if (
    /установите\s+соответствие\s+между\s+грамматическими\s+ошибками\s+и\s+предложениями/i.test(
      text
    ) ||
    /грамматические\s+ошибки/i.test(lower) ||
    hasCode('3.6.3') ||
    hasCode('3.6.4') ||
    hasCode('3.6.5') ||
    hasCode('3.6.6') ||
    hasCode('3.6.7')
  ) {
    return result(8, 'high');
  }

  // --- №23: Смысловое содержание текста (в т.ч. главная информация текста) ---
  if (
    /высказываний\s+(?:не\s+)?соответству(?:ют|ет)\s+содержанию\s+текста/i.test(text) ||
    /соответству(?:ют|ет)\s+содержанию\s+текста/i.test(text) ||
    /верно\s+передана\s+главная\s+информация/i.test(lower)
  ) {
    return result(23, 'high');
  }

  // --- №24: Функционально-смысловые типы речи ---
  if (
    /какие\s+из\s+перечисленных\s+утверждений\s+являются\s+(?:верными|ошибочными)/i.test(text) &&
    /(?:повествовани|описани|рассуждени|представлен|содержит|противопоставлен|дополняет|следстви|причин)/i.test(
      lower
    )
  ) {
    return result(24, 'high');
  }

  // --- №26: Средства связи предложений в большом тексте ---
  if (
    (/среди\s+предложений\s+\d+[\s–—-]+\d+\s+найдите\s+тако/i.test(text) &&
      /связан[оы]?(?:\([^)]*\))?\s+с\s+предыдущим/i.test(lower)) ||
    /связан[оы]?(?:\([^)]*\))?\s+с\s+предыдущим\s+(?:при\s+помощи|с\s+помощью)/i.test(lower)
  ) {
    return result(26, 'high');
  }

  // --- №25: Лексический анализ большого текста (синонимы, антонимы, фразеологизмы) ---
  if (
    (/из\s+предложени[йя]\s+\d+/i.test(text) &&
      /(?:фразеологизм|синоним|антоним|слово\s+со\s+значением|устаревш|простореч|книжн|разговорн|диалект|эмоционально-оценоч|термин|лексическ)/i.test(
        lower
      )) ||
    /выпишите\s+(?:один\s+)?(?:фразеологизм|синоним|антоним|контекстн)/i.test(text) ||
    /найдите\s+слово\s+со\s+значением/i.test(text)
  ) {
    return result(25, 'high');
  }

  // --- ОРФОГРАФИЯ (№9–15) — точные коды КЭС ФИПИ 2025/2026 ---
  // №13: Правописание НЕ и НИ (3.7.7)
  if (
    /(?:не|ни)\s+со\s+словом\s+пишется\s+(?:слитно|раздельно)/i.test(text) ||
    /выделенное\s+слово\s+с\s+не\s+пишется/i.test(text) ||
    hasCode('3.7.7')
  ) {
    return result(13, 'high');
  }

  // №14: Слитное, дефисное, раздельное написание (3.7.9)
  if (
    /(?:оба|все)\s+выделенных?\s+слов[а]?\s+пишутся\s+(?:слитно|раздельно|через\s+дефис)/i.test(
      text
    ) ||
    /выделенные\s+слова\s+пишутся\s+(?:слитно|раздельно|через\s+дефис)/i.test(text) ||
    hasCode('3.7.9')
  ) {
    return result(14, 'high');
  }

  // №15: Правописание -Н- и -НН- (3.7.6)
  if (
    /пишется\s+(?:нн|одна\s+буква\s+н|две\s+буквы\s+н)/i.test(lower) ||
    /на\s+месте\s+которых\s+пишется\s+н+/i.test(lower) ||
    hasCode('3.7.6')
  ) {
    return result(15, 'high');
  }

  // №9: Правописание корней (3.7.2)
  if (
    hasCode('3.7.2') ||
    /безударн(?:ая|ую)\s+(?:чередующ|проверяем|непроверяем)/i.test(lower) ||
    /гласн(?:ая|ую)\s+корня/i.test(lower)
  ) {
    return result(9, 'high');
  }

  // №10: Правописание приставок, Ъ/Ь, Ы/И после приставок (3.7.3, 3.7.4)
  if (hasCode('3.7.3') || hasCode('3.7.4') || /правописание\s+пристав/i.test(kesJoined)) {
    return result(10, 'high');
  }

  // №12: Правописание окончаний глаголов и суффиксов причастий (3.7.8, часто вместе с 3.7.5)
  if (hasCode('3.7.8') || /правописание\s+окончаний/i.test(kesJoined)) {
    return result(12, 'high');
  }

  // №11: Правописание суффиксов (3.7.5 без 3.7.8)
  if (hasCode('3.7.5') || /правописание\s+суффикс/i.test(kesJoined)) {
    return result(11, 'high');
  }

  // Текстовый фоллбэк для 9–12, если нет КЭС
  if (/пропущена\s+одна\s+и\s+та\s+же\s+буква/i.test(lower)) {
    if (/пр\.\.(?:и|е)|без\.\.|раз\.\.|рас\.\.|пре\.\.|при\.\.|с\.\.ё|под\.\.ё|об\.\.я/i.test(lower)) {
      return result(10, 'medium');
    }
    if (/(?:ущ|ющ|ащ|ящ|им|ем|ом)\b|\.\.т\b|\.\.шь\b/i.test(lower)) {
      return result(12, 'medium');
    }
    if (/\.\.(?:в|ч|л|н|т|к)(?:и|е|о|а)?(?:в|н|к|ск|ец|иц|еньк|оньк)/i.test(lower)) {
      return result(11, 'medium');
    }
    return result(9, 'low');
  }

  // --- ПУНКТУАЦИЯ (№16–21) — фоллбэки по кодам КЭС ФИПИ 2025/2026 ---
  // (Явные формулировки №16 и №21 уже обработаны выше с высшим приоритетом.)
  const isDigitPlacementPunctuation =
    /укажите\s+(?:все\s+)?цифр(?:у|ы)(?:\([^)]*\))?,\s+на\s+месте\s+котор/i.test(lower);

  // №16: Одна запятая (3.8.4 без 3.8.1 и только если это НЕ задание с цифрами в скобках)
  if (hasCode('3.8.4') && !hasCode('3.8.1') && !isDigitPlacementPunctuation) {
    return result(16, 'high');
  }

  // №17: Обособленные члены предложения (3.8.5)
  if (hasCode('3.8.5') || /при\s+обособлени/i.test(kesJoined)) {
    return result(17, 'high');
  }

  // №18: Вводные конструкции, обращения, междометия (3.8.6)
  if (hasCode('3.8.6') || /вводн|обращени/i.test(kesJoined)) {
    return result(18, 'high');
  }

  // №20: Сложное предложение с разными видами связи (3.8.8)
  if (hasCode('3.8.8') || /разными\s+видами\s+связи/i.test(kesJoined)) {
    return result(20, 'high');
  }

  // №19: Сложноподчинённое предложение (3.8.7 без «одну запятую» и без 3.8.8)
  if (hasCode('3.8.7')) {
    return result(19, 'high');
  }

  // Оставшиеся коды пунктуации → №21
  if (hasCode('3.8.1') || hasCode('3.8.3') || hasCode('3.8.9')) {
    return result(21, 'medium');
  }

  // --- Фоллбэки по КЭС для текстовых/стилистических заданий ---
  if (hasCode('1.4')) {
    return result(24, 'medium');
  }
  if (hasCode('1.3') && input.hasSourceText) {
    return result(23, 'medium');
  }
  if (hasCode('1.2')) {
    return result(input.hasSourceText ? 26 : 1, 'low');
  }
  if (hasCode('2') || hasCode('2.1') || hasCode('2.2') || hasCode('2.3') || hasCode('2.4') || hasCode('2.5')) {
    return result(3, 'medium');
  }
  if (hasCode('3.3.1') || hasCode('3.3.3') || hasCode('3.3.4') || hasCode('3.3.5') || hasCode('3.3.6')) {
    if (input.hasSourceText) return result(25, 'low');
    if (/ошибк/i.test(lower)) return result(6, 'medium');
    return result(2, 'low');
  }

  return result(null, 'low');
}

/**
 * Определяет формат задания ЕГЭ №22 (изобразительно-выразительные средства языка):
 * - 'new_2027' — актуальный самостоятельный формат ЕГЭ 2025–2027 без исходного текста (А–Д -> 1–9 терминов)
 * - 'legacy_text' — старый формат ФИПИ с исходным текстом и фрагментом рецензии (А–Г + «Список терминов»)
 * - null — для заданий не под №22
 *
 * @param {{
 *   egeNumber?: number | null,
 *   hasSourceText?: boolean,
 *   sourceTextHtml?: string | null,
 *   plainText?: string,
 *   plainTextPreview?: string,
 *   html?: string
 * } | null | undefined} task
 * @returns {'new_2027' | 'legacy_text' | null}
 */
export function detectEge22Format(task) {
  if (!task || typeof task !== 'object') return null;
  if (task.egeNumber !== undefined && task.egeNumber !== 22) return null;

  const hasSourceText = Boolean(task.hasSourceText || task.sourceTextHtml);
  const rawCombined = `${task.plainText || ''} ${task.plainTextPreview || ''} ${task.html || ''}`
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const isLegacyReview =
    hasSourceText ||
    /прочитайте\s+фрагмент\s+рецензии/i.test(rawCombined) ||
    /список\s+терминов/i.test(rawCombined) ||
    /\(А\)[\s_—–-]*[\s\S]*\(Г\)/i.test(rawCombined);

  if (isLegacyReview) {
    return 'legacy_text';
  }

  const isNewStandalone =
    /установите\s+соответствие\s+между\s+предложениями/i.test(rawCombined) ||
    /изобразительно-выразительных\s+средств\s+языка/i.test(rawCombined) ||
    (/А\)/.test(rawCombined) && /Д\)/.test(rawCombined));

  if (isNewStandalone) {
    return 'new_2027';
  }

  return hasSourceText ? 'legacy_text' : 'new_2027';
}
