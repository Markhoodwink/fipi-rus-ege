export type OrthoepyCategory =
  | 'Существительные'
  | 'Прилагательные'
  | 'Глаголы'
  | 'Причастия'
  | 'Деепричастия'
  | 'Наречия';

export const ORTHOEPY_CATEGORIES: OrthoepyCategory[] = [
  'Существительные',
  'Прилагательные',
  'Глаголы',
  'Причастия',
  'Деепричастия',
  'Наречия'
];

export interface OrthoepyEntry {
  wordDisplay: string;
  wrongDisplay: string;
  normalized: string;
  category: OrthoepyCategory;
  tip?: string;
}

export const FIPI_ORTHOEPY_WORDS: OrthoepyEntry[] = [
  // === СУЩЕСТВИТЕЛЬНЫЕ ===
  {
    wordDisplay: 'аэропОрты',
    wrongDisplay: 'аэропортЫ',
    normalized: 'аэропорты',
    category: 'Существительные',
    tip: 'Как и в слове «пОрты», ударение во множественном числе остаётся на корне.'
  },
  {
    wordDisplay: 'бАнты',
    wrongDisplay: 'бантЫ',
    normalized: 'банты',
    category: 'Существительные',
    tip: 'Неподвижное ударение на основе: бАнт — бАнты — бАнтов.'
  },
  {
    wordDisplay: 'бОроду',
    wrongDisplay: 'бородУ',
    normalized: 'бороду',
    category: 'Существительные',
    tip: 'В винительном падеже ударение переходит на первый слог: держАть за бОроду.'
  },
  {
    wordDisplay: 'бухгАлтеров',
    wrongDisplay: 'бухгалтерОв',
    normalized: 'бухгалтеров',
    category: 'Существительные',
    tip: 'Ударение фиксируется на корне во всех падежах: бухгАлтер — бухгАлтеров.'
  },
  {
    wordDisplay: 'вероисповЕдание',
    wrongDisplay: 'вероисповедАние',
    normalized: 'вероисповедание',
    category: 'Существительные',
    tip: 'От глагола «исповЕдать» (ударение на Е).'
  },
  {
    wordDisplay: 'водопровОд',
    wrongDisplay: 'водопрОвод',
    normalized: 'водопровод',
    category: 'Существительные',
    tip: 'Во всех словах на -провод (кроме «электропрОвод») ударный последний слог.'
  },
  {
    wordDisplay: 'газопровОд',
    wrongDisplay: 'газопрОвод',
    normalized: 'газопровод',
    category: 'Существительные',
    tip: 'Труба, которая провОдит газ: ударение на -провОд.'
  },
  {
    wordDisplay: 'граждАнство',
    wrongDisplay: 'грАжданство',
    normalized: 'гражданство',
    category: 'Существительные',
    tip: 'Проверочное слово с тем же ударением — «гражданИн» (на второй слог корня).'
  },
  {
    wordDisplay: 'дефИс',
    wrongDisplay: 'дЕфис',
    normalized: 'дефис',
    category: 'Существительные',
    tip: 'Заимствованное слово с ударением на второй слог.'
  },
  {
    wordDisplay: 'дешевИзна',
    wrongDisplay: 'дешевизнА',
    normalized: 'дешевизна',
    category: 'Существительные',
    tip: 'Суффикс -изн- всегда ударный: дешевИзна, укорИзна.'
  },
  {
    wordDisplay: 'диспансЕр',
    wrongDisplay: 'диспАнсер',
    normalized: 'диспансер',
    category: 'Существительные',
    tip: 'Французское заимствование: ударение падает на последний слог.'
  },
  {
    wordDisplay: 'договорЁнность',
    wrongDisplay: 'договОренность',
    normalized: 'договорённость',
    category: 'Существительные',
    tip: 'Буква Ё всегда под ударением.'
  },
  {
    wordDisplay: 'докумЕнт',
    wrongDisplay: 'докУмент',
    normalized: 'документ',
    category: 'Существительные',
    tip: 'Заимствованное слово с ударением на последний слог.'
  },
  {
    wordDisplay: 'досУг',
    wrongDisplay: 'дОсуг',
    normalized: 'досуг',
    category: 'Существительные',
    tip: 'Ударение на второй слог: время досУга.'
  },
  {
    wordDisplay: 'еретИк',
    wrongDisplay: 'ерЕтик',
    normalized: 'еретик',
    category: 'Существительные',
    tip: 'Ударение на суффикс -Ик: еретИк — еретикА.'
  },
  {
    wordDisplay: 'жалюзИ',
    wrongDisplay: 'жАлюзи',
    normalized: 'жалюзи',
    category: 'Существительные',
    tip: 'Французское слово: ударение на конечное И.'
  },
  {
    wordDisplay: 'знАчимость',
    wrongDisplay: 'значИмость',
    normalized: 'значимость',
    category: 'Существительные',
    tip: 'От прилагательного «знАчимый».'
  },
  {
    wordDisplay: 'Иксы',
    wrongDisplay: 'иксЫ',
    normalized: 'иксы',
    category: 'Существительные',
    tip: 'Неподвижное ударение на первый слог: Икс — Иксы — Иксов.'
  },
  {
    wordDisplay: 'каталОг',
    wrongDisplay: 'катАлог',
    normalized: 'каталог',
    category: 'Существительные',
    tip: 'Неодушевлённые слова на -лог имеют ударение на последний слог (каталОг, монолОг).'
  },
  {
    wordDisplay: 'квартАл',
    wrongDisplay: 'квАртал',
    normalized: 'квартал',
    category: 'Существительные',
    tip: 'Ударение на второй слог в обоих значениях (улица и четверть года).'
  },
  {
    wordDisplay: 'киломЕтр',
    wrongDisplay: 'килОметр',
    normalized: 'километр',
    category: 'Существительные',
    tip: 'Как миллимЕтр, сантимЕтр — ударение на -мЕтр.'
  },
  {
    wordDisplay: 'кОнусов',
    wrongDisplay: 'конусОв',
    normalized: 'конусов',
    category: 'Существительные',
    tip: 'Неподвижное ударение на первый слог: кОнус — кОнусы — кОнусов.'
  },
  {
    wordDisplay: 'корЫсть',
    wrongDisplay: 'кОрысть',
    normalized: 'корысть',
    category: 'Существительные',
    tip: 'Ударение на второй слог, как в слове «корЫстный».'
  },
  {
    wordDisplay: 'крАны',
    wrongDisplay: 'кранЫ',
    normalized: 'краны',
    category: 'Существительные',
    tip: 'Неподвижное ударение на основе: крАн — крАны — крАнов.'
  },
  {
    wordDisplay: 'кремЕнь',
    wrongDisplay: 'крЕмень',
    normalized: 'кремень',
    category: 'Существительные',
    tip: 'Ударение на второй слог (как ремЕнь).'
  },
  {
    wordDisplay: 'кремнЯ',
    wrongDisplay: 'крЕмня',
    normalized: 'кремня',
    category: 'Существительные',
    tip: 'В косвенных падежах ударение уходит на окончание: кремЕнь — кремнЯ.'
  },
  {
    wordDisplay: 'лЕкторов',
    wrongDisplay: 'лекторОв',
    normalized: 'лекторов',
    category: 'Существительные',
    tip: 'Неподвижное ударение на первый слог: лЕктор — лЕкторы — лЕкторов.'
  },
  {
    wordDisplay: 'лОктя',
    wrongDisplay: 'локтЯ',
    normalized: 'локтя',
    category: 'Существительные',
    tip: 'В родительном падеже ед. ч. ударение остаётся на корне: лОкоть — лОктя.'
  },
  {
    wordDisplay: 'лыжнЯ',
    wrongDisplay: 'лЫжня',
    normalized: 'лыжня',
    category: 'Существительные',
    tip: 'Существительное с ударным окончанием: лыжнЯ — лыжнИ.'
  },
  {
    wordDisplay: 'мЕстностей',
    wrongDisplay: 'местностЕй',
    normalized: 'местностей',
    category: 'Существительные',
    tip: 'Ударение остаётся на первом слоге: мЕстность — мЕстностей.'
  },
  {
    wordDisplay: 'намЕрение',
    wrongDisplay: 'намерЕние',
    normalized: 'намерение',
    category: 'Существительные',
    tip: 'Проверяем однокоренным словом «мЕра».'
  },
  {
    wordDisplay: 'нарОст',
    wrongDisplay: 'нАрост',
    normalized: 'нарост',
    category: 'Существительные',
    tip: 'Ударение на корень -рост- (как «прирОст»).'
  },
  {
    wordDisplay: 'нЕдруг',
    wrongDisplay: 'недрУг',
    normalized: 'недруг',
    category: 'Существительные',
    tip: 'Враг, нЕдруг — ударение на приставку, в отличие от слова «недУг» (болезнь).'
  },
  {
    wordDisplay: 'недУг',
    wrongDisplay: 'нЕдуг',
    normalized: 'недуг',
    category: 'Существительные',
    tip: 'Болезнь, недУг — ударение на второй слог.'
  },
  {
    wordDisplay: 'некролОг',
    wrongDisplay: 'некрОлог',
    normalized: 'некролог',
    category: 'Существительные',
    tip: 'Неодушевлённое слово на -лог: ударение на последний слог.'
  },
  {
    wordDisplay: 'нЕнависть',
    wrongDisplay: 'ненавИсть',
    normalized: 'ненависть',
    category: 'Существительные',
    tip: 'Ударение на первый слог, как в «нЕнавистный» и «ненавИдеть» (будьте внимательны к разнице с глаголом!).'
  },
  {
    wordDisplay: 'нефтепровОд',
    wrongDisplay: 'нефтепрОвод',
    normalized: 'нефтепровод',
    category: 'Существительные',
    tip: 'Сложное слово на -провОд с ударным последним слогом.'
  },
  {
    wordDisplay: 'нОвости',
    wrongDisplay: 'новостИ',
    normalized: 'новости',
    category: 'Существительные',
    tip: 'В И.п. мн. ч. ударение на первом слоге: нОвость — нОвости (но: новостЕй).'
  },
  {
    wordDisplay: 'нОгтя',
    wrongDisplay: 'ногтЯ',
    normalized: 'ногтя',
    category: 'Существительные',
    tip: 'В ед. ч. ударение на первом слоге: нОготь — нОгтя (но во мн. ч.: ногтЕй).'
  },
  {
    wordDisplay: 'Отзыв',
    wrongDisplay: 'отзЫв',
    normalized: 'отзыв',
    category: 'Существительные',
    tip: 'Отзыв на книгу или отклик — Отзыв (но: отзЫв посла из страны).'
  },
  {
    wordDisplay: 'Отрочество',
    wrongDisplay: 'отрОчество',
    normalized: 'отрочество',
    category: 'Существительные',
    tip: 'От слова «Отрок» с ударением на первый слог.'
  },
  {
    wordDisplay: 'партЕр',
    wrongDisplay: 'пАртер',
    normalized: 'партер',
    category: 'Существительные',
    tip: 'Французское заимствование: ударение на второй слог.'
  },
  {
    wordDisplay: 'портфЕль',
    wrongDisplay: 'пОртфель',
    normalized: 'портфель',
    category: 'Существительные',
    tip: 'Ударение на второй слог.'
  },
  {
    wordDisplay: 'пОручни',
    wrongDisplay: 'поручнИ',
    normalized: 'поручни',
    category: 'Существительные',
    tip: 'От «под руку»: ударение на первый слог (пОручень — пОручни).'
  },
  {
    wordDisplay: 'придАное',
    wrongDisplay: 'приданОе',
    normalized: 'приданое',
    category: 'Существительные',
    tip: 'От глагола «придАть»: ударение на А.'
  },
  {
    wordDisplay: 'призЫв',
    wrongDisplay: 'прИзыв',
    normalized: 'призыв',
    category: 'Существительные',
    tip: 'Ударение на корень, как в «созЫв» и «призЫвник».'
  },
  {
    wordDisplay: 'путепровОд',
    wrongDisplay: 'путепрОвод',
    normalized: 'путепровод',
    category: 'Существительные',
    tip: 'Ударение на -провОд.'
  },
  {
    wordDisplay: 'свЁкла',
    wrongDisplay: 'свеклА',
    normalized: 'свёкла',
    category: 'Существительные',
    tip: 'Буква Ё всегда ударная: свЁкла.'
  },
  {
    wordDisplay: 'сирОты',
    wrongDisplay: 'сиротЫ',
    normalized: 'сироты',
    category: 'Существительные',
    tip: 'Во мн. ч. ударение переходит на основу: сиротА — сирОты.'
  },
  {
    wordDisplay: 'созЫв',
    wrongDisplay: 'сОзыв',
    normalized: 'созыв',
    category: 'Существительные',
    tip: 'Ударение на корень -зЫв-, как в «призЫв».'
  },
  {
    wordDisplay: 'сосредотОчение',
    wrongDisplay: 'сосредоточЕние',
    normalized: 'сосредоточение',
    category: 'Существительные',
    tip: 'От глагола «сосредотОчить».'
  },
  {
    wordDisplay: 'срЕдства',
    wrongDisplay: 'средствА',
    normalized: 'средства',
    category: 'Существительные',
    tip: 'Неподвижное ударение на корне во всех формах.'
  },
  {
    wordDisplay: 'стАтуя',
    wrongDisplay: 'статУя',
    normalized: 'статуя',
    category: 'Существительные',
    tip: 'Ударение на первый слог.'
  },
  {
    wordDisplay: 'столЯр',
    wrongDisplay: 'стОляр',
    normalized: 'столяр',
    category: 'Существительные',
    tip: 'Профессиональное название с ударным -Яр (как малЯр, доЯр).'
  },
  {
    wordDisplay: 'тамОжня',
    wrongDisplay: 'тАможня',
    normalized: 'таможня',
    category: 'Существительные',
    tip: 'Ударение на второй слог.'
  },
  {
    wordDisplay: 'тОрты',
    wrongDisplay: 'тортЫ',
    normalized: 'торты',
    category: 'Существительные',
    tip: 'Неподвижное ударение: тОрт — тОрты — тОртов.'
  },
  {
    wordDisplay: 'тУфля',
    wrongDisplay: 'туфлЯ',
    normalized: 'туфля',
    category: 'Существительные',
    tip: 'Неподвижное ударение на первый слог: тУфля — тУфли — тУфель.'
  },
  {
    wordDisplay: 'цемЕнт',
    wrongDisplay: 'цЕмент',
    normalized: 'цемент',
    category: 'Существительные',
    tip: 'Заимствованное слово с ударением на последний слог.'
  },
  {
    wordDisplay: 'цЕнтнер',
    wrongDisplay: 'центнЕр',
    normalized: 'центнер',
    category: 'Существительные',
    tip: 'Ударение на первый слог: цЕнтнер — цЕнтнера.'
  },
  {
    wordDisplay: 'цепОчка',
    wrongDisplay: 'цЕпочка',
    normalized: 'цепочка',
    category: 'Существительные',
    tip: 'Ударение на суффикс -Очк-, а не на корень.'
  },
  {
    wordDisplay: 'шАрфы',
    wrongDisplay: 'шарфЫ',
    normalized: 'шарфы',
    category: 'Существительные',
    tip: 'Неподвижное ударение на основе: шАрф — шАрфы — шАрфов.'
  },
  {
    wordDisplay: 'шофЁр',
    wrongDisplay: 'шОфер',
    normalized: 'шофёр',
    category: 'Существительные',
    tip: 'Буква Ё ударная: шофЁр — шофЁры.'
  },
  {
    wordDisplay: 'экспЕрт',
    wrongDisplay: 'Эксперт',
    normalized: 'эксперт',
    category: 'Существительные',
    tip: 'Ударение на второй слог.'
  },

  // === ПРИЛАГАТЕЛЬНЫЕ ===
  {
    wordDisplay: 'беднА',
    wrongDisplay: 'бЕдна',
    normalized: 'бедна',
    category: 'Прилагательные',
    tip: 'Краткое прилагательное ж. р. с ударением на окончание.'
  },
  {
    wordDisplay: 'близкА',
    wrongDisplay: 'блИзка',
    normalized: 'близка',
    category: 'Прилагательные',
    tip: 'Краткое прилагательное ж. р.: ударение на -А.'
  },
  {
    wordDisplay: 'вернА',
    wrongDisplay: 'вЕрна',
    normalized: 'верна',
    category: 'Прилагательные',
    tip: 'В кратких формах ж. р. ударение падает на окончание -А.'
  },
  {
    wordDisplay: 'глупА',
    wrongDisplay: 'глУпа',
    normalized: 'глупа',
    category: 'Прилагательные',
    tip: 'Краткое прилагательное ж. р.: ударение на окончание.'
  },
  {
    wordDisplay: 'грушЕвый',
    wrongDisplay: 'грУшевый',
    normalized: 'грушевый',
    category: 'Прилагательные',
    tip: 'Нормативное ударение на суффикс -Ев- (хотя в разговорной речи встречается вариант).'
  },
  {
    wordDisplay: 'дорогА',
    wrongDisplay: 'дорОга',
    normalized: 'дорога',
    category: 'Прилагательные',
    tip: 'Краткое прилагательное ж. р. — дорогА (в отличие от существительного дорОга).'
  },
  {
    wordDisplay: 'знАчимый',
    wrongDisplay: 'значИмый',
    normalized: 'значимый',
    category: 'Прилагательные',
    tip: 'Ударение на первый слог корня.'
  },
  {
    wordDisplay: 'кедрОвый',
    wrongDisplay: 'кЕдровый',
    normalized: 'кедровый',
    category: 'Прилагательные',
    tip: 'Ударение на суффикс -Ов-.'
  },
  {
    wordDisplay: 'красИва',
    wrongDisplay: 'красивА',
    normalized: 'красива',
    category: 'Прилагательные',
    tip: 'Исключение среди кратких форм ж. р.: ударение остаётся на основе.'
  },
  {
    wordDisplay: 'красИвее',
    wrongDisplay: 'красивЕе',
    normalized: 'красивее',
    category: 'Прилагательные',
    tip: 'Если в полной форме ударение на основе (красИвый), в сравнительной степени оно там и остаётся.'
  },
  {
    wordDisplay: 'красИвейший',
    wrongDisplay: 'красивЕйший',
    normalized: 'красивейший',
    category: 'Прилагательные',
    tip: 'Превосходная степень сохраняет ударение основы: красИвейший.'
  },
  {
    wordDisplay: 'кУхонный',
    wrongDisplay: 'кухОнный',
    normalized: 'кухонный',
    category: 'Прилагательные',
    tip: 'От слова «кУхня» с тем же ударением.'
  },
  {
    wordDisplay: 'ловкА',
    wrongDisplay: 'лОвка',
    normalized: 'ловка',
    category: 'Прилагательные',
    tip: 'Краткое прилагательное ж. р.: ударение на окончание -А.'
  },
  {
    wordDisplay: 'мозаИчный',
    wrongDisplay: 'мозАичный',
    normalized: 'мозаичный',
    category: 'Прилагательные',
    tip: 'Ударение на И, как и в слове «мозАика» — осторожно, здесь ударение смещается на И!'
  },
  {
    wordDisplay: 'оптОвый',
    wrongDisplay: 'Оптовый',
    normalized: 'оптовый',
    category: 'Прилагательные',
    tip: 'Ударение на суффикс -Ов- (при этом существительное — Опт).'
  },
  {
    wordDisplay: 'правА',
    wrongDisplay: 'прАва',
    normalized: 'права',
    category: 'Прилагательные',
    tip: 'Краткое прилагательное ж. р.: ты правА.'
  },
  {
    wordDisplay: 'прозорлИва',
    wrongDisplay: 'прозОрлива',
    normalized: 'прозорлива',
    category: 'Прилагательные',
    tip: 'Суффикс -лИв- несёт ударение и в краткой форме.'
  },
  {
    wordDisplay: 'слИвовый',
    wrongDisplay: 'сливОвый',
    normalized: 'сливовый',
    category: 'Прилагательные',
    tip: 'От слова «слИва» с сохранением ударения на корне.'
  },
  {
    wordDisplay: 'стройнА',
    wrongDisplay: 'стрОйна',
    normalized: 'стройна',
    category: 'Прилагательные',
    tip: 'Краткое прилагательное ж. р. с ударным окончанием.'
  },

  // === ГЛАГОЛЫ ===
  {
    wordDisplay: 'бралА',
    wrongDisplay: 'брАла',
    normalized: 'брала',
    category: 'Глаголы',
    tip: 'В прошедшем времени ж. р. ударение падает на окончание -А.'
  },
  {
    wordDisplay: 'бралАсь',
    wrongDisplay: 'брАлась',
    normalized: 'бралась',
    category: 'Глаголы',
    tip: 'Возвратные глаголы ж. р. также несут ударение на окончании -А.'
  },
  {
    wordDisplay: 'взялА',
    wrongDisplay: 'взЯла',
    normalized: 'взяла',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: ударение на -А.'
  },
  {
    wordDisplay: 'взялАсь',
    wrongDisplay: 'взЯлась',
    normalized: 'взялась',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: взялся — взялАсь.'
  },
  {
    wordDisplay: 'влилАсь',
    wrongDisplay: 'влИлась',
    normalized: 'влилась',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: влилАсь.'
  },
  {
    wordDisplay: 'ворвалАсь',
    wrongDisplay: 'ворвАлась',
    normalized: 'ворвалась',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: ворвалАсь.'
  },
  {
    wordDisplay: 'воспринялА',
    wrongDisplay: 'воспринЯла',
    normalized: 'восприняла',
    category: 'Глаголы',
    tip: 'Как и «принялА»: ударение на окончание ж. р.'
  },
  {
    wordDisplay: 'воссоздалА',
    wrongDisplay: 'воссоздАла',
    normalized: 'воссоздала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: воссоздалА.'
  },
  {
    wordDisplay: 'вручИт',
    wrongDisplay: 'врУчит',
    normalized: 'вручит',
    category: 'Глаголы',
    tip: 'Личная форма глагола на -ить с ударным окончанием.'
  },
  {
    wordDisplay: 'гналА',
    wrongDisplay: 'гнАла',
    normalized: 'гнала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: ударение на -А.'
  },
  {
    wordDisplay: 'гналАсь',
    wrongDisplay: 'гнАлась',
    normalized: 'гналась',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: ударение на -А.'
  },
  {
    wordDisplay: 'добралА',
    wrongDisplay: 'добрАла',
    normalized: 'добрала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: добралА.'
  },
  {
    wordDisplay: 'добралАсь',
    wrongDisplay: 'добрАлась',
    normalized: 'добралась',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: добралАсь.'
  },
  {
    wordDisplay: 'дождалАсь',
    wrongDisplay: 'дождАлась',
    normalized: 'дождалась',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: дождалАсь.'
  },
  {
    wordDisplay: 'дозвонИтся',
    wrongDisplay: 'дозвОнится',
    normalized: 'дозвонится',
    category: 'Глаголы',
    tip: 'Как «звонИт» — ударение на окончании.'
  },
  {
    wordDisplay: 'дозИровать',
    wrongDisplay: 'дозировАть',
    normalized: 'дозировать',
    category: 'Глаголы',
    tip: 'Ударение на И: дозИровать (как пломбирОвать — нет, будьте внимательны: дозИровать, но пломбировАть!).'
  },
  {
    wordDisplay: 'ждалА',
    wrongDisplay: 'ждАла',
    normalized: 'ждала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: ударение на -А.'
  },
  {
    wordDisplay: 'жилОсь',
    wrongDisplay: 'жИлось',
    normalized: 'жилось',
    category: 'Глаголы',
    tip: 'В возвратной форме среднего рода ударение уходит на -О: жилОсь (но: жИло).'
  },
  {
    wordDisplay: 'закУпорить',
    wrongDisplay: 'закупОрить',
    normalized: 'закупорить',
    category: 'Глаголы',
    tip: 'Ударение на У, как и в «откУпорить».'
  },
  {
    wordDisplay: 'занялА',
    wrongDisplay: 'занЯла',
    normalized: 'заняла',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: занялА (но м. р. — зАнял).'
  },
  {
    wordDisplay: 'заперлА',
    wrongDisplay: 'зАперла',
    normalized: 'заперла',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: заперлА (но м. р. — зАпер).'
  },
  {
    wordDisplay: 'запломбировАть',
    wrongDisplay: 'запломбирОвать',
    normalized: 'запломбировать',
    category: 'Глаголы',
    tip: 'Глаголы на -ировать часто несут ударение на А: запломбировАть, премировАть.'
  },
  {
    wordDisplay: 'защемИт',
    wrongDisplay: 'защЕмит',
    normalized: 'защемит',
    category: 'Глаголы',
    tip: 'Ударение на окончании: защемИт.'
  },
  {
    wordDisplay: 'звалА',
    wrongDisplay: 'звАла',
    normalized: 'звала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: ударение на -А.'
  },
  {
    wordDisplay: 'звонИт',
    wrongDisplay: 'звОнит',
    normalized: 'звонит',
    category: 'Глаголы',
    tip: 'Во всех личных формах ударение падает на окончание: звонИшь, звонИт, звонЯт.'
  },
  {
    wordDisplay: 'клАла',
    wrongDisplay: 'клалА',
    normalized: 'клала',
    category: 'Глаголы',
    tip: 'Исключение! «КлАла, крАла, послАла, стлАла» сохраняют ударение на корне.'
  },
  {
    wordDisplay: 'клЕить',
    wrongDisplay: 'клеИть',
    normalized: 'клеить',
    category: 'Глаголы',
    tip: 'Ударение на корень во всех производных: клЕить, оклЕить.'
  },
  {
    wordDisplay: 'крАлась',
    wrongDisplay: 'кралАсь',
    normalized: 'кралась',
    category: 'Глаголы',
    tip: 'Исключение среди глаголов ж. р.: ударение на корне.'
  },
  {
    wordDisplay: 'кровоточИть',
    wrongDisplay: 'кровотОчить',
    normalized: 'кровоточить',
    category: 'Глаголы',
    tip: 'Ударение на последний слог, как и у причастия «кровоточАщий».'
  },
  {
    wordDisplay: 'лгалА',
    wrongDisplay: 'лгАла',
    normalized: 'лгала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: ударение на -А.'
  },
  {
    wordDisplay: 'лилА',
    wrongDisplay: 'лИла',
    normalized: 'лила',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: ударение на -А.'
  },
  {
    wordDisplay: 'лилАсь',
    wrongDisplay: 'лИлась',
    normalized: 'лилась',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: лилАсь.'
  },
  {
    wordDisplay: 'навралА',
    wrongDisplay: 'наврАла',
    normalized: 'наврала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: ударение на -А.'
  },
  {
    wordDisplay: 'наделИт',
    wrongDisplay: 'надЕлит',
    normalized: 'наделит',
    category: 'Глаголы',
    tip: 'Личная форма глагола: наделИть — наделИт.'
  },
  {
    wordDisplay: 'надорвалАсь',
    wrongDisplay: 'надорвАлась',
    normalized: 'надорвалась',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: надорвалАсь.'
  },
  {
    wordDisplay: 'назвалАсь',
    wrongDisplay: 'назвАлась',
    normalized: 'назвалась',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: назвалАсь.'
  },
  {
    wordDisplay: 'накренИтся',
    wrongDisplay: 'накрЕнится',
    normalized: 'накренится',
    category: 'Глаголы',
    tip: 'Глагол «накренИться» — ударение на окончание: накренИтся.'
  },
  {
    wordDisplay: 'налилА',
    wrongDisplay: 'налИла',
    normalized: 'налила',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: налилА.'
  },
  {
    wordDisplay: 'нарвалА',
    wrongDisplay: 'нарвАла',
    normalized: 'нарвала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: нарвалА.'
  },
  {
    wordDisplay: 'началА',
    wrongDisplay: 'нАчала',
    normalized: 'начала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: началА (но м. р. — нАчал).'
  },
  {
    wordDisplay: 'облегчИть',
    wrongDisplay: 'облЕгчить',
    normalized: 'облегчить',
    category: 'Глаголы',
    tip: 'Ударение на -Ить, и далее на окончании: облегчИт.'
  },
  {
    wordDisplay: 'облилАсь',
    wrongDisplay: 'облИлась',
    normalized: 'облилась',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: облилАсь.'
  },
  {
    wordDisplay: 'обнялАсь',
    wrongDisplay: 'обнЯлась',
    normalized: 'обнялась',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: обнялАсь.'
  },
  {
    wordDisplay: 'обогналА',
    wrongDisplay: 'обогнАла',
    normalized: 'обогнала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: обогналА.'
  },
  {
    wordDisplay: 'ободрАла',
    wrongDisplay: 'обОдрала',
    normalized: 'ободрала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: ободрАла.'
  },
  {
    wordDisplay: 'ободрИть',
    wrongDisplay: 'обОдрить',
    normalized: 'ободрить',
    category: 'Глаголы',
    tip: 'Ударение на -Ить: ободрИть — ободрИт.'
  },
  {
    wordDisplay: 'обострИть',
    wrongDisplay: 'обОстрить',
    normalized: 'обострить',
    category: 'Глаголы',
    tip: 'Ударение на -Ить: обострИть — обострИт.'
  },
  {
    wordDisplay: 'одолжИт',
    wrongDisplay: 'одОлжит',
    normalized: 'одолжит',
    category: 'Глаголы',
    tip: 'Личная форма глагола: одолжИть — одолжИт.'
  },
  {
    wordDisplay: 'озлОбить',
    wrongDisplay: 'озлобИть',
    normalized: 'озлобить',
    category: 'Глаголы',
    tip: 'От «злОба»: ударение на корень -злОб-.'
  },
  {
    wordDisplay: 'оклЕить',
    wrongDisplay: 'оклеИть',
    normalized: 'оклеить',
    category: 'Глаголы',
    tip: 'Сохраняет ударение глагола «клЕить».'
  },
  {
    wordDisplay: 'окружИт',
    wrongDisplay: 'окрУжит',
    normalized: 'окружит',
    category: 'Глаголы',
    tip: 'Ударение на окончание: окружИт.'
  },
  {
    wordDisplay: 'опОшлить',
    wrongDisplay: 'опошлИть',
    normalized: 'опошлить',
    category: 'Глаголы',
    tip: 'От прилагательного «пОшлый» с тем же ударением.'
  },
  {
    wordDisplay: 'освЕдомиться',
    wrongDisplay: 'осведомИться',
    normalized: 'осведомиться',
    category: 'Глаголы',
    tip: 'Ударение на Е во всех формах: освЕдомишься.'
  },
  {
    wordDisplay: 'отбылА',
    wrongDisplay: 'Отбыла',
    normalized: 'отбыла',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: отбылА.'
  },
  {
    wordDisplay: 'отдалА',
    wrongDisplay: 'Отдала',
    normalized: 'отдала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: отдалА (но м. р. — Отдал).'
  },
  {
    wordDisplay: 'откУпорить',
    wrongDisplay: 'откупОрить',
    normalized: 'откупорить',
    category: 'Глаголы',
    tip: 'Ударение на У во всех формах: откУпорить — откУпорил.'
  },
  {
    wordDisplay: 'отозвалА',
    wrongDisplay: 'отозвАла',
    normalized: 'отозвала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: отозвалА.'
  },
  {
    wordDisplay: 'отозвалАсь',
    wrongDisplay: 'отозвАлась',
    normalized: 'отозвалась',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: отозвалАсь.'
  },
  {
    wordDisplay: 'перезвонИт',
    wrongDisplay: 'перезвОнит',
    normalized: 'перезвонит',
    category: 'Глаголы',
    tip: 'Как «звонИт»: ударение на окончание.'
  },
  {
    wordDisplay: 'перелилА',
    wrongDisplay: 'перелИла',
    normalized: 'перелила',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: перелилА.'
  },
  {
    wordDisplay: 'плодоносИть',
    wrongDisplay: 'плодонОсить',
    normalized: 'плодоносить',
    category: 'Глаголы',
    tip: 'Слово-исключение: ударение на -Ить (плодоносИть — плодоносИт).'
  },
  {
    wordDisplay: 'повторИт',
    wrongDisplay: 'повтОрит',
    normalized: 'повторит',
    category: 'Глаголы',
    tip: 'Ударение на окончание: повторИт.'
  },
  {
    wordDisplay: 'позвалА',
    wrongDisplay: 'позвАла',
    normalized: 'позвала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: позвалА.'
  },
  {
    wordDisplay: 'полилА',
    wrongDisplay: 'полИла',
    normalized: 'полила',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: полилА.'
  },
  {
    wordDisplay: 'положИл',
    wrongDisplay: 'полОжил',
    normalized: 'положил',
    category: 'Глаголы',
    tip: 'Ударение на суффикс -И-: положИть — положИл.'
  },
  {
    wordDisplay: 'понялА',
    wrongDisplay: 'понЯла',
    normalized: 'поняла',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: понялА (но м. р. — пОнял).'
  },
  {
    wordDisplay: 'послАла',
    wrongDisplay: 'послалА',
    normalized: 'послала',
    category: 'Глаголы',
    tip: 'Исключение среди глаголов ж. р.: ударение на корень (послАла).'
  },
  {
    wordDisplay: 'прибылА',
    wrongDisplay: 'прИбыла',
    normalized: 'прибыла',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: прибылА (но м. р. — прИбыл).'
  },
  {
    wordDisplay: 'принялА',
    wrongDisplay: 'принЯла',
    normalized: 'приняла',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: принялА (но м. р. — прИнял).'
  },
  {
    wordDisplay: 'принУдить',
    wrongDisplay: 'принудИть',
    normalized: 'принудить',
    category: 'Глаголы',
    tip: 'Ударение на У во всех формах: принУдить — принУдит.'
  },
  {
    wordDisplay: 'прорвалА',
    wrongDisplay: 'прорвАла',
    normalized: 'прорвала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: прорвалА.'
  },
  {
    wordDisplay: 'сверлИт',
    wrongDisplay: 'свЕрлит',
    normalized: 'сверлит',
    category: 'Глаголы',
    tip: 'Личная форма глагола: сверлИт — сверлЯт.'
  },
  {
    wordDisplay: 'снялА',
    wrongDisplay: 'снЯла',
    normalized: 'сняла',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: снялА.'
  },
  {
    wordDisplay: 'создалА',
    wrongDisplay: 'создАла',
    normalized: 'создала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: создалА (но м. р. — сОздал).'
  },
  {
    wordDisplay: 'сорвалА',
    wrongDisplay: 'сорвАла',
    normalized: 'сорвала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: сорвалА.'
  },
  {
    wordDisplay: 'сорИт',
    wrongDisplay: 'сОрит',
    normalized: 'сорит',
    category: 'Глаголы',
    tip: 'Ударение на окончание: сорИть — сорИт.'
  },
  {
    wordDisplay: 'стлАла',
    wrongDisplay: 'стлалА',
    normalized: 'стлала',
    category: 'Глаголы',
    tip: 'Исключение среди глаголов ж. р.: стлАла (как клАла, крАла).'
  },
  {
    wordDisplay: 'убралА',
    wrongDisplay: 'убрАла',
    normalized: 'убрала',
    category: 'Глаголы',
    tip: 'Прошедшее время ж. р.: убралА.'
  },
  {
    wordDisplay: 'углубИть',
    wrongDisplay: 'углУбить',
    normalized: 'углубить',
    category: 'Глаголы',
    tip: 'Ударение на -Ить: углубИть — углубИт.'
  },
  {
    wordDisplay: 'укрепИт',
    wrongDisplay: 'укрЕпит',
    normalized: 'укрепит',
    category: 'Глаголы',
    tip: 'Ударение на окончание: укрепИт.'
  },
  {
    wordDisplay: 'чЕрпать',
    wrongDisplay: 'черпАть',
    normalized: 'черпать',
    category: 'Глаголы',
    tip: 'Ударение на первый слог во всех формах: чЕрпать — чЕрпает.'
  },
  {
    wordDisplay: 'щемИт',
    wrongDisplay: 'щЕмит',
    normalized: 'щемит',
    category: 'Глаголы',
    tip: 'Ударение на окончание: щемИть — щемИт.'
  },
  {
    wordDisplay: 'щЁлкать',
    wrongDisplay: 'щелкАть',
    normalized: 'щёлкать',
    category: 'Глаголы',
    tip: 'Буква Ё всегда ударная.'
  },

  // === ПРИЧАСТИЯ ===
  {
    wordDisplay: 'включЁнный',
    wrongDisplay: 'вклЮченный',
    normalized: 'включённый',
    category: 'Причастия',
    tip: 'В полных причастиях с суффиксом -Ённ- ударение на Ё.'
  },
  {
    wordDisplay: 'довезЁнный',
    wrongDisplay: 'довЕзенный',
    normalized: 'довезённый',
    category: 'Причастия',
    tip: 'Буква Ё ударная.'
  },
  {
    wordDisplay: 'зАгнутый',
    wrongDisplay: 'загнУтый',
    normalized: 'загнутый',
    category: 'Причастия',
    tip: 'Причастия на -ну- с приставкой несут ударение на первом слоге (зАгнутый, сОгнутый, вОгнутый).'
  },
  {
    wordDisplay: 'зАнятый',
    wrongDisplay: 'занЯтый',
    normalized: 'занятый',
    category: 'Причастия',
    tip: 'Полное причастие — зАнятый (на приставку).'
  },
  {
    wordDisplay: 'занятА',
    wrongDisplay: 'зАнята',
    normalized: 'занята',
    category: 'Причастия',
    tip: 'В кратком страдательном причастии ж. р. ударение на -А: занятА.'
  },
  {
    wordDisplay: 'зАпертый',
    wrongDisplay: 'запЕртый',
    normalized: 'запертый',
    category: 'Причастия',
    tip: 'Полное причастие — зАпертый.'
  },
  {
    wordDisplay: 'заселЁнный',
    wrongDisplay: 'засЕленный',
    normalized: 'заселённый',
    category: 'Причастия',
    tip: 'Буква Ё ударная: заселЁнный.'
  },
  {
    wordDisplay: 'заселенА',
    wrongDisplay: 'заселЕна',
    normalized: 'заселена',
    category: 'Причастия',
    tip: 'В краткой форме ж. р. ударение переходит на -А: заселенА.'
  },
  {
    wordDisplay: 'кормЯщий',
    wrongDisplay: 'кОрмящий',
    normalized: 'кормящий',
    category: 'Причастия',
    tip: 'Действительное причастие с ударением на суффикс -Ящ-.'
  },
  {
    wordDisplay: 'кровоточАщий',
    wrongDisplay: 'кровотОчащий',
    normalized: 'кровоточащий',
    category: 'Причастия',
    tip: 'Суффикс -Ащ- ударный, как и в «кровоточИть».'
  },
  {
    wordDisplay: 'наделЁнный',
    wrongDisplay: 'надЕленный',
    normalized: 'наделённый',
    category: 'Причастия',
    tip: 'Буква Ё ударная.'
  },
  {
    wordDisplay: 'нажИвший',
    wrongDisplay: 'нАживший',
    normalized: 'наживший',
    category: 'Причастия',
    tip: 'В причастиях на -вш- ударение на гласной перед -ВШ- (нажИвший, начАвший, понЯвший).'
  },
  {
    wordDisplay: 'налитА',
    wrongDisplay: 'налИта',
    normalized: 'налита',
    category: 'Причастия',
    tip: 'Краткое причастие ж. р.: ударение на окончание -А.'
  },
  {
    wordDisplay: 'нанЯвшийся',
    wrongDisplay: 'нАнявшийся',
    normalized: 'нанявшийся',
    category: 'Причастия',
    tip: 'Ударение на гласной перед суффиксом -ВШ-.'
  },
  {
    wordDisplay: 'начАвший',
    wrongDisplay: 'нАчавший',
    normalized: 'начавший',
    category: 'Причастия',
    tip: 'Ударение на гласной перед -ВШ-.'
  },
  {
    wordDisplay: 'нАчатый',
    wrongDisplay: 'начАтый',
    normalized: 'начатый',
    category: 'Причастия',
    tip: 'Страдательное причастие на -Т-: ударение на первый слог (нАчатый, прИнятый).'
  },
  {
    wordDisplay: 'низведЁнный',
    wrongDisplay: 'низвЕденный',
    normalized: 'низведённый',
    category: 'Причастия',
    tip: 'Буква Ё ударная.'
  },
  {
    wordDisplay: 'новорождЁнный',
    wrongDisplay: 'новорОжденный',
    normalized: 'новорождённый',
    category: 'Причастия',
    tip: 'Буква Ё ударная.'
  },
  {
    wordDisplay: 'ободрЁнный',
    wrongDisplay: 'обОдренный',
    normalized: 'ободрённый',
    category: 'Причастия',
    tip: 'Буква Ё ударная.'
  },
  {
    wordDisplay: 'обострЁнный',
    wrongDisplay: 'обОстренный',
    normalized: 'обострённый',
    category: 'Причастия',
    tip: 'Буква Ё ударная.'
  },
  {
    wordDisplay: 'отключЁнный',
    wrongDisplay: 'отклЮченный',
    normalized: 'отключённый',
    category: 'Причастия',
    tip: 'Буква Ё ударная.'
  },
  {
    wordDisplay: 'повторЁнный',
    wrongDisplay: 'повтОренный',
    normalized: 'повторённый',
    category: 'Причастия',
    tip: 'Буква Ё ударная.'
  },
  {
    wordDisplay: 'поделЁнный',
    wrongDisplay: 'подЕленный',
    normalized: 'поделённый',
    category: 'Причастия',
    tip: 'Буква Ё ударная.'
  },
  {
    wordDisplay: 'понЯвший',
    wrongDisplay: 'пОнявший',
    normalized: 'понявший',
    category: 'Причастия',
    tip: 'Ударение на гласной перед -ВШ-.'
  },
  {
    wordDisplay: 'прИнятый',
    wrongDisplay: 'принЯтый',
    normalized: 'принятый',
    category: 'Причастия',
    tip: 'Полное причастие — прИнятый (на приставку).'
  },
  {
    wordDisplay: 'принятА',
    wrongDisplay: 'принЯта',
    normalized: 'принята',
    category: 'Причастия',
    tip: 'Краткое причастие ж. р.: ударение на -А.'
  },
  {
    wordDisplay: 'приручЁнный',
    wrongDisplay: 'прирУченный',
    normalized: 'приручённый',
    category: 'Причастия',
    tip: 'Буква Ё ударная.'
  },
  {
    wordDisplay: 'прожИвший',
    wrongDisplay: 'прОживший',
    normalized: 'проживший',
    category: 'Причастия',
    tip: 'Ударение на гласной перед -ВШ-.'
  },
  {
    wordDisplay: 'снЯтый',
    wrongDisplay: 'снятЫй',
    normalized: 'снятый',
    category: 'Причастия',
    tip: 'Полное причастие на -Т-: ударение на основе (снЯтый), а в кратком ж. р. — снятА.'
  },
  {
    wordDisplay: 'снятА',
    wrongDisplay: 'снЯта',
    normalized: 'снята',
    category: 'Причастия',
    tip: 'Краткое причастие ж. р.: ударение на -А.'
  },
  {
    wordDisplay: 'сОгнутый',
    wrongDisplay: 'согнУтый',
    normalized: 'согнутый',
    category: 'Причастия',
    tip: 'Как «зАгнутый»: ударение на первый слог.'
  },
  {
    wordDisplay: 'углублЁнный',
    wrongDisplay: 'углУбленный',
    normalized: 'углублённый',
    category: 'Причастия',
    tip: 'Буква Ё ударная.'
  },

  // === ДЕЕПРИЧАСТИЯ ===
  {
    wordDisplay: 'балУясь',
    wrongDisplay: 'балуЯсь',
    normalized: 'балуясь',
    category: 'Деепричастия',
    tip: 'Глагол «баловАться» → «балУюсь» → «балУясь».'
  },
  {
    wordDisplay: 'закУпорив',
    wrongDisplay: 'закупОрив',
    normalized: 'закупорив',
    category: 'Деепричастия',
    tip: 'Сохраняет ударение глагола «закУпорить».'
  },
  {
    wordDisplay: 'занЯв',
    wrongDisplay: 'зАняв',
    normalized: 'заняв',
    category: 'Деепричастия',
    tip: 'Как в «занявшИй»: ударение на гласной перед -В.'
  },
  {
    wordDisplay: 'занЯвшись',
    wrongDisplay: 'зАнявшись',
    normalized: 'занявшись',
    category: 'Деепричастия',
    tip: 'Сохраняет ударение формы «занЯв».'
  },
  {
    wordDisplay: 'начАв',
    wrongDisplay: 'нАчав',
    normalized: 'начав',
    category: 'Деепричастия',
    tip: 'Ударение на гласной перед суффиксом -В.'
  },
  {
    wordDisplay: 'начАвшись',
    wrongDisplay: 'нАчавшись',
    normalized: 'начавшись',
    category: 'Деепричастия',
    tip: 'Как и в «начАв», ударение на -чА-.'
  },
  {
    wordDisplay: 'отдАв',
    wrongDisplay: 'Отдав',
    normalized: 'отдав',
    category: 'Деепричастия',
    tip: 'Ударение на корень перед -В.'
  },
  {
    wordDisplay: 'поднЯв',
    wrongDisplay: 'пОдняв',
    normalized: 'подняв',
    category: 'Деепричастия',
    tip: 'Ударение на -Я- перед -В.'
  },
  {
    wordDisplay: 'положИв',
    wrongDisplay: 'полОжив',
    normalized: 'положив',
    category: 'Деепричастия',
    tip: 'От глагола «положИть» с ударением на И.'
  },
  {
    wordDisplay: 'понЯв',
    wrongDisplay: 'пОняв',
    normalized: 'поняв',
    category: 'Деепричастия',
    tip: 'Ударение на -Я- перед -В.'
  },
  {
    wordDisplay: 'прибЫв',
    wrongDisplay: 'прИбыв',
    normalized: 'прибыв',
    category: 'Деепричастия',
    tip: 'Ударение на -Ы- перед -В.'
  },
  {
    wordDisplay: 'прожИв',
    wrongDisplay: 'прОжив',
    normalized: 'прожив',
    category: 'Деепричастия',
    tip: 'Ударение на -И- перед -В.'
  },
  {
    wordDisplay: 'создАв',
    wrongDisplay: 'сОздав',
    normalized: 'создав',
    category: 'Деепричастия',
    tip: 'Ударение на -А- перед -В.'
  },
  {
    wordDisplay: 'убЫв',
    wrongDisplay: 'Убыв',
    normalized: 'убыв',
    category: 'Деепричастия',
    tip: 'Как «прибЫв» — ударение на -Ы-.'
  },
  {
    wordDisplay: 'чЕрпая',
    wrongDisplay: 'черпАя',
    normalized: 'черпая',
    category: 'Деепричастия',
    tip: 'От глагола «чЕрпать» с ударением на первый слог.'
  },

  // === НАРЕЧИЯ ===
  {
    wordDisplay: 'вОвремя',
    wrongDisplay: 'воврЕмя',
    normalized: 'вовремя',
    category: 'Наречия',
    tip: 'Ударение на приставку во-.'
  },
  {
    wordDisplay: 'втрИдорога',
    wrongDisplay: 'втридорОга',
    normalized: 'втридорога',
    category: 'Наречия',
    tip: 'Ударение на второй слог — втрИдорога.'
  },
  {
    wordDisplay: 'дОверху',
    wrongDisplay: 'довЕрху',
    normalized: 'доверху',
    category: 'Наречия',
    tip: 'Ударение перетягивается на приставку ДО-.'
  },
  {
    wordDisplay: 'донЕльзя',
    wrongDisplay: 'дОнельзя',
    normalized: 'донельзя',
    category: 'Наречия',
    tip: 'Исключение: ударение на второй слог — донЕльзя.'
  },
  {
    wordDisplay: 'дОнизу',
    wrongDisplay: 'донИзу',
    normalized: 'донизу',
    category: 'Наречия',
    tip: 'Ударение на приставку ДО-.'
  },
  {
    wordDisplay: 'дОсуха',
    wrongDisplay: 'досУха',
    normalized: 'досуха',
    category: 'Наречия',
    tip: 'Ударение на приставку ДО-.'
  },
  {
    wordDisplay: 'завИдно',
    wrongDisplay: 'зАвидно',
    normalized: 'завидно',
    category: 'Наречия',
    tip: 'Ударение на второй слог (как в слове «завИдный»).'
  },
  {
    wordDisplay: 'зАсветло',
    wrongDisplay: 'засвЕтло',
    normalized: 'засветло',
    category: 'Наречия',
    tip: 'Ударение на приставку ЗА-.'
  },
  {
    wordDisplay: 'зАтемно',
    wrongDisplay: 'затЕмно',
    normalized: 'затемно',
    category: 'Наречия',
    tip: 'Ударение на приставку ЗА-.'
  },
  {
    wordDisplay: 'Издревле',
    wrongDisplay: 'издрЕвле',
    normalized: 'издревле',
    category: 'Наречия',
    tip: 'Ударение на первый слог — Издревле.'
  },
  {
    wordDisplay: 'мастерскИ',
    wrongDisplay: 'мАстерски',
    normalized: 'мастерски',
    category: 'Наречия',
    tip: 'Ударение на последний слог: мастерскИ (сделать работу мастерскИ).'
  },
  {
    wordDisplay: 'нАбело',
    wrongDisplay: 'набелО',
    normalized: 'набело',
    category: 'Наречия',
    tip: 'Ударение на приставку НА-: переписать нАбело.'
  },
  {
    wordDisplay: 'надОлго',
    wrongDisplay: 'нАдолго',
    normalized: 'надолго',
    category: 'Наречия',
    tip: 'Исключение среди наречий на на-: ударение на корень — надОлго.'
  },
  {
    wordDisplay: 'ненадОлго',
    wrongDisplay: 'ненАдолго',
    normalized: 'ненадолго',
    category: 'Наречия',
    tip: 'Как «надОлго» — ударение на О в корне.'
  }
];

export interface ParonymWord {
  word: string;
  meaning: string;
  example: string;
}

export interface ParonymGroup {
  id: string;
  title: string;
  words: ParonymWord[];
  drillSentence: string;
  correctWord: string;
  explanation: string;
}

export const FIPI_PARONYM_GROUPS: ParonymGroup[] = [
  {
    id: 'adresat-adresant',
    title: 'Адресат — адресант',
    words: [
      { word: 'адресат', meaning: 'Получатель письма, посылки или обращения.', example: 'Письмо не дошло до адресата.' },
      { word: 'адресант', meaning: 'Отправитель письма или телеграммы.', example: 'Адресант забыл указать обратный адрес.' }
    ],
    drillSentence: 'Почтальон вручил заказное письмо, когда ___ наконец вернулся домой.',
    correctWord: 'адресат',
    explanation: 'Письмо вручают получателю, то есть адресату (адресант — тот, кто отправляет).'
  },
  {
    id: 'bolotnyj-bolotistyj',
    title: 'Болотный — болотистый',
    words: [
      { word: 'болотный', meaning: 'Относящийся к болоту, живущий на нём, цвета болота.', example: 'болотные сапоги, болотный газ' },
      { word: 'болотистый', meaning: 'Обильный болотами, топкий.', example: 'болотистая местность, болотистый берег' }
    ],
    drillSentence: 'Экспедиции пришлось пробираться через ___ участок тайги с множеством топких низин.',
    correctWord: 'болотистый',
    explanation: 'Местность или участок, обильный болотами, называется болотистым.'
  },
  {
    id: 'vdoh-vzdoh',
    title: 'Вдох — вздох',
    words: [
      { word: 'вдох', meaning: 'Набирание воздуха в лёгкие при дыхании.', example: 'сделать глубокий вдох перед погружением' },
      { word: 'вздох', meaning: 'Усиленный вдох и выдох как выражение чувства (печали, облегчения).', example: 'тихий вздох сожаления' }
    ],
    drillSentence: 'Пловец сделал глубокий ___ и нырнул под воду.',
    correctWord: 'вдох',
    explanation: 'Физиологическое набирание воздуха в лёгкие — вдох.'
  },
  {
    id: 'vekovoj-vechnyj',
    title: 'Вековой — вечный',
    words: [
      { word: 'вековой', meaning: 'Живущий или существующий многие века, старинный.', example: 'вековые дубы, вековые традиции' },
      { word: 'вечный', meaning: 'Не имеющий конца, непреходящий, постоянный.', example: 'вечная память, вечные ценности' }
    ],
    drillSentence: 'В старом заповеднике сохранился ___ сосновый бор, посаженный ещё триста лет назад.',
    correctWord: 'вековой',
    explanation: 'Речь идёт о длительном историческом возрасте (многих веках), поэтому нужен пароним «вековой».'
  },
  {
    id: 'vrazhdebnyj-vrazheskij',
    title: 'Враждебный — вражеский',
    words: [
      { word: 'враждебный', meaning: 'Проникнутый неприязнью, недоброжелательный; неблагоприятный.', example: 'враждебный взгляд, враждебная среда' },
      { word: 'вражеский', meaning: 'Принадлежащий врагу (военному противнику).', example: 'вражеский самолёт, вражеский тыл' }
    ],
    drillSentence: 'Новые соседи сначала бросали на приезжих ___ взгляд, но вскоре подружились.',
    correctWord: 'враждебный',
    explanation: 'Проникнутый неприязнью — «враждебный» («вражеский» относится к вооружённому противнику).'
  },
  {
    id: 'vybornyj-vyborochnyj',
    title: 'Выборный — выборочный',
    words: [
      { word: 'выборный', meaning: 'Относящийся к выборам, замещаемый путём голосования.', example: 'выборная должность, выборная кампания' },
      { word: 'выборочный', meaning: 'Проводимый на выбор, охватывающий лишь часть объектов.', example: 'выборочная проверка, выборочный контроль' }
    ],
    drillSentence: 'Комиссия провела ___ анализ качества деталей из разных партий.',
    correctWord: 'выборочный',
    explanation: 'Проверка только части образцов, на выбор — выборочная (выборный связан с голосованием).'
  },
  {
    id: 'garmonichnyj-garmonicheskij',
    title: 'Гармоничный — гармонический',
    words: [
      { word: 'гармоничный', meaning: 'Слаженный, соразмерный, полный гармонии.', example: 'гармоничное развитие, гармоничный облик' },
      { word: 'гармонический', meaning: 'Относящийся к музыкальной гармонии или колебаниям в физике.', example: 'гармонический минор, гармонические колебания' }
    ],
    drillSentence: 'В физике подробно изучают ___ закон колебаний маятника.',
    correctWord: 'гармонический',
    explanation: 'В музыке и физике как терминологическое определение используется «гармонический».'
  },
  {
    id: 'glinistyj-glinyanyj',
    title: 'Глинистый — глиняный',
    words: [
      { word: 'глинистый', meaning: 'Содержащий много глины (о почве, береге).', example: 'глинистая почва, глинистый склон' },
      { word: 'глиняный', meaning: 'Сделанный из глины.', example: 'глиняный кувшин, глиняная посуда' }
    ],
    drillSentence: 'На полке стоял расписной ___ кувшин работы местных гончаров.',
    correctWord: 'глиняный',
    explanation: 'Изделие из глины — глиняное («глинистый» — с примесью глины, о почве).'
  },
  {
    id: 'godichnyj-godovoj-godovalyj',
    title: 'Годичный — годовой — годовалый',
    words: [
      { word: 'годичный', meaning: 'Продолжающийся один год, рассчитанный на год.', example: 'годичный курс, годичные кольца' },
      { word: 'годовой', meaning: 'Относящийся к году, получаемый или выполняемый за год.', example: 'годовой отчёт, годовой доход' },
      { word: 'годовалый', meaning: 'Возрастом в один год (о ребёнке, животном).', example: 'годовалый малыш, годовалый щенок' }
    ],
    drillSentence: 'Бухгалтерия подготовила ___ отчёт к концу декабря.',
    correctWord: 'годовой',
    explanation: 'Итоговый отчёт за год — годовой («годичный» — сроком в год, «годовалый» — о возрасте).'
  },
  {
    id: 'gordost-gordynya',
    title: 'Гордость — гордыня',
    words: [
      { word: 'гордость', meaning: 'Чувство собственного достоинства, удовлетворения от успехов.', example: 'гордость за победу, национальная гордость' },
      { word: 'гордыня', meaning: 'Непомерная гордость, высокомерие, зазнайство.', example: 'необузданная гордыня, впасть в гордыню' }
    ],
    drillSentence: 'Успехи учеников вызывали у наставника искреннюю ___ и радость.',
    correctWord: 'гордость',
    explanation: 'Положительное чувство удовлетворения от достижений — гордость («гордыня» — порок, высокомерие).'
  },
  {
    id: 'gumannyj-gumanitarnyj-gumanisticheskij',
    title: 'Гуманный — гуманитарный — гуманистический',
    words: [
      { word: 'гуманный', meaning: 'Человеколюбивый, милосердный, отзывчивый.', example: 'гуманное отношение, гуманный закон' },
      { word: 'гуманитарный', meaning: 'Связанный с науками о человеке и обществе или с благотворительной помощью.', example: 'гуманитарные науки, гуманитарная помощь' },
      { word: 'гуманистический', meaning: 'Проникнутый идеями гуманизма как мировоззрения.', example: 'гуманистические идеалы Возрождения' }
    ],
    drillSentence: 'В городе открылся центр, где формируют ___ груз для пострадавших от наводнения.',
    correctWord: 'гуманитарный',
    explanation: 'Устойчивое сочетание «гуманитарный груз» («гуманный» — человечный, «гуманистический» — идейный).'
  },
  {
    id: 'dvojnoj-dvojstvennyj-dvoyakij',
    title: 'Двойной — двойственный — двоякий',
    words: [
      { word: 'двойной', meaning: 'Состоящий из двух частей, увеличенный вдвое.', example: 'двойной узел, двойная порция' },
      { word: 'двойственный', meaning: 'Противоречивый, неоднозначный, раздвоенный.', example: 'двойственное чувство, двойственный смысл' },
      { word: 'двоякий', meaning: 'Проявляющийся в двух видах, допускающий два толкования.', example: 'двоякий подход, двоякий смысл фразы' }
    ],
    drillSentence: 'Услышав новость, он испытал ___ интерес: и восхищение, и недоумение.',
    correctWord: 'двойственный',
    explanation: 'Внутренне противоречивое, неоднозначное состояние — двойственный («двойной» — удвоенный, «двоякий» — в двух видах).'
  },
  {
    id: 'dejstvennyj-dejstvuyushhij',
    title: 'Действенный — действующий',
    words: [
      { word: 'действенный', meaning: 'Способный активно влиять, дающий ощутимый эффект.', example: 'действенный метод, действенная мера' },
      { word: 'действующий', meaning: 'Работающий в данный момент, имеющий силу.', example: 'действующий вулкан, действующий закон' }
    ],
    drillSentence: 'Врач порекомендовал новый, но уже проверенный и ___ способ профилактики.',
    correctWord: 'действенный',
    explanation: 'Эффективный, приносящий результат — действенный («действующий» — работающий сейчас).'
  },
  {
    id: 'delovoj-delyacheskij-delnyj',
    title: 'Деловой — деляческий — дельный',
    words: [
      { word: 'деловой', meaning: 'Относящийся к работе, бизнесу; предприимчивый.', example: 'деловой костюм, деловой разговор' },
      { word: 'деляческий', meaning: 'Узкопрактический, корыстный, лишённый высоких принципов.', example: 'деляческий подход' },
      { word: 'дельный', meaning: 'Толковый, разумный, пригодный для дела.', example: 'дельный совет, дельное предложение' }
    ],
    drillSentence: 'Старый мастер всегда давал молодым специалистам короткий, но очень ___ совет.',
    correctWord: 'дельный',
    explanation: 'Разумный, полезный на практике совет — дельный.'
  },
  {
    id: 'diplomatichnyj-diplomaticheskij',
    title: 'Дипломатичный — дипломатический',
    words: [
      { word: 'дипломатичный', meaning: 'Тонкий, тактичный, уклончивый в общении.', example: 'дипломатичный отказ, дипломатичный человек' },
      { word: 'дипломатический', meaning: 'Относящийся к внешней политике и дипломатии.', example: 'дипломатический корпус, дипломатический паспорт' }
    ],
    drillSentence: 'Посол предъявил на границе свой ___ паспорт.',
    correctWord: 'дипломатический',
    explanation: 'Документ ведомства иностранных дел — дипломатический («дипломатичный» — вежливый, тактичный).'
  },
  {
    id: 'doveritelnyj-doverchivyj',
    title: 'Доверительный — доверчивый',
    words: [
      { word: 'доверительный', meaning: 'Искренний, основанный на взаимном доверии; официальный.', example: 'доверительный тон, доверительная беседа' },
      { word: 'доверчивый', meaning: 'Легко верящий другим, наивный.', example: 'доверчивый ребёнок, доверчивый взгляд' }
    ],
    drillSentence: 'С первых минут встречи между собеседниками установился спокойный и ___ тон.',
    correctWord: 'доверительный',
    explanation: 'Тон, выражающий доверие и искренность — доверительный («доверчивый» — качество характера).'
  },
  {
    id: 'dozhdevoj-dozhdlivyj',
    title: 'Дождевой — дождливый',
    words: [
      { word: 'дождевой', meaning: 'Образованный дождём, несущий или защищающий от дождя.', example: 'дождевая вода, дождевой червь, дождевое облако' },
      { word: 'дождливый', meaning: 'Обильный дождями (о погоде, времени года).', example: 'дождливый день, дождливая осень' }
    ],
    drillSentence: 'Выдался пасмурный и ___ сентябрь, поэтому уборка урожая затянулась.',
    correctWord: 'дождливый',
    explanation: 'Обильный дождями период времени — дождливый («дождевой» — связанный с самим дождём).'
  },
  {
    id: 'druzheskij-druzhestvennyj-druzhnyj',
    title: 'Дружеский — дружественный — дружный',
    words: [
      { word: 'дружеский', meaning: 'Основанный на личной дружбе, приятельский.', example: 'дружеский совет, дружеский шарж' },
      { word: 'дружественный', meaning: 'Миролюбивый, союзнический (о странах, организациях).', example: 'дружественный визит, дружественное государство' },
      { word: 'дружный', meaning: 'Сплочённый, единодушный, одновременный.', example: 'дружный коллектив, дружный смех' }
    ],
    drillSentence: 'После удачной шутки ведущего в зале раздался ___ смех всех присутствующих.',
    correctWord: 'дружный',
    explanation: 'Единодушный, слаженный смех — дружный («дружеский» — приятельский, «дружественный» — союзнический).'
  },
  {
    id: 'edinichnyj-edinstvennyj-edinyj',
    title: 'Единичный — единственный — единый',
    words: [
      { word: 'единичный', meaning: 'Редкий, отдельный, нетипичный.', example: 'единичный случай, единичное явление' },
      { word: 'единственный', meaning: 'Только один, исключительный, неповторимый.', example: 'единственный выход, единственный сын' },
      { word: 'единый', meaning: 'Общий, объединённый, неделимый.', example: 'единый билет, единое мнение' }
    ],
    drillSentence: 'К счастью, сбой в работе нового двигателя носил лишь ___ характер.',
    correctWord: 'единичный',
    explanation: 'Редкий, отдельный — единичный («единственный» — только один, «единый» — общий).'
  },
  {
    id: 'zhelatelnyj-zhelannyj',
    title: 'Желательный — желанный',
    words: [
      { word: 'желательный', meaning: 'Целесообразный, нужный, полезный для чего-либо.', example: 'желательный результат, желательное условие' },
      { word: 'желанный', meaning: 'Долгожданный, горячо любимый, очень нужный душе.', example: 'желанный гость, желанная победа' }
    ],
    drillSentence: 'В нашей деревне путник из далёких краёв всегда был как самый ___ гость.',
    correctWord: 'желанный',
    explanation: 'Тот, кого ждут с радостью — желанный гость («желательный» — рекомендуемый, нужный).'
  },
  {
    id: 'zhestkij-zhestokij',
    title: 'Жёсткий — жестокий',
    words: [
      { word: 'жёсткий', meaning: 'Твёрдый на ощупь; строгий, суровый, не допускающий отступлений.', example: 'жёсткий диван, жёсткий график' },
      { word: 'жестокий', meaning: 'Безжалостный, беспощадный, мучительный.', example: 'жестокий поступок, жестокий мороз' }
    ],
    drillSentence: 'Чтобы сдать проект в срок, команде установили очень ___ график работы.',
    correctWord: 'жёсткий',
    explanation: 'Строгий, не допускающий послаблений график — жёсткий.'
  },
  {
    id: 'zhiznennyj-zhitejskij',
    title: 'Жизненный — житейский',
    words: [
      { word: 'жизненный', meaning: 'Необходимый для жизни; важный, правдивый.', example: 'жизненный опыт, жизненная энергия' },
      { word: 'житейский', meaning: 'Обыденный, бытовой, повседневный.', example: 'житейская мудрость, житейский случай' }
    ],
    drillSentence: 'В трудную минуту ему пригодился простой ___ совет соседа по даче.',
    correctWord: 'житейский',
    explanation: 'Повседневный, бытовой совет — житейский («жизненный» — важный для самой жизни).'
  },
  {
    id: 'zhilishhnyj-zhiloj',
    title: 'Жилищный — жилой',
    words: [
      { word: 'жилищный', meaning: 'Относящийся к жилищу, обеспечению жильём.', example: 'жилищный вопрос, жилищное строительство' },
      { word: 'жилой', meaning: 'Предназначенный для жилья; обжитой.', example: 'жилой дом, жилой квартал' }
    ],
    drillSentence: 'На окраине города возвели новый ___ комплекс с просторными дворами.',
    correctWord: 'жилой',
    explanation: 'Предназначенный для проживания людей комплекс — жилой («жилищный» — правовой/хозяйственный, связанный с фондом жилья).'
  },
  {
    id: 'zachinatel-zachinshhik',
    title: 'Зачинатель — зачинщик',
    words: [
      { word: 'зачинатель', meaning: 'Основоположник, инициатор нового доброго дела, течения.', example: 'зачинатель направления в живописи' },
      { word: 'зачинщик', meaning: 'Подстрекатель, инициатор дурного дела (ссоры, драки).', example: 'зачинщик беспорядков' }
    ],
    drillSentence: 'Ломоносов по праву считается как ___ нового этапа в развитии русской науки.',
    correctWord: 'зачинатель',
    explanation: 'Основоположник созидательного начинания — зачинатель («зачинщик» имеет негативную окраску).'
  },
  {
    id: 'zverinyj-zverskij',
    title: 'Звериный — зверский',
    words: [
      { word: 'звериный', meaning: 'Принадлежащий зверям, свойственный животному.', example: 'звериный след, звериное чутьё' },
      { word: 'зверский', meaning: 'Крайне жестокий; очень сильный (в разг. речи).', example: 'зверский аппетит, зверский холод' }
    ],
    drillSentence: 'Охотник сразу заметил на свежем снегу ___ след.',
    correctWord: 'звериный',
    explanation: 'След, оставленный животным — звериный («зверский» — свирепый, жестокий).'
  },
  {
    id: 'zloj-zlostnyj',
    title: 'Злой — злостный',
    words: [
      { word: 'злой', meaning: 'Исполненный зла, недоброжелательный, сердитый.', example: 'злой человек, злая ирония' },
      { word: 'злостный', meaning: 'Сознательно и упорно нарушающий правила, закоренелый.', example: 'злостный неплательщик, злостный нарушитель' }
    ],
    drillSentence: 'Сотрудники инспекции задержали водителя, который оказался ___ нарушителем правил.',
    correctWord: 'злостный',
    explanation: 'Устойчивое юридическое сочетание «злостный нарушитель» («злой» — сердитый, жестокий).'
  },
  {
    id: 'zritelnyj-zritelskij',
    title: 'Зрительный — зрительский',
    words: [
      { word: 'зрительный', meaning: 'Относящийся к зрению или предназначенный для просмотра.', example: 'зрительный нерв, зрительный зал' },
      { word: 'зрительский', meaning: 'Принадлежащий зрителям, исходящий от публики.', example: 'зрительский успех, зрительские симпатии' }
    ],
    drillSentence: 'Перед началом третьего звонка ___ зал быстро заполнился гостями.',
    correctWord: 'зрительный',
    explanation: 'Устойчивое сочетание «зрительный зал» («зрительский» — принадлежащий публике).'
  },
  {
    id: 'informativnyj-informacionnyj',
    title: 'Информативный — информационный',
    words: [
      { word: 'информативный', meaning: 'Насыщенный полезной информацией, содержательный.', example: 'информативный доклад, информативная статья' },
      { word: 'информационный', meaning: 'Относящийся к информации, служащий для её передачи.', example: 'информационный бюллетень, информационное агентство' }
    ],
    drillSentence: 'Выпуск получился весьма короткий, но очень ___: в нём были все нужные факты.',
    correctWord: 'информативный',
    explanation: 'Насыщенный важными сведениями — информативный («информационный» указывает на канал или службу передачи сведений).'
  },
  {
    id: 'iskusnyj-iskusstvennyj',
    title: 'Искусный — искусственный',
    words: [
      { word: 'искусный', meaning: 'Мастерский, умелый, выполненный с большим мастерством.', example: 'искусный ювелир, искусная резьба' },
      { word: 'искусственный', meaning: 'Сделанный человеком, неприродный; притворный.', example: 'искусственный камень, искусственная улыбка' }
    ],
    drillSentence: 'Эту тонкую шкатулку из слоновой кости вырезал ___ резчик XIX века.',
    correctWord: 'искусный',
    explanation: 'Умелый, талантливый мастер — искусный («искусственный» — не природный).'
  },
  {
    id: 'ispolnitelnyj-ispolnitelskij',
    title: 'Исполнительный — исполнительский',
    words: [
      { word: 'исполнительный', meaning: 'Старательный, точно выполняющий поручения; связанный с исполнением решений.', example: 'исполнительный сотрудник, исполнительный лист' },
      { word: 'исполнительский', meaning: 'Относящийся к художественному исполнению (музыки, роли).', example: 'исполнительский талант, исполнительское мастерство' }
    ],
    drillSentence: 'Молодой скрипач продемонстрировал на конкурсе блестящий ___ уровень.',
    correctWord: 'исполнительский',
    explanation: 'Связанный с искусством игры на сцене — исполнительский («исполнительный» — дисциплинированный).'
  },
  {
    id: 'ishodnyj-ishodyashhij',
    title: 'Исходный — исходящий',
    words: [
      { word: 'исходный', meaning: 'Начальный, отправной, первоначальный.', example: 'исходный пункт, исходные данные' },
      { word: 'исходящий', meaning: 'Отправляемый из учреждения, направляемый вовне.', example: 'исходящий номер документа, исходящее письмо' }
    ],
    drillSentence: 'Спортсменам пришлось вернуться в ___ пункт маршрута из-за метели.',
    correctWord: 'исходный',
    explanation: 'Начальный, отправной пункт — исходный.'
  },
  {
    id: 'kamennyj-kamenistyj',
    title: 'Каменный — каменистый',
    words: [
      { word: 'каменный', meaning: 'Сделанный из камня; неподвижный, безжалостный.', example: 'каменный мост, каменное лицо' },
      { word: 'каменистый', meaning: 'Обильный камнями, покрытый камнем (о грунте, пути).', example: 'каменистый склон, каменистая тропа' }
    ],
    drillSentence: 'К горному перевалу вёл узкий и ___ подъём, усыпанный острым щебнем.',
    correctWord: 'каменистый',
    explanation: 'Покрытый множеством камней подъём — каменистый («каменный» — построенный из камня).'
  },
  {
    id: 'komfortabelnyj-komfortnyj',
    title: 'Комфортабельный — комфортный',
    words: [
      { word: 'комфортабельный', meaning: 'Удобный, благоустроенный, с высоким уровнем удобств (о помещении, транспорте).', example: 'комфортабельный отель, комфортабельный лайнер' },
      { word: 'комфортный', meaning: 'Приятный, благоприятный, создающий уют (о климате, условиях, состоянии).', example: 'комфортный климат, комфортная атмосфера' }
    ],
    drillSentence: 'Для отдыха и работы в кабинете создали спокойный и ___ микроклимат.',
    correctWord: 'комфортный',
    explanation: 'Благоприятные условия и обстановка — комфортные («комфортабельный» относится к жилью, мебели, транспорту).'
  },
  {
    id: 'konnyj-konskij',
    title: 'Конный — конский',
    words: [
      { word: 'конный', meaning: 'Передвигающийся на конях или использующий силу лошадей.', example: 'конный отряд, конный спорт, конный памятник' },
      { word: 'конский', meaning: 'Принадлежащий коню или относящийся к лошади как животному.', example: 'конский волос, конский топот, конский щавель' }
    ],
    drillSentence: 'На главной площади города возвышается ___ памятник полководцу.',
    correctWord: 'конный',
    explanation: 'Изображение всадника на коне — конный памятник («конский» — принадлежащий самому животному).'
  },
  {
    id: 'korenastyj-korennoj-kornevoj',
    title: 'Коренастый — коренной — корневой',
    words: [
      { word: 'коренастый', meaning: 'Невысокий, плотный и крепкого сложения.', example: 'коренастый парень, коренастый дуб' },
      { word: 'коренной', meaning: 'Исконный, постоянный, самый главный, решающий.', example: 'коренной житель, коренной перелом' },
      { word: 'корневой', meaning: 'Относящийся к корню растения или корню слова.', example: 'корневой гласный, корневая система' }
    ],
    drillSentence: 'Мой дед — ___ петербуржец, проживший в этом городе всю жизнь.',
    correctWord: 'коренной',
    explanation: 'Исконный, местный житель — коренной.'
  },
  {
    id: 'ledyanoj-ledovyj',
    title: 'Ледяной — ледовый',
    words: [
      { word: 'ледяной', meaning: 'Состоящий изо льда; очень холодный; бесчувственный.', example: 'ледяной ветер, ледяной взгляд, ледяная глыба' },
      { word: 'ледовый', meaning: 'Происходящий на льду или предназначенный для движения во льдах.', example: 'ледовый дворец, ледовый поход, ледовый каток' }
    ],
    drillSentence: 'Зимой в городе открыли современный ___ дворец для фигуристов и хоккеистов.',
    correctWord: 'ледовый',
    explanation: 'Спортивное сооружение со льдом — ледовый дворец («ледяной» — сделанный изо льда или студёный).'
  },
  {
    id: 'lesnoj-lesistyj',
    title: 'Лесной — лесистый',
    words: [
      { word: 'лесной', meaning: 'Относящийся к лесу, живущий или растущий в лесу.', example: 'лесной воздух, лесной пожар' },
      { word: 'лесистый', meaning: 'Обильно поросший лесом (о местности, горах, берегах).', example: 'лесистый край, лесистая возвышенность' }
    ],
    drillSentence: 'Дорога серпантином поднималась вверх через ___ склон к самой вершине.',
    correctWord: 'лесистый',
    explanation: 'Густо поросший лесом склон — лесистый («лесной» — принадлежащий лесу).'
  },
  {
    id: 'lichnostnyj-lichnyj',
    title: 'Личностный — личный',
    words: [
      { word: 'личностный', meaning: 'Связанный с внутренним миром и становлением личности.', example: 'личностный рост, личностные качества' },
      { word: 'личный', meaning: 'Принадлежащий данному человеку, частный, персональный.', example: 'личный дневник, личный транспорт' }
    ],
    drillSentence: 'Опытный психолог отметил заметный ___ прогресс каждого участника тренинга.',
    correctWord: 'личностный',
    explanation: 'Относящийся к внутреннему развитию человека как личности — личностный («личный» — собственный, персональный).'
  },
  {
    id: 'melodichnyj-melodicheskij',
    title: 'Мелодичный — мелодический',
    words: [
      { word: 'мелодичный', meaning: 'Благозвучный, напевный, приятный для слуха.', example: 'мелодичный голос, мелодичный звон' },
      { word: 'мелодический', meaning: 'Относящийся к мелодии как музыкальной категории.', example: 'мелодический минор, мелодический рисунок' }
    ],
    drillSentence: 'В тишине утра послышался чистый и ___ перезвон колокольчиков.',
    correctWord: 'мелодичный',
    explanation: 'Благозвучный, напевный — мелодичный («мелодический» — музыкальный термин).'
  },
  {
    id: 'morozhenyj-morozilnyj-moroznyj',
    title: 'Мороженый — морозильный — морозный',
    words: [
      { word: 'мороженый', meaning: 'Подвергшийся замораживанию (о продуктах).', example: 'мороженое мясо, мороженая рыба' },
      { word: 'морозильный', meaning: 'Предназначенный для замораживания продуктов.', example: 'морозильная камера, морозильный ларь' },
      { word: 'морозный', meaning: 'Холодный, с морозом (о погоде, воздухе).', example: 'морозный день, морозное утро' }
    ],
    drillSentence: 'За окном стоял солнечный и ___ январский день.',
    correctWord: 'морозный',
    explanation: 'Погода с морозом — морозный день («мороженый» — замороженный продукт, «морозильный» — охлаждающий прибор).'
  },
  {
    id: 'nadet-odet',
    title: 'Надеть — одеть',
    words: [
      { word: 'надеть', meaning: 'Натянуть, укрепить что-либо на себе или на другом объекте (что? на кого?).', example: 'надеть пальто, надеть очки' },
      { word: 'одеть', meaning: 'Облечь кого-либо в одежду (кого? во что?).', example: 'одеть ребёнка, одеть куклу' }
    ],
    drillSentence: 'Перед выходом на улицу не забудь ___ тёплый шарф и шапку.',
    correctWord: 'надеть',
    explanation: 'Надевают одежду на себя (что? — шарф), одевают кого-то (ребёнка).'
  },
  {
    id: 'naglyadnyj-ochevidnyj',
    title: 'Наглядный — очевидный',
    words: [
      { word: 'наглядный', meaning: 'Доступный для непосредственного зрительного восприятия, убедительный благодаря показу.', example: 'наглядный пример, наглядное пособие' },
      { word: 'очевидный', meaning: 'Несомненный, явный, бесспорный.', example: 'очевидный факт, очевидное преимущество' }
    ],
    drillSentence: 'Преподаватель привёл очень ___ пример из практики, чтобы схема стала понятнее.',
    correctWord: 'наглядный',
    explanation: 'Убедительный за счёт показа или иллюстрации пример — наглядный («очевидный» — бесспорный, явный).'
  },
  {
    id: 'nevezha-nevezhda',
    title: 'Невежа — невежда',
    words: [
      { word: 'невежа', meaning: 'Грубый, невоспитанный человек, не знающий правил приличия.', example: 'вести себя как невежа' },
      { word: 'невежда', meaning: 'Малообразованный, несведущий в науках человек.', example: 'круглый невежда в физике' }
    ],
    drillSentence: 'Этот грубый ___ даже не поздоровался со старшими и перебил рассказчика.',
    correctWord: 'невежа',
    explanation: 'Невоспитанный человек — невежа («невежда» — малообразованный, несведущий).'
  },
  {
    id: 'nesterpimyj-neterpelivyj-neterpimyj',
    title: 'Нестерпимый — нетерпеливый — нетерпимый',
    words: [
      { word: 'нестерпимый', meaning: 'Превосходящий силы терпения, невыносимый.', example: 'нестерпимый зной, нестерпимая боль' },
      { word: 'нетерпеливый', meaning: 'Не умеющий ждать спокойно, порывистый.', example: 'нетерпеливый зритель, нетерпеливый жест' },
      { word: 'нетерпимый', meaning: 'Недопустимый; лишённый терпимости к чужому мнению.', example: 'нетерпимый к критике, нетерпимое положение' }
    ],
    drillSentence: 'В июле наступил такой ___ зной, что днём улицы пустели.',
    correctWord: 'нестерпимый',
    explanation: 'Невыносимый по силе ощущения — нестерпимый («нетерпимый» — непримиримый или недопустимый).'
  },
  {
    id: 'obvinitelnyj-obvinyaemyj',
    title: 'Обвинительный — обвиняемый',
    words: [
      { word: 'обвинительный', meaning: 'Содержащий обвинение (о документе, речи).', example: 'обвинительный приговор, обвинительная речь' },
      { word: 'обвиняемый', meaning: 'Человек, которому предъявлено обвинение.', example: 'допрос обвиняемого' }
    ],
    drillSentence: 'После прений сторон суд огласил ___ приговор.',
    correctWord: 'обвинительный',
    explanation: 'Содержащий обвинение приговор — обвинительный («обвиняемый» — подсудимый).'
  },
  {
    id: 'obryvok-otryvok',
    title: 'Обрывок — отрывок',
    words: [
      { word: 'обрывок', meaning: 'Оторванный кусок чего-либо; бессвязная часть фразы, воспоминания.', example: 'обрывок бумаги, обрывок разговора' },
      { word: 'отрывок', meaning: 'Законченный фрагмент текста, музыкального произведения или фильма.', example: 'отрывок из романа, отрывок стихотворения' }
    ],
    drillSentence: 'На экзамене ученику нужно было прочитать наизусть ___ из поэмы Пушкина.',
    correctWord: 'отрывок',
    explanation: 'Часть литературного произведения — отрывок («обрывок» — случайный оторванный фрагмент).'
  },
  {
    id: 'opasnyj-opaslivyj',
    title: 'Опасный — опасливый',
    words: [
      { word: 'опасный', meaning: 'Способный причинить вред, угрожающий бедой.', example: 'опасный поворот, опасный эксперимент' },
      { word: 'опасливый', meaning: 'Осторожный, недоверчивый, полный опасения.', example: 'опасливый взгляд, опасливый зверь' }
    ],
    drillSentence: 'Тропа резко сворачивала над обрывом, и этот ___ участок требовал страховки.',
    correctWord: 'опасный',
    explanation: 'Угрожающий жизни или здоровью — опасный («опасливый» — проявляющий боязливую осторожность).'
  },
  {
    id: 'otbornyj-otborochnyj',
    title: 'Отборный — отборочный',
    words: [
      { word: 'отборный', meaning: 'Самый лучший, тщательно отобранный по качеству.', example: 'отборное зерно, отборные войска' },
      { word: 'отборочный', meaning: 'Служащий для отбора участников перед основным этапом.', example: 'отборочный тур, отборочный матч' }
    ],
    drillSentence: 'Команда успешно прошла ___ этап и вышла в финал олимпиады.',
    correctWord: 'отборочный',
    explanation: 'Этап, предназначенный для отбора лучших участников — отборочный («отборный» — высшего качества).'
  },
  {
    id: 'pamyatlivyj-pamyatnyj',
    title: 'Памятливый — памятный',
    words: [
      { word: 'памятливый', meaning: 'Обладающий хорошей памятью, надолго запоминающий.', example: 'памятливый человек, памятливый ученик' },
      { word: 'памятный', meaning: 'Сохраняющийся в памяти, незабываемый; служащий для напоминания.', example: 'памятный день, памятный знак' }
    ],
    drillSentence: 'На площади установили ___ обелиск в честь защитников города.',
    correctWord: 'памятный',
    explanation: 'Служащий для сохранения памяти о событии — памятный («памятливый» — о человеке с хорошей памятью).'
  },
  {
    id: 'praktichnyj-prakticheskij',
    title: 'Практичный — практический',
    words: [
      { word: 'практичный', meaning: 'Удобный и выгодный в деле; расчётливый, деловитый.', example: 'практичный совет, практичный материал' },
      { word: 'практический', meaning: 'Относящийся к практике, применению знаний на деле.', example: 'практический опыт, практическое занятие' }
    ],
    drillSentence: 'Для похода лучше выбрать прочный и ___ рюкзак из непромокаемой ткани.',
    correctWord: 'практичный',
    explanation: 'Удобный, долговечный в использовании — практичный («практический» — противопоставлен теоретическому).'
  },
  {
    id: 'predostavlyat-predstavlyat',
    title: 'Предоставлять — представлять',
    words: [
      { word: 'предоставлять', meaning: 'Отдавать в распоряжение, давать право или возможность.', example: 'предоставлять слово, предоставлять отпуск' },
      { word: 'представлять', meaning: 'Знакомить, предъявлять, изображать, воображать.', example: 'представлять интересы, представлять героя' }
    ],
    drillSentence: 'Молодым учёным решили ___ право бесплатно пользоваться архивом.',
    correctWord: 'предоставлять',
    explanation: 'Давать возможность или право — предоставлять (представлять — знакомить, воображать, предъявлять).'
  },
  {
    id: 'priznatelnyj-priznannyj',
    title: 'Признательный — признанный',
    words: [
      { word: 'признательный', meaning: 'Благодарный за услугу, помощь или внимание.', example: 'признательный взгляд, быть признательным' },
      { word: 'признанный', meaning: 'Общеизвестный, получивший всеобщее одобрение и уважение.', example: 'признанный мастер, признанный авторитет' }
    ],
    drillSentence: 'Он считался как ___ авторитет в области древнерусской литературы.',
    correctWord: 'признанный',
    explanation: 'Получивший уважение и авторитет — признанный («признательный» — благодарный).'
  },
  {
    id: 'prostupok-postupok',
    title: 'Проступок — поступок',
    words: [
      { word: 'проступок', meaning: 'Предосудительное действие, нарушение правил поведения.', example: 'дисциплинарный проступок' },
      { word: 'поступок', meaning: 'Сознательное действие, шаг человека (нейтральное или положительное).', example: 'благородный поступок, смелый поступок' }
    ],
    drillSentence: 'Спасти заблудившегося ребёнка в пургу — поистине смелый и благородный ___.',
    correctWord: 'поступок',
    explanation: 'Благородное, достойное действие — поступок («проступок» — нарушение, вина).'
  },
  {
    id: 'puglivyj-puganyj',
    title: 'Пугливый — пуганый',
    words: [
      { word: 'пугливый', meaning: 'Склонный легко пугаться, боязливый по натуре.', example: 'пугливый олень, пугливый характер' },
      { word: 'пуганый', meaning: 'Тот, кого уже пугали, осторожный из-за пережитого страха.', example: 'пуганый зверь, пуганая ворона' }
    ],
    drillSentence: 'Северный олень — очень ___ зверь: он стремительно убегает при малейшем шорохе.',
    correctWord: 'пугливый',
    explanation: 'Свойство натуры животного (склонность легко пугаться) — пугливый («пуганый» — уже испытавший страх от пугала или охотника).'
  },
  {
    id: 'skrytnyj-skrytyj',
    title: 'Скрытный — скрытый',
    words: [
      { word: 'скрытный', meaning: 'Неоткровенный, не любящий делиться своими мыслями (о человеке).', example: 'скрытный характер, скрытный сосед' },
      { word: 'скрытый', meaning: 'Тайный, незаметный, спрятанный от глаз.', example: 'скрытый смысл, скрытая угроза' }
    ],
    drillSentence: 'За внешней простотой басни часто таится ___ смысл.',
    correctWord: 'скрытый',
    explanation: 'Тайный, неявный смысл — скрытый («скрытный» относится к характеру человека).'
  },
  {
    id: 'sravnitelnyj-sravnimyj',
    title: 'Сравнительный — сравнимый',
    words: [
      { word: 'сравнительный', meaning: 'Основанный на сравнении, сопоставительный.', example: 'сравнительный анализ, сравнительная степень' },
      { word: 'сравнимый', meaning: 'Поддающийся сравнению, сопоставимый по величине или качеству.', example: 'сравнимый результат, сравнимые величины' }
    ],
    drillSentence: 'Учёные провели ___ анализ двух древних летописей.',
    correctWord: 'сравнительный',
    explanation: 'Устойчивый научный оборот «сравнительный анализ» (метод сравнения).'
  },
  {
    id: 'udachnyj-udachlivyj',
    title: 'Удачный — удачливый',
    words: [
      { word: 'удачный', meaning: 'Хороший, завершившийся успехом (о деле, выборе, снимке).', example: 'удачный день, удачный проект' },
      { word: 'удачливый', meaning: 'Тот, кому сопутствует удача, везучий (о человеке).', example: 'удачливый рыболов, удачливый игрок' }
    ],
    drillSentence: 'Фотограф выбрал самый ___ ракурс, и снимок получился выразительным.',
    correctWord: 'удачный',
    explanation: 'Успешно найденный ракурс — удачный («удачливый» — везучий, о человеке).'
  },
  {
    id: 'celnyj-celostnyj-celyj',
    title: 'Цельный — целостный — целый',
    words: [
      { word: 'цельный', meaning: 'Единый, монолитный, без примесей; стойкий (о характере).', example: 'цельный характер, цельное молоко' },
      { word: 'целостный', meaning: 'Представляющий собой единое, неразрывное целое (о системе, образе).', example: 'целостный подход, целостное восприятие' },
      { word: 'целый', meaning: 'Весь без изъятия, неповреждённый.', example: 'целый день, целый стакан' }
    ],
    drillSentence: 'Автор статьи предложил глубокий и ___ взгляд на проблему сохранения лесов.',
    correctWord: 'целостный',
    explanation: 'Системный, единый взгляд на явление — целостный.'
  },
  {
    id: 'ekonomichnyj-ekonomnyj-ekonomicheskij',
    title: 'Экономичный — экономный — экономический',
    words: [
      { word: 'экономичный', meaning: 'Выгодный в эксплуатации, потребляющий мало ресурсов.', example: 'экономичный двигатель, экономичный режим' },
      { word: 'экономный', meaning: 'Бережливый, расчётливо расходующий средства (о человеке).', example: 'экономный хозяин, экономное расходование' },
      { word: 'экономический', meaning: 'Относящийся к экономике как науке и хозяйству.', example: 'экономический рост, экономический кризис' }
    ],
    drillSentence: 'Новый завод стал выпускать более ___ электродвигатель, снижающий расход энергии.',
    correctWord: 'экономичный',
    explanation: 'Выгодный по расходу ресурсов прибор — экономичный («экономный» — бережливый человек, «экономический» — относящийся к хозяйству).'
  },
  {
    id: 'estetichnyj-esteticheskij',
    title: 'Эстетичный — эстетический',
    words: [
      { word: 'эстетичный', meaning: 'Красивый, изящный, радующий глаз.', example: 'эстетичный вид, эстетичный дизайн' },
      { word: 'эстетический', meaning: 'Относящийся к эстетике, чувству прекрасного, восприятию красоты.', example: 'эстетический вкус, эстетическое воспитание' }
    ],
    drillSentence: 'Чтение классической литературы формирует у школьников тонкий ___ вкус.',
    correctWord: 'эстетический',
    explanation: 'Относящийся к категории прекрасного — эстетический вкус («эстетичный» — красивый внешне).'
  },
  {
    id: 'effektnyj-effektivnyj',
    title: 'Эффектный — эффективный',
    words: [
      { word: 'эффектный', meaning: 'Производящий сильное впечатление, яркий, зрелищный.', example: 'эффектный жест, эффектный финал' },
      { word: 'эффективный', meaning: 'Дающий нужный результат, действенный.', example: 'эффективный способ, эффективное лекарство' }
    ],
    drillSentence: 'Химики разработали ___ способ очистки воды от тяжёлых металлов.',
    correctWord: 'эффективный',
    explanation: 'Приносящий высокий практический результат способ — эффективный («эффектный» — зрелищный).'
  },
  {
    id: 'bezozvetnyj-otvetstvennyj',
    title: 'Безответный — ответственный',
    words: [
      { word: 'безответный', meaning: 'Не дающий ответа; кроткий, покорный.', example: 'безответная любовь, безответный вопрос' },
      { word: 'ответственный', meaning: 'Наделённый ответственностью; добросовестный, важный.', example: 'ответственный работник, ответственный момент' }
    ],
    drillSentence: 'В команде он проявил себя как самый ___ и надёжный организатор.',
    correctWord: 'ответственный',
    explanation: 'Добросовестный, принимающий на себя обязательства — ответственный.'
  },
  {
    id: 'blagotvornyj-blagotvoritelnyj',
    title: 'Благотворный — благотворительный',
    words: [
      { word: 'благотворный', meaning: 'Оказывающий хорошее, полезное влияние.', example: 'благотворный климат, благотворное влияние' },
      { word: 'благотворительный', meaning: 'Связан с безвозмездной помощью нуждающимся.', example: 'благотворительный фонд, благотворительный концерт' }
    ],
    drillSentence: 'Горный воздух оказал на здоровье путешественников ___ эффект.',
    correctWord: 'благотворный',
    explanation: 'Полезный для здоровья эффект — благотворный («благотворительный» — связанный с пожертвованиями).'
  },
  {
    id: 'bednyj-bedstvennyj',
    title: 'Бедный — бедственный',
    words: [
      { word: 'бедный', meaning: 'Неимущий; скудный, небогатый.', example: 'бедный район, бедный словарный запас' },
      { word: 'бедственный', meaning: 'Тяжёлый, грозящий бедой, катастрофический.', example: 'бедственное положение, бедственный исход' }
    ],
    drillSentence: 'Из-за засухи регион попал в тяжёлый и ___ период неурожая.',
    correctWord: 'бедственный',
    explanation: 'Критически тяжёлый, грозящий бедой — бедственный («бедный» — неимущий или скудный).'
  },
  {
    id: 'vysokij-vysotnyj',
    title: 'Высокий — высотный',
    words: [
      { word: 'высокий', meaning: 'Значительный по росту, положению, уровню.', example: 'высокий уровень, высокий гость' },
      { word: 'высотный', meaning: 'Расположенный на большой высоте или имеющий много этажей.', example: 'высотный дом, высотный полёт' }
    ],
    drillSentence: 'В центре мегаполиса построили новый ___ квартал из небоскрёбов.',
    correctWord: 'высотный',
    explanation: 'Состоящий из многоэтажных зданий, уходящих ввысь — высотный.'
  },
  {
    id: 'gordelivyj-gordyj',
    title: 'Горделивый — гордый',
    words: [
      { word: 'горделивый', meaning: 'Преисполненный надменности, подчёркнуто важный.', example: 'горделивый вид, горделивая осанка' },
      { word: 'гордый', meaning: 'Испытывающий чувство собственного достоинства или гордости.', example: 'гордый человек, гордый взгляд' }
    ],
    drillSentence: 'Олень вскинул голову, сохраняя свой величественный и ___ вид.',
    correctWord: 'горделивый',
    explanation: 'Подчёркнуто важный, величественный вид или осанка — горделивый.'
  },
  {
    id: 'delikatnyj-delovytyj',
    title: 'Длинный — длительный',
    words: [
      { word: 'длинный', meaning: 'Имеющий большую протяжённость в пространстве или во времени.', example: 'длинный коридор, длинный рассказ' },
      { word: 'длительный', meaning: 'Продолжающийся долгое время (о процессе, явлении).', example: 'длительный отпуск, длительный процесс' }
    ],
    drillSentence: 'После болезни пациенту потребовался ___ курс реабилитации.',
    correctWord: 'длительный',
    explanation: 'Продолжительный по времени процесс — длительный («длинный» — чаще о протяжённости предмета).'
  },
  {
    id: 'zavislivyj-zavidnyj',
    title: 'Завистливый — завидный',
    words: [
      { word: 'завистливый', meaning: 'Склонный к зависти (о человеке, взгляде).', example: 'завистливый сосед, завистливый взгляд' },
      { word: 'завидный', meaning: 'Достойный зависти, вызывающий восхищение; очень хороший.', example: 'завидный успех, завидное здоровье' }
    ],
    drillSentence: 'Несмотря на возраст, дедушка сохранил ___ оптимизм и бодрость духа.',
    correctWord: 'завидный',
    explanation: 'Превосходный, вызывающий уважение — завидный («завистливый» — испытывающий зависть).'
  },
  {
    id: 'zemelnyj-zemlyanoj-zemlyanistyj',
    title: 'Земельный — земляной — землянистый',
    words: [
      { word: 'земельный', meaning: 'Относящийся к земле как участку, собственности или угодью.', example: 'земельный участок, земельный налог' },
      { word: 'земляной', meaning: 'Сделанный из земли или живущий в земле.', example: 'земляной вал, земляной орех' },
      { word: 'землянистый', meaning: 'Серовато-бурого оттенка, цвета земли (обычно о лице).', example: 'землянистый цвет лица' }
    ],
    drillSentence: 'Вокруг старинной крепости сохранился высокий ___ вал.',
    correctWord: 'земляной',
    explanation: 'Насыпанный из земли вал — земляной («земельный» — правовой/хозяйственный, о наделе).'
  },
  {
    id: 'krasochnyj-krasivyj',
    title: 'Критичный — критический',
    words: [
      { word: 'критичный', meaning: 'Способный строго оценивать, требовательный.', example: 'критичный ум, критичный взгляд' },
      { word: 'критический', meaning: 'Связанный с критикой; переломный, опасный.', example: 'критический момент, критический отзыв' }
    ],
    drillSentence: 'Альпинисты преодолели ___ участок маршрута перед самым рассветом.',
    correctWord: 'критический',
    explanation: 'Опасный, переломный момент или участок — критический («критичный» — строгий в оценках).'
  },
  {
    id: 'neudachnyj-neudachlivyj',
    title: 'Неудачный — неудачливый',
    words: [
      { word: 'неудачный', meaning: 'Не принёсший успеха, плох по результату (о действии, вещи).', example: 'неудачный день, неудачный выбор' },
      { word: 'неудачливый', meaning: 'Преследуемый неудачами, невезучий (о человеке).', example: 'неудачливый охотник, неудачливый игрок' }
    ],
    drillSentence: 'Из-за спешки первый дубль сцены оказался слишком ___ и его пересняли.',
    correctWord: 'неудачный',
    explanation: 'Неуспешный по результату дубль — неудачный («неудачливый» характеризует человека).'
  },
  {
    id: 'obidet-obidnyj',
    title: 'Обидный — обидчивый',
    words: [
      { word: 'обидный', meaning: 'Причиняющий обиду, досадный.', example: 'обидный проигрыш, обидное слово' },
      { word: 'обидчивый', meaning: 'Легко обижающийся, ранимый.', example: 'обидчивый ребёнок, обидчивый характер' }
    ],
    drillSentence: 'Команда потерпела очень ___ проигрыш на последних секундах матча.',
    correctWord: 'обидный',
    explanation: 'Досадный, вызывающий огорчение проигрыш — обидный («обидчивый» — свойство человека).'
  },
  {
    id: 'osvoenie-usvoenie',
    title: 'Освоение — усвоение',
    words: [
      { word: 'освоение', meaning: 'Включение в хозяйство, овладение новым пространством или делом.', example: 'освоение космоса, освоение профессии' },
      { word: 'усвоение', meaning: 'Запоминание и понимание учебного материала, переработка пищи.', example: 'усвоение знаний, усвоение правила' }
    ],
    drillSentence: 'Успешное ___ нового материала зависит от регулярного повторения.',
    correctWord: 'усвоение',
    explanation: 'Понимание и запоминание знаний — усвоение («освоение» — овладение пространством, технологией).'
  }
];
