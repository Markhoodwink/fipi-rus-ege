import fs from 'node:fs';
import path from 'node:path';
import * as cheerio from 'cheerio';
import { FipiAnswerProxy } from '../../server/services/fipiProxy.js';
import { normalizeUserAnswer } from '../../shared/answerNormalizer.js';

export const ROOT_DIR = path.resolve(import.meta.dirname, '..', '..');
export const TASKS_PATH = path.join(ROOT_DIR, 'data', 'tasks.json');
export const ANSWERS_PATH = path.join(ROOT_DIR, 'data', 'answers.json');
export const VERIFIED_CACHE_PATH = path.join(ROOT_DIR, 'data', 'verified-answers.json');
export const ENV_LOCAL_PATH = path.join(ROOT_DIR, '.env.local');

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Безопасно читает ключ из process.env или .env.local, никогда не выводя его в логи.
 */
export function loadEnvKey(keyName) {
  if (process.env[keyName] && process.env[keyName].trim()) {
    return process.env[keyName].trim();
  }
  if (!fs.existsSync(ENV_LOCAL_PATH)) return '';
  const content = fs.readFileSync(ENV_LOCAL_PATH, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const name = line.slice(0, eqIdx).trim();
    if (name !== keyName) continue;
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1).trim();
    }
    return val;
  }
  return '';
}

export function loadTasks() {
  const raw = JSON.parse(fs.readFileSync(TASKS_PATH, 'utf8'));
  return Array.isArray(raw.tasks) ? raw.tasks : [];
}

export function isAutoCheckableTask(task) {
  return Boolean(task && task.egeNumber !== 27 && task.answerType !== 'extended' && task.fipiCheckPayload?.guid);
}

export function loadAnswersDb() {
  if (!fs.existsSync(ANSWERS_PATH)) {
    return { schemaVersion: 1, updatedAt: new Date().toISOString(), answers: {} };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(ANSWERS_PATH, 'utf8'));
    return {
      schemaVersion: Number(raw.schemaVersion) || 1,
      updatedAt: raw.updatedAt || new Date().toISOString(),
      answers: raw.answers && typeof raw.answers === 'object' ? raw.answers : {},
    };
  } catch {
    return { schemaVersion: 1, updatedAt: new Date().toISOString(), answers: {} };
  }
}

export function saveAnswersDb(db) {
  const sortedAnswers = {};
  for (const key of Object.keys(db.answers || {}).sort()) {
    sortedAnswers[key] = db.answers[key];
  }
  const payload = {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    answers: sortedAnswers,
  };
  const tmpPath = `${ANSWERS_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  fs.renameSync(tmpPath, ANSWERS_PATH);
}

/**
 * Очищает HTML задания ФИПИ в компактный читаемый текст с сохранением структуры,
 * таблиц и выделений.
 */
export function htmlToCompactText(html) {
  if (!html) return '';
  const $ = cheerio.load(html);
  $('script, style').remove();

  // Сохраняем таблицы как строки через " | "
  $('table').each((_, tbl) => {
    const rows = [];
    $(tbl)
      .find('tr')
      .each((__, tr) => {
        const cells = [];
        $(tr)
          .find('th, td')
          .each((___, cell) => {
            cells.push($(cell).text().replace(/\s+/g, ' ').trim());
          });
        if (cells.some(Boolean)) {
          rows.push(cells.join(' | '));
        }
      });
    $(tbl).replaceWith(`\n${rows.join('\n')}\n`);
  });

  // Выделенные слова (важно для №4 ударений, №5 паронимов, №7 грамматики, №13-14, №24-26)
  $('u').each((_, el) => {
    const t = $(el).text();
    if (t.trim()) $(el).replaceWith(`_${t}_`);
  });
  $('b, strong').each((_, el) => {
    const t = $(el).text();
    if (t.trim()) $(el).replaceWith(`**${t}**`);
  });

  $('br').replaceWith('\n');
  $('p, div, li').each((_, el) => {
    $(el).append('\n');
  });

  return $.text()
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function formatTaskForSolver(task, { includeSourceText = true } = {}) {
  const parts = [];
  if (includeSourceText && task.sourceTextHtml) {
    parts.push(`[ИСХОДНЫЙ ТЕКСТ]\n${htmlToCompactText(task.sourceTextHtml)}`);
  }
  parts.push(`[УСЛОВИЕ]\n${htmlToCompactText(task.html)}`);

  if (task.answerType === 'choice' && Array.isArray(task.options) && task.options.length > 0) {
    const optLines = task.options.map((opt) => `${opt.number}) ${htmlToCompactText(opt.html)}`);
    parts.push(`[ВАРИАНТЫ ОТВЕТА (${task.fipiCheckPayload?.optionCount || task.options.length})]\n${optLines.join('\n')}`);
  }

  if (task.answerType === 'matching' && Array.isArray(task.matchingSlots) && task.matchingSlots.length > 0) {
    const slotsDesc = task.matchingSlots
      .map((s) => `${s.label}: [${(s.choices || []).join(',')}]`)
      .join('; ');
    parts.push(`[СООТВЕТСТВИЕ]\n${slotsDesc}`);
  }

  return parts.join('\n\n');
}

/**
 * Генерирует безопасные нормализованные варианты кандидата перед отправкой в ФИПИ.
 */
export function expandCandidateVariants(rawCandidates, task) {
  const seen = new Set();
  const out = [];
  const normMeta = {
    answerType: task.answerType,
    optionCount: task.fipiCheckPayload?.optionCount,
  };

  const add = (val) => {
    if (val === null || val === undefined) return;
    const str = String(val).trim();
    if (!str) return;
    const key = str.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(str);
  };

  for (const cand of rawCandidates || []) {
    if (cand === null || cand === undefined) continue;
    const raw = String(cand).trim();
    if (!raw) continue;
    const norm = normalizeUserAnswer(raw, normMeta);
    if (task.answerType === 'choice' || task.answerType === 'matching') {
      if (norm) add(norm);
    } else {
      // Для краткого ответа сначала пробуем канонический вид (без пробелов/знаков), затем исходный
      if (norm) add(norm);
      if (raw.toLowerCase() !== norm) {
        add(raw.toLowerCase());
      }
      // Если есть буква ё, также пробуем вариант с ё (на случай если ФИПИ требует именно ё или е)
      if (raw.includes('ё') || raw.includes('Ё')) {
        add(raw.toLowerCase().replace(/\s+/g, ''));
      }
    }
  }
  return out;
}

/**
 * Проверяет массив кандидатов по очереди через живой ФИПИ solve.php.
 * Останавливается сразу после первого подтверждённого ответа.
 */
export async function verifyCandidatesAgainstFipi(proxy, task, rawCandidates, options = {}) {
  const delayMs = options.delayMs ?? 180;
  const maxAttemptsPerTask = options.maxCandidates ?? 8;
  const candidates = expandCandidateVariants(rawCandidates, task).slice(0, maxAttemptsPerTask);

  let networkErrors = 0;
  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    if (i > 0 && delayMs > 0) {
      await sleep(delayMs);
    }
    const res = await proxy.verify(task, candidate);
    if (res.ok && res.correct === true) {
      const norm = normalizeUserAnswer(candidate, {
        answerType: task.answerType,
        optionCount: task.fipiCheckPayload?.optionCount,
      });
      return {
        verified: true,
        primaryAnswer: task.answerType === 'choice' || task.answerType === 'matching' ? norm || candidate : candidate,
        normalizedAnswer: norm || candidate,
        triedCount: i + 1,
      };
    }
    if (!res.ok) {
      networkErrors++;
      // Пауза при временной проблеме с ФИПИ
      await sleep(800);
    }
  }

  return {
    verified: false,
    primaryAnswer: null,
    normalizedAnswer: null,
    triedCount: candidates.length,
    networkErrors,
  };
}

export function upsertVerifiedEntry(db, fipiId, { primaryAnswer, acceptedAnswers = [], explanation = '', source }) {
  const key = String(fipiId).toUpperCase();
  const existing = db.answers[key];
  const mergedAccepted = [];
  for (const val of [primaryAnswer, ...acceptedAnswers, ...(existing?.acceptedAnswers || [])]) {
    const clean = typeof val === 'string' ? val.trim() : '';
    if (clean && !mergedAccepted.includes(clean)) {
      mergedAccepted.push(clean);
    }
  }
  const cleanExplanation =
    (typeof explanation === 'string' && explanation.trim()) ||
    (existing?.explanation && existing.explanation.trim()) ||
    '';

  db.answers[key] = {
    primaryAnswer: primaryAnswer || existing?.primaryAnswer || mergedAccepted[0],
    acceptedAnswers: mergedAccepted,
    explanation: cleanExplanation,
    source: source || existing?.source || 'fipi_cache',
    verifiedAt: new Date().toISOString(),
  };
}

export function createFipiProxy() {
  return new FipiAnswerProxy();
}
