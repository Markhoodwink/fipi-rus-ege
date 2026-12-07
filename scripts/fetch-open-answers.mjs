#!/usr/bin/env node
/**
 * Stage A: Поиск ответов по открытым общедоступным банкам ЕГЭ по 6-символьному fipiId
 * с ОБЯЗАТЕЛЬНОЙ проверкой каждого кандидата через живой ФИПИ solve.php.
 *
 * Использование:
 *   node scripts/fetch-open-answers.mjs --probe 12
 *   node scripts/fetch-open-answers.mjs --limit 200 --delay 500
 */
import * as cheerio from 'cheerio';
import {
  createFipiProxy,
  isAutoCheckableTask,
  loadAnswersDb,
  loadTasks,
  saveAnswersDb,
  sleep,
  upsertVerifiedEntry,
  verifyCandidatesAgainstFipi,
} from './lib/answerPipeline.mjs';

function parseArgs(argv) {
  const args = { probe: 0, limit: 0, delay: 500 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--probe') args.probe = Number(argv[++i]) || 12;
    else if (argv[i] === '--limit') args.limit = Number(argv[++i]) || 0;
    else if (argv[i] === '--delay') args.delay = Number(argv[++i]) || 500;
  }
  return args;
}

async function fetchWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ru-RU,ru;q=0.9',
      },
    });
    if (!res.ok) return { ok: false, status: res.status, text: '' };
    const text = await res.text();
    return { ok: true, status: res.status, text };
  } catch (err) {
    return { ok: false, status: 0, error: err instanceof Error ? err.message : String(err), text: '' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Пробует найти кандидаты ответов на открытой странице поиска РЕШУ ЕГЭ (без авторизации).
 */
async function lookupSdamgia(fipiId) {
  const url = `https://rus-ege.sdamgia.ru/search?search=${encodeURIComponent(fipiId)}`;
  const res = await fetchWithTimeout(url, 8000);
  if (!res.ok || !res.text) {
    return { candidates: [], status: res.status, blocked: res.status === 403 || res.status === 429 };
  }
  const lower = res.text.toLowerCase();
  if (lower.includes('captcha') || lower.includes('smartcaptcha') || lower.includes('verify you are human')) {
    return { candidates: [], status: res.status, blocked: true };
  }

  const $ = cheerio.load(res.text);
  const candidates = [];

  $('.answer, .prob_answer, .solution').each((_, el) => {
    const txt = $(el).text().replace(/\s+/g, ' ').trim();
    const match = txt.match(/Ответ:\s*([^\n\r.;]+)/i);
    if (match && match[1]) {
      const parts = match[1].split(/[|,;/]|или/i).map((s) => s.trim()).filter(Boolean);
      for (const p of parts) {
        if (p.length <= 40 && !candidates.includes(p)) candidates.push(p);
      }
    }
  });

  // Фолбэк: явное "Ответ: ..." рядом с блоком задачи
  if (candidates.length === 0) {
    const bodyText = $.text();
    const re = /Ответ:\s*([А-Яа-яЁё0-9\- ]{1,35})/g;
    let m;
    while ((m = re.exec(bodyText)) !== null && candidates.length < 6) {
      const val = m[1].trim();
      if (val && !candidates.includes(val)) candidates.push(val);
    }
  }

  return { candidates, status: res.status, blocked: false };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const tasks = loadTasks().filter(isAutoCheckableTask);
  const db = loadAnswersDb();
  const unsolved = tasks.filter((t) => !db.answers[t.fipiId]);

  const targetCount = args.probe > 0 ? Math.min(args.probe, unsolved.length) : args.limit > 0 ? Math.min(args.limit, unsolved.length) : unsolved.length;
  const slice = unsolved.slice(0, targetCount);

  console.log(`[Stage A] Всего автопроверяемых заданий: ${tasks.length}, нерешённых: ${unsolved.length}`);
  console.log(`[Stage A] Режим: ${args.probe > 0 ? `probe (${slice.length} заданий)` : `run (${slice.length} заданий)`}, пауза ${args.delay} мс`);

  if (slice.length === 0) {
    console.log('[Stage A] Все автопроверяемые задания уже решены!');
    return;
  }

  const proxy = createFipiProxy();
  let checked = 0;
  let foundCandidates = 0;
  let verified = 0;
  let blockedCount = 0;

  for (const task of slice) {
    checked++;
    const lookup = await lookupSdamgia(task.fipiId);
    if (lookup.blocked) {
      blockedCount++;
      console.log(`[Stage A] ${task.fipiId} (№${task.egeNumber}): источник заблокировал запрос (HTTP ${lookup.status})`);
      if (blockedCount >= 3) {
        console.log('[Stage A] Открытый источник блокирует автоматические запросы (3+ блокировок) — корректно завершаем Stage A.');
        break;
      }
      await sleep(args.delay);
      continue;
    }

    if (lookup.candidates.length > 0) {
      foundCandidates++;
      const fipiRes = await verifyCandidatesAgainstFipi(proxy, task, lookup.candidates, { delayMs: 180 });
      if (fipiRes.verified) {
        verified++;
        upsertVerifiedEntry(db, task.fipiId, {
          primaryAnswer: fipiRes.primaryAnswer,
          acceptedAnswers: [fipiRes.primaryAnswer],
          explanation: '',
          source: 'open_bank_verified',
        });
        console.log(`[Stage A] OK ${task.fipiId} (№${task.egeNumber}) -> "${fipiRes.primaryAnswer}" (подтверждено ФИПИ)`);
        if (verified % 15 === 0) {
          saveAnswersDb(db);
        }
      } else {
        console.log(`[Stage A] MISS ${task.fipiId} (№${task.egeNumber}): кандидаты [${lookup.candidates.slice(0, 3).join(', ')}] не приняты ФИПИ`);
      }
    } else {
      console.log(`[Stage A] NONE ${task.fipiId} (№${task.egeNumber}): кандидатов не найдено (HTTP ${lookup.status})`);
    }

    await sleep(args.delay);
  }

  if (verified > 0) {
    saveAnswersDb(db);
  }

  const hitRate = checked > 0 ? Math.round((verified / checked) * 100) : 0;
  console.log(`[Stage A] Итог: проверено ${checked}, найдено кандидатов ${foundCandidates}, подтверждено ФИПИ ${verified} (${hitRate}%).`);
  if (args.probe > 0 && hitRate < 10) {
    console.log('[Stage A] Пробный запуск дал <10% совпадений — переходим к Stage B (Gemini API + живой ФИПИ).');
  }
}

main().catch((err) => {
  console.error('[Stage A] Критическая ошибка:', err instanceof Error ? err.message : err);
  process.exit(1);
});
