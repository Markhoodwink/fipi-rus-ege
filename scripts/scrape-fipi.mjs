import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import crypto from 'node:crypto';
import * as cheerio from 'cheerio';
import { FIPI_PROJ_ID, FIPI_BANK_URL, EGE_META_BY_NUMBER } from '../shared/egeMeta.js';
import { classifyEgeTask } from '../shared/egeClassifier.js';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const ASSETS_DIR = path.join(ROOT_DIR, 'public', 'fipi-assets');
const CHECKPOINT_FILE = path.join(DATA_DIR, '.scrape-checkpoint.json');
const OUTPUT_FILE = path.join(DATA_DIR, 'tasks.json');

const PAGE_SIZE = 50;
const DELAY_MS = 400;
const MAX_RETRIES = 4;

// Ограниченный HTTPS-агент с отключённой проверкой TLS только для запросов к ege.fipi.ru
const fipiAgent = new https.Agent({
  rejectUnauthorized: false,
  keepAlive: true,
});

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fipiRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const req = https.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || 443,
        path: parsed.pathname + parsed.search,
        method: options.method || 'GET',
        agent: fipiAgent,
        timeout: options.timeout || 25000,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'ru-RU,ru;q=0.9',
          ...(options.headers || {}),
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
            buf: Buffer.concat(chunks),
          });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error(`Timeout requesting ${url}`));
    });
    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

async function fetchWithRetry(url, options = {}) {
  let lastErr = null;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fipiRequest(url, options);
      if (res.status >= 200 && res.status < 400) {
        return res;
      }
      lastErr = new Error(`HTTP ${res.status} for ${url}`);
    } catch (err) {
      lastErr = err;
    }
    const backoff = DELAY_MS * Math.pow(2, attempt);
    console.warn(`  [повтор ${attempt}/${MAX_RETRIES}] ${lastErr.message}, ждём ${backoff}мс...`);
    await sleep(backoff);
  }
  throw lastErr;
}

function decodeWin1251(buf, contentType = '') {
  const ct = String(contentType).toLowerCase();
  const encoding = ct.includes('utf-8') ? 'utf-8' : 'windows-1251';
  return new TextDecoder(encoding).decode(buf);
}

/**
 * Скачивает картинку с ФИПИ и возвращает локальный путь `fipi-assets/<filename>`.
 */
const downloadedImages = new Map();
async function mirrorImage(relativeOrAbsUrl, filesAbsLocation, cookie) {
  let targetUrl = relativeOrAbsUrl.trim();
  if (!targetUrl || targetUrl.startsWith('data:')) return null;
  if (targetUrl.includes('loading_spinner') || targetUrl.includes('icon.png')) return null;

  if (!/^https?:\/\//i.test(targetUrl)) {
    // Разрешаем относительно корня ege.fipi.ru
    let cleaned = targetUrl.replace(/^(\.\.\/)+/, '').replace(/^\/+/, '');
    if (filesAbsLocation && !cleaned.startsWith('docs/') && !cleaned.startsWith('bank/')) {
      cleaned = filesAbsLocation.replace(/^\/+/, '') + cleaned;
    }
    targetUrl = `https://ege.fipi.ru/${cleaned}`;
  }

  if (downloadedImages.has(targetUrl)) {
    return downloadedImages.get(targetUrl);
  }

  try {
    const res = await fetchWithRetry(targetUrl, {
      headers: cookie ? { Cookie: cookie } : {},
      timeout: 15000,
    });
    const extMatch = targetUrl.match(/\.(png|jpe?g|gif|webp|svg)(?:$|\?)/i);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'png';
    const hash = crypto.createHash('sha1').update(targetUrl).digest('hex').slice(0, 14);
    const filename = `${hash}.${ext}`;
    fs.mkdirSync(ASSETS_DIR, { recursive: true });
    fs.writeFileSync(path.join(ASSETS_DIR, filename), res.buf);
    const localPath = `fipi-assets/${filename}`;
    downloadedImages.set(targetUrl, localPath);
    return localPath;
  } catch (err) {
    console.warn(`  [warn] Не удалось скачать изображение ${targetUrl}: ${err.message}`);
    return null;
  }
}

/**
 * Очищает HTML задания ФИПИ, сохраняя учебное форматирование (ударения, жирный/курсив/подчёркивание,
 * таблицы, нумерованные предложения, пропуски), и удаляя скрипты/мусорные атрибуты MS Word.
 */
async function sanitizeFipiHtml(rawHtml, filesAbsLocation, cookie) {
  if (!rawHtml) return '';

  // Заменяем ShowPictureQ(...) / ShowPictureQBL(...) до парсинга cheerio
  let prepared = rawHtml.replace(
    /<script[^>]*>[\s\S]*?ShowPicture[A-Za-z0-9]*\(\s*['"]([^'"]+)['"](?:,\s*['"]([^'"]*)['"])?[\s\S]*?<\/script>/gi,
    (_m, src, alt) => `<img src="${src}" alt="${(alt || '').replace(/"/g, '&quot;')}" />`
  );

  // Преобразуем сломанный MathML-маркер ФИПИ (например <m:math>...&#xFFFD;...</m:math>)
  prepared = prepared.replace(/<m:math[\s\S]*?<\/m:math>/gi, '');

  const $ = cheerio.load(`<div id="__root">${prepared}</div>`, { decodeEntities: false });
  const root = $('#__root');

  root.find('script, style, iframe, object, embed, form, input, select, textarea, button').remove();
  root.find('a[name="_GoBack"]').remove();

  // Зеркалируем изображения
  const imgs = root.find('img').toArray();
  for (const el of imgs) {
    const $img = $(el);
    const src = $img.attr('src');
    const localSrc = src ? await mirrorImage(src, filesAbsLocation, cookie) : null;
    if (localSrc) {
      $img.attr('src', localSrc);
      $img.attr('loading', 'lazy');
      $img.removeAttr('border').removeAttr('align').removeAttr('vspace').removeAttr('hspace');
    } else {
      $img.remove();
    }
  }

  // Удаляем пустые отступные абзацы MS Word (<p>&nbsp;</p>)
  root.find('p').each((_i, el) => {
    const $p = $(el);
    const text = $p.text().replace(/\u00a0/g, '').trim();
    if (!text && $p.find('img, table').length === 0) {
      $p.remove();
    }
  });

  // Очищаем небезопасные и мусорные атрибуты, оставляя только семантические
  const allowedAttrs = new Set(['src', 'alt', 'loading', 'colspan', 'rowspan']);
  root.find('*').each((_i, el) => {
    const $el = $(el);
    const attrs = el.attribs || {};
    for (const attr of Object.keys(attrs)) {
      const lowerAttr = attr.toLowerCase();
      if (lowerAttr === 'align' && attrs[attr]?.toLowerCase() === 'right') {
        $el.attr('data-align', 'right');
      }
      if (!allowedAttrs.has(lowerAttr)) {
        $el.removeAttr(attr);
      }
    }
  });

  // Разворачиваем пустые обёрточные <span> без атрибутов
  root.find('span').each((_i, el) => {
    const $el = $(el);
    if (Object.keys(el.attribs || {}).length === 0) {
      $el.replaceWith($el.html() || '');
    }
  });

  return (root.html() || '').replace(/\s+\n/g, '\n').trim();
}

function htmlToPlainText(html) {
  if (!html) return '';
  const $ = cheerio.load(`<div>${html}</div>`);
  return $('div')
    .text()
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mapAnswerType(rawType, hasCheckboxes, hasSelects) {
  const lower = (rawType || '').toLowerCase();
  if (lower.includes('развернут') || lower.includes('развёрнут')) return 'extended';
  if (hasCheckboxes || lower.includes('выбор ответов')) return 'choice';
  if (hasSelects || lower.includes('соответств') || lower.includes('расстановка')) return 'matching';
  return 'short';
}

async function parseQuestionsPage(html, pageNum, state, cookie) {
  const $ = cheerio.load(html, { decodeEntities: false });
  const blocks = $('body > div.qblock').toArray();
  const pageTasks = [];

  for (const block of blocks) {
    const $block = $(block);
    const blockId = $block.attr('id') || '';
    const hint = $block.find('> div.hint').first().text().trim();

    // Извлекаем files_abs_location из скрипта внутри блока, если есть
    const blockRawHtml = $block.html() || '';
    const filesLocMatch = blockRawHtml.match(/files_abs_location\s*=\s*['"]([^'"]+)['"]/);
    const filesAbsLocation = filesLocMatch ? filesLocMatch[1] : '';

    // 1) Общий текст для группы заданий (нет id='q...', заголовок «Прочитайте текст...»)
    if (!blockId) {
      if (hint.toLowerCase().includes('прочитайте текст') || blockRawHtml.length > 200) {
        const clone = $block.clone();
        clone.find('> div.hint').remove();
        const cleanedSource = await sanitizeFipiHtml(clone.html() || '', filesAbsLocation, cookie);
        if (cleanedSource.length > 30) {
          state.pendingSourceText = cleanedSource;
        }
      }
      continue;
    }

    const fipiIdMatch = blockId.match(/^q([A-Z0-9]+)$/i);
    if (!fipiIdMatch) continue;
    const rawFipiId = fipiIdMatch[1];
    const fipiId = rawFipiId.toUpperCase();

    const $form =
      $block.find(`form[id="checkform${rawFipiId}"]`).first().length > 0
        ? $block.find(`form[id="checkform${rawFipiId}"]`).first()
        : $block.find('form[name^="checkform"]').first();
    const guid = $form.find('input[name="guid"]').val() || '';

    // Панель свойств #i<rawFipiId> (учитываем точный регистр ID, который выдаёт ФИПИ!)
    const $info =
      $(`#i${rawFipiId}`).length > 0
        ? $(`#i${rawFipiId}`)
        : $block.next('div[id^="i"]');
    const kesLines = [];
    $info.find('.task-info-content tr').each((_i, tr) => {
      const name = $(tr).find('td.param-name').text().trim();
      if (name.includes('КЭС')) {
        $(tr)
          .find('td.param-row div')
          .each((_j, div) => {
            const t = $(div).text().replace(/\s+/g, ' ').trim();
            if (t) kesLines.push(t);
          });
      }
    });

    const kesCodes = [];
    const themes = [];
    for (const line of kesLines) {
      const m = line.match(/^(\d+(?:\.\d+)*)\s+(.+)$/);
      if (m) {
        kesCodes.push(m[1]);
        themes.push(`${m[1]} ${m[2]}`);
      } else {
        themes.push(line);
      }
    }

    let rawAnswerType = '';
    $info.find('.task-info-content tr').each((_i, tr) => {
      const name = $(tr).find('td.param-name').text().trim();
      if (name.includes('Тип ответа')) {
        rawAnswerType = $(tr).find('td').last().text().trim();
      }
    });

    // Группа заданий (например: "2 (61B09B)")
    const groupText = $info.find('.number-in-group-text').text().trim();
    const groupMatch = groupText.match(/\(([A-Z0-9]+)\)/i);
    const groupId = groupMatch ? groupMatch[1].toUpperCase() : null;

    if (groupId && state.pendingSourceText && !state.groupTexts[groupId]) {
      state.groupTexts[groupId] = state.pendingSourceText;
    }
    const sourceTextHtml = groupId ? state.groupTexts[groupId] || state.pendingSourceText || null : null;
    if (!groupId) {
      state.pendingSourceText = null;
    }

    // Основное условие (td.cell_0)
    const promptCellHtml = $form.find('td.cell_0').first().html() || '';
    const promptHtml = await sanitizeFipiHtml(promptCellHtml, filesAbsLocation, cookie);

    // Варианты выбора (checkboxes)
    const options = [];
    const $distractors = $form.find('table.distractors-table tr.active-distractor');
    if ($distractors.length > 0) {
      for (let idx = 0; idx < $distractors.length; idx++) {
        const $tr = $($distractors[idx]);
        const optHtml = await sanitizeFipiHtml(
          $tr.find('td').last().html() || '',
          filesAbsLocation,
          cookie
        );
        options.push({ number: idx + 1, html: optHtml });
      }
    }

    // Соответствие (select name="ans0", "ans1", ...)
    const matchingSlots = [];
    const $selects = $form.find('select[name^="ans"]');
    if ($selects.length > 0) {
      const letters = ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж'];
      $selects.each((idx, sel) => {
        const $sel = $(sel);
        const vals = $sel
          .find('option')
          .toArray()
          .map((o) => $(o).attr('value') || '')
          .filter((v) => v && v !== '' && v !== '0');
        matchingSlots.push({
          label: letters[idx] || String(idx + 1),
          choices: vals.length > 0 ? vals : ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
        });
      });
    }

    const answerType = mapAnswerType(rawAnswerType, options.length > 0, matchingSlots.length > 0);
    const hasAutoCheck =
      answerType !== 'extended' && $info.find('.answer-button').length > 0 && Boolean(guid);

    const promptPlain = htmlToPlainText(promptHtml);
    const optionsPlain = options.map((o) => `${o.number}) ${htmlToPlainText(o.html)}`).join(' ');
    const fullPlainForClassifier = `${promptPlain} ${optionsPlain}`.trim();

    const classified = classifyEgeTask({
      plainText: fullPlainForClassifier,
      kesCodes,
      themes,
      answerType,
      hasSourceText: Boolean(sourceTextHtml),
      hint,
    });

    const plainPreview =
      promptPlain.length > 260 ? `${promptPlain.slice(0, 257).trim()}…` : promptPlain;

    pageTasks.push({
      id: fipiId,
      fipiId,
      egeNumber: classified.egeNumber,
      egeTitle: classified.egeTitle,
      kesCodes,
      themes,
      rawAnswerType,
      answerType,
      hint,
      html: promptHtml,
      options,
      matchingSlots,
      sourceTextHtml,
      groupId,
      hasSourceText: Boolean(sourceTextHtml),
      plainTextPreview: plainPreview,
      searchText: `${fipiId} ${promptPlain} ${optionsPlain} ${themes.join(' ')}`.toLowerCase(),
      fipiCheckPayload: hasAutoCheck
        ? {
            guid,
            proj: FIPI_PROJ_ID,
            mode: answerType,
            optionCount: options.length || undefined,
            slotCount: matchingSlots.length || undefined,
          }
        : null,
      bankOrder: (pageNum - 1) * PAGE_SIZE + pageTasks.length + 1,
    });
  }

  return pageTasks;
}

async function openFipiSession() {
  const res = await fetchWithRetry(FIPI_BANK_URL);
  const cookies = (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]);
  const cookie = cookies.join('; ');
  if (!cookie) {
    throw new Error('Не удалось получить PHPSESSID от ege.fipi.ru');
  }
  return cookie;
}

async function fetchPageHtml(pageNum, cookie) {
  const body = `search=1&pagesize=${PAGE_SIZE}&proj=${FIPI_PROJ_ID}&page=${pageNum}`;
  const res = await fetchWithRetry('https://ege.fipi.ru/bank/questions.php', {
    method: 'POST',
    headers: {
      Cookie: cookie,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': String(Buffer.byteLength(body)),
      Referer: FIPI_BANK_URL,
    },
    body,
  });
  return decodeWin1251(res.buf, res.headers['content-type']);
}

function saveCheckpoint(checkpoint) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CHECKPOINT_FILE, JSON.stringify(checkpoint), 'utf8');
}

function loadCheckpoint() {
  if (!fs.existsSync(CHECKPOINT_FILE)) return null;
  try {
    return JSON.parse(fs.readFileSync(CHECKPOINT_FILE, 'utf8'));
  } catch {
    return null;
  }
}

async function main() {
  const forceFresh = process.argv.includes('--fresh');
  const maxPagesArg = process.argv.find((a) => a.startsWith('--max-pages='));
  const maxPagesLimit = maxPagesArg ? Number(maxPagesArg.split('=')[1]) : Infinity;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(ASSETS_DIR, { recursive: true });

  console.log('Подключение к открытому банку ФИПИ ЕГЭ по русскому языку...');
  const cookie = await openFipiSession();
  console.log('Сессия ФИПИ установлена.');

  let checkpoint = !forceFresh ? loadCheckpoint() : null;
  const tasksById = new Map();
  const state = {
    pendingSourceText: null,
    groupTexts: checkpoint?.groupTexts || {},
  };

  if (checkpoint?.tasks?.length) {
    for (const t of checkpoint.tasks) {
      tasksById.set(t.fipiId, t);
    }
    console.log(
      `Загружен чекпоинт: страница ${checkpoint.lastPage}, уже собрано ${tasksById.size} заданий.`
    );
  }

  // Первая страница для определения общего количества заданий
  const firstHtml = await fetchPageHtml(1, cookie);
  const countMatch = firstHtml.match(/setQCount\(\s*(\d+)/);
  const totalInBank = countMatch ? Number(countMatch[1]) : 2140;
  const totalPages = Math.min(Math.ceil(totalInBank / PAGE_SIZE), maxPagesLimit);

  console.log(`Всего в банке ФИПИ: ${totalInBank} заданий (${totalPages} страниц по ${PAGE_SIZE}).`);

  const startPage = checkpoint?.lastPage ? checkpoint.lastPage + 1 : 1;

  if (startPage === 1) {
    const p1Tasks = await parseQuestionsPage(firstHtml, 1, state, cookie);
    for (const t of p1Tasks) tasksById.set(t.fipiId, t);
    console.log(`Страница 1/${totalPages}: +${p1Tasks.length} заданий (всего ${tasksById.size})`);
  }

  for (let page = Math.max(2, startPage); page <= totalPages; page++) {
    await sleep(DELAY_MS);
    const html = await fetchPageHtml(page, cookie);
    const pageTasks = await parseQuestionsPage(html, page, state, cookie);
    for (const t of pageTasks) {
      tasksById.set(t.fipiId, t);
    }

    if (page % 5 === 0 || page === totalPages) {
      console.log(
        `Страница ${page}/${totalPages}: +${pageTasks.length} заданий (всего ${tasksById.size}, изображений ${downloadedImages.size})`
      );
      saveCheckpoint({
        lastPage: page,
        totalPages,
        groupTexts: state.groupTexts,
        tasks: Array.from(tasksById.values()),
      });
    }
  }

  // Пост-обработка: допривязываем тексты для групп, если текст оказался на другой странице
  const allTasks = Array.from(tasksById.values()).sort((a, b) => a.bankOrder - b.bankOrder);
  for (const task of allTasks) {
    if (task.groupId && !task.sourceTextHtml && state.groupTexts[task.groupId]) {
      task.sourceTextHtml = state.groupTexts[task.groupId];
      task.hasSourceText = true;
    }
  }

  // Собираем метаданные и статистику
  const countByEgeNumber = {};
  for (let i = 1; i <= 27; i++) countByEgeNumber[i] = 0;
  let unclassifiedCount = 0;

  const themeCountMap = new Map();
  const answerTypeCounts = { short: 0, choice: 0, matching: 0, extended: 0 };

  for (const task of allTasks) {
    if (task.egeNumber && countByEgeNumber[task.egeNumber] !== undefined) {
      countByEgeNumber[task.egeNumber]++;
    } else {
      unclassifiedCount++;
    }
    answerTypeCounts[task.answerType] = (answerTypeCounts[task.answerType] || 0) + 1;
    for (const theme of task.themes) {
      themeCountMap.set(theme, (themeCountMap.get(theme) || 0) + 1);
    }
  }

  const themes = Array.from(themeCountMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true }));

  const output = {
    meta: {
      scrapedAt: new Date().toISOString(),
      sourceUrl: FIPI_BANK_URL,
      projId: FIPI_PROJ_ID,
      totalInBank,
      totalTasks: allTasks.length,
      unclassifiedCount,
      mirroredImages: downloadedImages.size,
      countByEgeNumber,
      answerTypeCounts,
      themes,
    },
    tasks: allTasks,
  };

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output), 'utf8');
  if (fs.existsSync(CHECKPOINT_FILE)) {
    fs.unlinkSync(CHECKPOINT_FILE);
  }

  console.log('\n=== СБОР БАЗЫ ЗАВЕРШЁН ===');
  console.log(`Сохранено заданий: ${allTasks.length} (неклассифицировано: ${unclassifiedCount})`);
  console.log('Распределение по номерам ЕГЭ:');
  for (let i = 1; i <= 27; i++) {
    const title = EGE_META_BY_NUMBER[i]?.shortTitle || '';
    console.log(`  №${String(i).padStart(2, ' ')} (${title}): ${countByEgeNumber[i]}`);
  }
}

main().catch((err) => {
  console.error('Ошибка при сборе базы ФИПИ:', err);
  process.exit(1);
});
