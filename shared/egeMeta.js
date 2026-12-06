export const FIPI_PROJ_ID = 'AF0ED3F2557F8FFC4C06F80B6803FD26';
export const FIPI_BANK_URL = `https://ege.fipi.ru/bank/index.php?proj=${FIPI_PROJ_ID}`;

/**
 * Справочник заданий ЕГЭ по русскому языку (спецификация ФИПИ 2025/2026, макс. 50 первичных баллов)
 */
export const EGE_TASKS_META = [
  {
    number: 1,
    shortTitle: 'Средства связи (микротекст)',
    fullTitle: 'Самостоятельный подбор средства связи предложений в тексте',
    section: 'text',
    maxScore: 1,
    answerFormat: 'слово или сочетание слов',
    answerHint: 'Запишите подобранное слово (или сочетание слов) без пробелов, как в бланке ЕГЭ.',
  },
  {
    number: 2,
    shortTitle: 'Лексическое значение слова',
    fullTitle: 'Определение лексического значения многозначного слова в контексте',
    section: 'text',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Выберите верные варианты ответа или введите их номера без пробелов.',
  },
  {
    number: 3,
    shortTitle: 'Стилистический анализ текста',
    fullTitle: 'Стилистический и смысловой анализ фрагмента текста',
    section: 'text',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Выберите верные характеристики текста или введите их номера.',
  },
  {
    number: 4,
    shortTitle: 'Ударения (орфоэпия)',
    fullTitle: 'Орфоэпические нормы: постановка ударения',
    section: 'norms',
    maxScore: 1,
    answerFormat: 'цифры или слово',
    answerHint: 'Укажите номера верных ответов или выпишите слово согласно условию задания.',
  },
  {
    number: 5,
    shortTitle: 'Паронимы',
    fullTitle: 'Лексические нормы: употребление паронимов',
    section: 'norms',
    maxScore: 1,
    answerFormat: 'слово',
    answerHint: 'Запишите подобранный пароним в нужной грамматической форме.',
  },
  {
    number: 6,
    shortTitle: 'Лексическая ошибка',
    fullTitle: 'Редактирование предложения: исключение или замена слова',
    section: 'norms',
    maxScore: 1,
    answerFormat: 'слово',
    answerHint: 'Выпишите лишнее или исправленное слово в соответствии с формулировкой.',
  },
  {
    number: 7,
    shortTitle: 'Морфологические нормы',
    fullTitle: 'Образование грамматических форм различных частей речи',
    section: 'norms',
    maxScore: 1,
    answerFormat: 'слово',
    answerHint: 'Запишите исправленную форму слова.',
  },
  {
    number: 8,
    shortTitle: 'Грамматические ошибки',
    fullTitle: 'Синтаксические нормы: соответствие ошибок и предложений',
    section: 'norms',
    maxScore: 2,
    answerFormat: '5 цифр (А–Д)',
    answerHint: 'Запишите последовательность из пяти цифр без пробелов и запятых.',
  },
  {
    number: 9,
    shortTitle: 'Правописание корней',
    fullTitle: 'Правописание безударных гласных и согласных в корне слова',
    section: 'orthography',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Выберите ряды с одной и той же пропущенной буквой.',
  },
  {
    number: 10,
    shortTitle: 'Правописание приставок',
    fullTitle: 'Правописание приставок, Ъ и Ь, И/Ы после приставок',
    section: 'orthography',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Выберите ряды, в которых во всех словах пропущена одна и та же буква.',
  },
  {
    number: 11,
    shortTitle: 'Правописание суффиксов',
    fullTitle: 'Правописание суффиксов различных частей речи (кроме -Н-/-НН-)',
    section: 'orthography',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Выберите ряды, где во всех словах пропущена одна и та же буква.',
  },
  {
    number: 12,
    shortTitle: 'Окончания глаголов и причастия',
    fullTitle: 'Правописание личных окончаний глаголов и суффиксов причастий',
    section: 'orthography',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Выберите ряды с одной и той же пропущенной буквой.',
  },
  {
    number: 13,
    shortTitle: 'Правописание НЕ и НИ',
    fullTitle: 'Слитное и раздельное написание НЕ и НИ со словами разных частей речи',
    section: 'orthography',
    maxScore: 1,
    answerFormat: 'цифры или слово',
    answerHint: 'Укажите номера ответов или выпишите слово слитно/раздельно по условию.',
  },
  {
    number: 14,
    shortTitle: 'Слитное, дефисное, раздельное',
    fullTitle: 'Слитное, дефисное и раздельное написание слов',
    section: 'orthography',
    maxScore: 1,
    answerFormat: 'цифры или слова',
    answerHint: 'Укажите номера верных предложений или выпишите слова без пробелов.',
  },
  {
    number: 15,
    shortTitle: 'Правописание -Н- и -НН-',
    fullTitle: 'Правописание -Н- и -НН- в прилагательных, причастиях и наречиях',
    section: 'orthography',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Запишите цифры без пробелов и запятых.',
  },
  {
    number: 16,
    shortTitle: 'Запятые в ССП и при ОЧП',
    fullTitle: 'Знаки препинания в простом осложнённом и сложносочинённом предложении',
    section: 'punctuation',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Выберите предложения, в которых нужно поставить одну запятую.',
  },
  {
    number: 17,
    shortTitle: 'Обособленные члены',
    fullTitle: 'Знаки препинания при причастных и деепричастных оборотах',
    section: 'punctuation',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Запишите цифры, на месте которых должны стоять запятые.',
  },
  {
    number: 18,
    shortTitle: 'Вводные слова и обращения',
    fullTitle: 'Знаки препинания при словах, грамматически не связанных с членами предложения',
    section: 'punctuation',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Запишите цифры, на месте которых должны стоять запятые.',
  },
  {
    number: 19,
    shortTitle: 'Знаки в СПП',
    fullTitle: 'Знаки препинания в сложноподчинённом предложении',
    section: 'punctuation',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Запишите цифры, на месте которых должны стоять запятые.',
  },
  {
    number: 20,
    shortTitle: 'Разные виды связи',
    fullTitle: 'Знаки препинания в сложном предложении с разными видами связи',
    section: 'punctuation',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Запишите цифры, на месте которых должны стоять запятые.',
  },
  {
    number: 21,
    shortTitle: 'Пунктуационный анализ',
    fullTitle: 'Пунктуационный анализ текста (одно правило пунктуации)',
    section: 'punctuation',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Запишите номера предложений в порядке возрастания без пробелов.',
  },
  {
    number: 22,
    shortTitle: 'Средства выразительности',
    fullTitle: 'Изобразительно-выразительные средства языка (соответствие)',
    section: 'text',
    maxScore: 2,
    answerFormat: 'цифры (соответствие)',
    answerHint: 'Установите соответствие и запишите последовательность цифр.',
  },
  {
    number: 23,
    shortTitle: 'Содержание текста',
    fullTitle: 'Смысловая и композиционная целостность текста (соответствие содержанию)',
    section: 'text',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Выберите верные (или ошибочные, по условию) высказывания.',
  },
  {
    number: 24,
    shortTitle: 'Типы речи',
    fullTitle: 'Функционально-смысловые типы речи (повествование, описание, рассуждение)',
    section: 'text',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Выберите верные (или ошибочные, по условию) утверждения о типах речи.',
  },
  {
    number: 25,
    shortTitle: 'Лексический анализ текста',
    fullTitle: 'Поиск синонимов, антонимов, фразеологизмов и слов с заданным значением',
    section: 'text',
    maxScore: 1,
    answerFormat: 'слово или словосочетание',
    answerHint: 'Выпишите слово (или фразеологизм) из указанного диапазона предложений.',
  },
  {
    number: 26,
    shortTitle: 'Связь предложений в тексте',
    fullTitle: 'Средства связи предложений в прочитанном тексте',
    section: 'text',
    maxScore: 1,
    answerFormat: 'цифры',
    answerHint: 'Запишите номер (или номера) предложений без пробелов и запятых.',
  },
  {
    number: 27,
    shortTitle: 'Сочинение (часть 2)',
    fullTitle: 'Сочинение-рассуждение по проблеме исходного текста',
    section: 'essay',
    maxScore: 22,
    answerFormat: 'развёрнутый ответ',
    answerHint: 'Выполните задание письменно и оцените работу по критериям К1–К10.',
  },
];

export const EGE_META_BY_NUMBER = Object.fromEntries(
  EGE_TASKS_META.map((item) => [item.number, item])
);

export const EGE_PRESET_GROUPS = [
  { id: 'orthography', label: 'Орфография (9–15)', numbers: [9, 10, 11, 12, 13, 14, 15] },
  { id: 'punctuation', label: 'Пунктуация (16–21)', numbers: [16, 17, 18, 19, 20, 21] },
  { id: 'norms', label: 'Нормы речи (4–8)', numbers: [4, 5, 6, 7, 8] },
  { id: 'text', label: 'Работа с текстом (1–3, 22–26)', numbers: [1, 2, 3, 22, 23, 24, 25, 26] },
  { id: 'essay', label: 'Сочинение (27)', numbers: [27] },
];

export const ESSAY_CHECKLIST = [
  { code: 'К1', title: 'Отражение позиции автора (рассказчика) по указанной проблеме', max: 1 },
  { code: 'К2', title: 'Комментарий к позиции автора: 2 примера-иллюстрации, пояснения и смысловая связь', max: 3 },
  { code: 'К3', title: 'Собственное отношение к позиции автора и обоснование примером', max: 2 },
  { code: 'К4', title: 'Фактическая точность речи', max: 1 },
  { code: 'К5', title: 'Логичность речи', max: 2 },
  { code: 'К6', title: 'Соблюдение этических норм', max: 1 },
  { code: 'К7', title: 'Соблюдение орфографических норм', max: 3 },
  { code: 'К8', title: 'Соблюдение пунктуационных норм', max: 3 },
  { code: 'К9', title: 'Соблюдение грамматических норм', max: 3 },
  { code: 'К10', title: 'Соблюдение речевых норм', max: 3 },
];

/**
 * Ориентировочная шкала перевода первичных баллов ЕГЭ по русскому языку (0–50)
 * в тестовые (0–100) по официальной шкале ФИПИ 2025/2026.
 */
export const PRIMARY_TO_TEST_SCORE = [
  0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 32, 34, 36, 38, 40, 42, 43, 45, 46, 48, 49, 51, 52, 54,
  55, 57, 58, 60, 61, 63, 64, 66, 67, 69, 70, 72, 73, 75, 77, 78, 81, 83, 86, 89, 91, 94, 97, 97,
  100, 100,
];

export function primaryToTestScore(primary) {
  const safe = Number.isFinite(primary) ? Math.round(primary) : 0;
  const clamped = Math.max(0, Math.min(PRIMARY_TO_TEST_SCORE.length - 1, safe));
  return PRIMARY_TO_TEST_SCORE[clamped] ?? 0;
}
