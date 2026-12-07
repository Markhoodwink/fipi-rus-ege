#!/usr/bin/env node
/**
 * Stage B: Возобновляемый решатель на базе Gemini API + обязательная проверка через живой ФИПИ solve.php.
 *
 * Безопасность:
 *   - Читает GEMINI_API_KEY из process.env или .env.local.
 *   - НИКОГДА не выводит и не логирует сам ключ.
 *
 * Использование:
 *   node scripts/solve-bank.mjs --probe
 *   node scripts/solve-bank.mjs --batch-size 10
 *   node scripts/solve-bank.mjs --retry-unsolved --batch-size 6
 *   node scripts/solve-bank.mjs --backfill-explanations --batch-size 12
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import {
  createFipiProxy,
  formatTaskForSolver,
  htmlToCompactText,
  isAutoCheckableTask,
  loadAnswersDb,
  loadEnvKey,
  loadTasks,
  saveAnswersDb,
  sleep,
  upsertVerifiedEntry,
  verifyCandidatesAgainstFipi,
} from './lib/answerPipeline.mjs';

const NOTIFY_SCRIPT = 'C:\\Users\\markb\\tg-notify.mjs';

function parseArgs(argv) {
  const args = {
    probe: false,
    batchSize: 10,
    limit: 0,
    retryUnsolved: false,
    backfillExplanations: false,
    egeNumbers: [],
    fipiDelayMs: 160,
    apiDelayMs: 350,
    notifyEvery: 450,
    modelOverride: '',
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--probe') args.probe = true;
    else if (a === '--batch-size') args.batchSize = Math.max(1, Math.min(20, Number(argv[++i]) || 10));
    else if (a === '--limit') args.limit = Math.max(0, Number(argv[++i]) || 0);
    else if (a === '--retry-unsolved') args.retryUnsolved = true;
    else if (a === '--backfill-explanations') args.backfillExplanations = true;
    else if (a === '--fipi-delay') args.fipiDelayMs = Number(argv[++i]) || 160;
    else if (a === '--api-delay') args.apiDelayMs = Number(argv[++i]) || 350;
    else if (a === '--notify-every') args.notifyEvery = Number(argv[++i]) || 450;
    else if (a === '--model') args.modelOverride = String(argv[++i] || '').trim();
    else if (a === '--ege') {
      args.egeNumbers = String(argv[++i] || '')
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 26);
    }
  }
  return args;
}

function sendNotify(message) {
  try {
    if (!fs.existsSync(NOTIFY_SCRIPT)) return;
    execFileSync(process.execPath, [NOTIFY_SCRIPT, message], {
      stdio: 'ignore',
      timeout: 15000,
    });
  } catch {
    // Не прерываем пайплайн из-за сбоя уведомления
  }
}

function buildEndpointUrl(endpointKind, model, apiKey) {
  const encodedKey = encodeURIComponent(apiKey);
  if (endpointKind === 'vertex_express') {
    return `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(model)}:generateContent?key=${encodedKey}`;
  }
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodedKey}`;
}

async function callGemini({ endpointKind, model, apiKey, systemInstruction, userPrompt, temperature = 0.2, timeoutMs = 90000 }) {
  const url = buildEndpointUrl(endpointKind, model, apiKey);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const body = {
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature,
      responseMimeType: 'application/json',
    },
  };
  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const rawText = await res.text();
    if (!res.ok) {
      let reason = rawText.slice(0, 300);
      try {
        const parsedErr = JSON.parse(rawText);
        reason = parsedErr?.error?.message || parsedErr?.message || reason;
      } catch {
        // оставляем фрагмент текста
      }
      // На всякий случай маскируем ключ, если вдруг он попал в сообщение об ошибке
      const safeReason = apiKey ? reason.split(apiKey).join('[REDACTED]') : reason;
      return { ok: false, status: res.status, reason: safeReason };
    }

    const parsed = JSON.parse(rawText);
    const parts = parsed?.candidates?.[0]?.content?.parts || [];
    const text = parts.map((p) => p.text || '').join('\n').trim();
    if (!text) {
      return { ok: false, status: res.status, reason: 'Пустой ответ модели (нет candidates/text)' };
    }
    return { ok: true, status: res.status, text };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const safeMsg = apiKey ? msg.split(apiKey).join('[REDACTED]') : msg;
    return { ok: false, status: 0, reason: safeMsg };
  } finally {
    clearTimeout(timer);
  }
}

function parseJsonResponse(rawText) {
  const trimmed = String(rawText || '').trim();
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        // fall through
      }
    }
    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      return JSON.parse(cleaned.slice(firstBracket, lastBracket + 1));
    }
    throw new Error('Не удалось разобрать JSON из ответа модели');
  }
}

const SYSTEM_INSTRUCTION = `Ты — ведущий эксперт ЕГЭ по русскому языку и проверяющий ФИПИ.
Твоя задача — точно решить задания открытого банка ФИПИ и дать краткое, грамотное, понятное школьнику пояснение на естественном русском языке (1–3 предложения).

Критически важные правила формата ответов ФИПИ:
1. Для заданий с выбором номеров вариантов/предложений (choice и цифровые short, например №2, №3, №4, №9–12, №15–23):
   - Давай цифры в порядке возрастания без пробелов и запятых (например, "24", "135", "1245").
   - В candidates укажи 3–5 наиболее вероятных комбинаций (первой — самую точную).
2. Для заданий на соответствие (matching, №8 и №22/№26):
   - Строго сохраняй порядок букв АБВГД (например, "35416" — ровно столько цифр, сколько букв).
3. Для словесных кратких ответов (№1, №5, №6, №7, №13, №14, №24, №25):
   - №1: подбери точное слово нужной части речи по контексту (и 2–4 близких синонима в candidates).
   - №5 (паронимы): впиши ИСПРАВЛЕННЫЙ пароним в нужной грамматической форме (точно как в предложении!).
   - №6 (лексическая ошибка): если «исключите лишнее слово» — выпиши именно лишнее слово в той форме, как оно стоит в предложении; если «замените неверно употреблённое слово» — выпиши правильное слово-замену в нужной форме.
   - №7 (морфологические нормы): выпиши исправленное слово (или оба слова слитно без пробела, если ошибка в словосочетании).
   - №13/№14 (если просят выписать слово/слова): выписывай слитно, без пробелов и скобок, в той форме, как в предложении.
   - №24/№25 (синоним/антоним/фразеологизм/слово из текста): выпиши точно слово/фразеологизм из указанных предложений (в начальной или текстовой форме — дай оба варианта в candidates, если возможна неоднозначность!).
4. Пояснение (explanation):
   - На естественном русском языке, 1–3 лаконичных предложения.
   - Объясняй правило, конкретные слова/предложения и почему именно этот ответ верный.

Возвращай СТРОГО JSON-объект формата:
{
  "results": [
    {
      "fipiId": "XXXXXX",
      "candidates": ["ответ1", "ответ2", "ответ3"],
      "explanation": "Краткое и точное пояснение правила на русском языке."
    }
  ]
}`;

const RETRY_SYSTEM_INSTRUCTION = `${SYSTEM_INSTRUCTION}

ВНИМАНИЕ: Это ПОВТОРНАЯ попытка для сложного задания, где первый проход не прошёл проверку ФИПИ!
Внимательно перечитай КАЖДОЕ слово условия, проверь исключения из правил орфографии/пунктуации, проверь точные границы предложений в исходном тексте, проверь форму слова (падеж, число, род, время) и дай 5–6 тщательно продуманных кандидатов в порядке убывания вероятности.`;

function buildBatchPrompt(batch) {
  // Группируем задания с общим исходным текстом, чтобы не дублировать его в одном промпте
  const sharedTexts = new Map();
  const textOrder = [];
  for (const task of batch) {
    if (task.sourceTextHtml) {
      const textKey = task.groupId || task.sourceTextHtml.slice(0, 120);
      if (!sharedTexts.has(textKey)) {
        const refId = `TEXT_${sharedTexts.size + 1}`;
        sharedTexts.set(textKey, { refId, text: htmlToCompactText(task.sourceTextHtml) });
        textOrder.push(textKey);
      }
    }
  }

  const lines = [];
  if (textOrder.length > 0) {
    lines.push('=== ОБЩИЕ ИСХОДНЫЕ ТЕКСТЫ ДЛЯ ЭТОЙ ПАЧКИ ===');
    for (const key of textOrder) {
      const { refId, text } = sharedTexts.get(key);
      lines.push(`\n[${refId}]\n${text}`);
    }
    lines.push('\n=== ЗАДАНИЯ ===');
  } else {
    lines.push('=== ЗАДАНИЯ ===');
  }

  for (const task of batch) {
    const textKey = task.sourceTextHtml ? task.groupId || task.sourceTextHtml.slice(0, 120) : null;
    const textRef = textKey ? sharedTexts.get(textKey)?.refId : null;
    lines.push(
      `\n--- fipiId: ${task.fipiId} | ЕГЭ №${task.egeNumber || '?'} (${task.egeTitle || ''}) | тип: ${task.answerType}${
        textRef ? ` | исходный текст: ${textRef}` : ''
      } ---`
    );
    lines.push(formatTaskForSolver(task, { includeSourceText: false }));
  }

  lines.push('\nВерни строго JSON: { "results": [ { "fipiId": "...", "candidates": [...], "explanation": "..." } ] }');
  return lines.join('\n');
}

function buildBackfillPrompt(batch, db) {
  const lines = [
    'Для каждого задания ниже уже известен ОФИЦИАЛЬНЫЙ ПРОВЕРЕННЫЙ ОТВЕТ ФИПИ.',
    'Напиши для каждого задания краткое, грамотное пояснение правила на русском языке (1–3 предложения), объясняющее, почему именно этот ответ верный.',
    'Верни строго JSON: { "results": [ { "fipiId": "...", "explanation": "..." } ] }',
  ];
  for (const task of batch) {
    const entry = db.answers[task.fipiId];
    lines.push(
      `\n--- fipiId: ${task.fipiId} | ЕГЭ №${task.egeNumber || '?'} | ПОДТВЕРЖДЁННЫЙ ОТВЕТ: "${entry.primaryAnswer}" ---`
    );
    lines.push(formatTaskForSolver(task, { includeSourceText: true }).slice(0, 2800));
  }
  return lines.join('\n');
}

/**
 * Умная проверка эндпоинтов и моделей на 1 тестовом задании перед запуском батча.
 */
async function probeEndpointAndModel(apiKey, sampleTask, modelOverride) {
  const models = modelOverride
    ? [modelOverride]
    : ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.5-pro'];
  const endpoints = apiKey.startsWith('AQ.')
    ? ['gemini_dev', 'vertex_express']
    : ['gemini_dev', 'vertex_express'];

  const prompt = buildBatchPrompt([sampleTask]);
  const errors = [];

  for (const endpointKind of endpoints) {
    for (const model of models) {
      console.log(`[Probe] Проверяем ${endpointKind} / ${model}...`);
      const res = await callGemini({
        endpointKind,
        model,
        apiKey,
        systemInstruction: SYSTEM_INSTRUCTION,
        userPrompt: prompt,
        temperature: 0.1,
        timeoutMs: 35000,
      });

      if (res.ok) {
        try {
          const parsed = parseJsonResponse(res.text);
          const list = Array.isArray(parsed) ? parsed : parsed?.results;
          if (Array.isArray(list) && list.length > 0 && Array.isArray(list[0]?.candidates)) {
            console.log(`[Probe] УСПЕХ: ${endpointKind} / ${model} (HTTP ${res.status})`);
            return { ok: true, endpointKind, model, sampleResult: list[0] };
          }
          errors.push(`${endpointKind}/${model}: неожиданный JSON формат`);
        } catch (parseErr) {
          errors.push(`${endpointKind}/${model}: ошибка парсинга JSON (${parseErr instanceof Error ? parseErr.message : parseErr})`);
        }
      } else {
        const msg = `${endpointKind}/${model}: HTTP ${res.status} — ${res.reason}`;
        console.log(`[Probe] Отказ: ${msg}`);
        errors.push(msg);
      }
    }
  }

  return { ok: false, errors };
}

/**
 * Группирует задания в батчи по batchSize, держа задания с одним исходным текстом вместе.
 */
function buildSmartBatches(tasks, batchSize) {
  const byGroup = new Map();
  const singles = [];
  for (const t of tasks) {
    if (t.groupId) {
      if (!byGroup.has(t.groupId)) byGroup.set(t.groupId, []);
      byGroup.get(t.groupId).push(t);
    } else {
      singles.push(t);
    }
  }

  const ordered = [];
  for (const groupTasks of byGroup.values()) {
    ordered.push(...groupTasks);
  }
  // Сортируем одиночные по номеру ЕГЭ для лучшей контекстной точности модели
  singles.sort((a, b) => (a.egeNumber || 99) - (b.egeNumber || 99) || a.bankOrder - b.bankOrder);
  ordered.push(...singles);

  const batches = [];
  let current = [];
  let currentChars = 0;
  const MAX_BATCH_CHARS = 18000;

  for (const t of ordered) {
    const estChars = (t.html?.length || 0) + (t.sourceTextHtml && !current.some((x) => x.groupId && x.groupId === t.groupId) ? t.sourceTextHtml.length : 0);
    if (current.length >= batchSize || (current.length > 0 && currentChars + estChars > MAX_BATCH_CHARS)) {
      batches.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(t);
    currentChars += estChars;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const apiKey = loadEnvKey('GEMINI_API_KEY');
  if (!apiKey) {
    console.error('[Stage B] GEMINI_API_KEY не найден в process.env или .env.local.');
    process.exit(2);
  }
  console.log(`[Stage B] Ключ загружен из окружения/.env.local (префикс: ${apiKey.slice(0, 3)}..., длина: ${apiKey.length}).`);

  const allTasks = loadTasks().filter(isAutoCheckableTask);
  const db = loadAnswersDb();
  const proxy = createFipiProxy();

  let targetTasks;
  if (args.backfillExplanations) {
    targetTasks = allTasks.filter((t) => db.answers[t.fipiId] && !db.answers[t.fipiId].explanation);
  } else {
    targetTasks = allTasks.filter((t) => !db.answers[t.fipiId]);
  }
  if (args.egeNumbers.length > 0) {
    const set = new Set(args.egeNumbers);
    targetTasks = targetTasks.filter((t) => set.has(t.egeNumber));
  }
  if (args.limit > 0) {
    targetTasks = targetTasks.slice(0, args.limit);
  }

  console.log(
    `[Stage B] Автопроверяемых заданий: ${allTasks.length}, уже подтверждено в answers.json: ${Object.keys(db.answers).length}, в очереди: ${targetTasks.length}`
  );

  if (targetTasks.length === 0) {
    console.log('[Stage B] Очередь пуста — ничего решать не нужно.');
    return;
  }

  const probeTask = targetTasks[0];
  const probe = await probeEndpointAndModel(apiKey, probeTask, args.modelOverride);
  if (!probe.ok) {
    console.error('[Stage B] Не удалось подключиться ни к одному Gemini эндпоинту:');
    for (const e of probe.errors) console.error('  -', e);
    process.exit(3);
  }

  // Проверяем результат пробного задания через живой ФИПИ прямо сейчас
  if (!args.backfillExplanations && probe.sampleResult?.candidates?.length) {
    const check = await verifyCandidatesAgainstFipi(proxy, probeTask, probe.sampleResult.candidates, {
      delayMs: args.fipiDelayMs,
    });
    console.log(
      `[Probe] ФИПИ проверка ${probeTask.fipiId} (№${probeTask.egeNumber}): ${
        check.verified ? `ПОДТВЕРЖДЕНО -> "${check.primaryAnswer}"` : `не принято (кандидаты: ${probe.sampleResult.candidates.join(', ')})`
      }`
    );
    if (check.verified) {
      upsertVerifiedEntry(db, probeTask.fipiId, {
        primaryAnswer: check.primaryAnswer,
        acceptedAnswers: [check.primaryAnswer],
        explanation: probe.sampleResult.explanation || '',
        source: 'gemini_verified',
      });
      saveAnswersDb(db);
    }
  }

  if (args.probe) {
    console.log('[Stage B] Режим --probe завершён успешно.');
    return;
  }

  const { endpointKind, model } = probe;
  const remaining = args.backfillExplanations
    ? targetTasks
    : targetTasks.filter((t) => !db.answers[t.fipiId]);

  const batches = buildSmartBatches(remaining, args.batchSize);
  console.log(
    `[Stage B] Запускаем ${batches.length} батчей через ${endpointKind} / ${model} (размер батча до ${args.batchSize})...`
  );

  let sessionVerified = 0;
  let sessionMissed = 0;
  let sessionProcessed = 0;
  let unsavedChanges = 0;
  let lastNotifiedTotal = Object.keys(db.answers).length;
  let consecutiveApiFailures = 0;

  for (let bIdx = 0; bIdx < batches.length; bIdx++) {
    const batch = batches[bIdx];
    const prompt = args.backfillExplanations
      ? buildBackfillPrompt(batch, db)
      : buildBatchPrompt(batch);

    let apiRes = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      apiRes = await callGemini({
        endpointKind,
        model,
        apiKey,
        systemInstruction: args.retryUnsolved ? RETRY_SYSTEM_INSTRUCTION : SYSTEM_INSTRUCTION,
        userPrompt: prompt,
        temperature: args.retryUnsolved ? 0.35 : 0.15,
        timeoutMs: 110000,
      });
      if (apiRes.ok) break;
      const waitMs = apiRes.status === 429 ? 8000 * (attempt + 1) : 3000 * (attempt + 1);
      console.log(`[Stage B] Батч ${bIdx + 1}/${batches.length} попытка ${attempt + 1} ошибка (HTTP ${apiRes.status}): ${apiRes.reason.slice(0, 140)}. Пауза ${waitMs} мс...`);
      await sleep(waitMs);
    }

    if (!apiRes || !apiRes.ok) {
      consecutiveApiFailures++;
      console.error(`[Stage B] Батч ${bIdx + 1} пропущен после 3 неудачных попыток.`);
      if (consecutiveApiFailures >= 5) {
        console.error('[Stage B] 5 последовательных ошибок API — сохраняем прогресс и останавливаемся.');
        saveAnswersDb(db);
        break;
      }
      continue;
    }
    consecutiveApiFailures = 0;

    let items = [];
    try {
      const parsed = parseJsonResponse(apiRes.text);
      items = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.results) ? parsed.results : [];
    } catch (err) {
      console.error(`[Stage B] Батч ${bIdx + 1}: ошибка JSON — ${err instanceof Error ? err.message : err}`);
      continue;
    }

    const byId = new Map();
    for (const item of items) {
      if (item && item.fipiId) {
        byId.set(String(item.fipiId).toUpperCase(), item);
      }
    }

    if (args.backfillExplanations) {
      let updated = 0;
      for (const task of batch) {
        const resItem = byId.get(task.fipiId);
        if (resItem?.explanation && typeof resItem.explanation === 'string' && resItem.explanation.trim()) {
          db.answers[task.fipiId].explanation = resItem.explanation.trim();
          updated++;
          unsavedChanges++;
        }
      }
      console.log(`[Stage B][Backfill] Батч ${bIdx + 1}/${batches.length}: добавлено пояснений ${updated}/${batch.length}`);
    } else {
      let batchVerified = 0;
      for (const task of batch) {
        sessionProcessed++;
        const resItem = byId.get(task.fipiId);
        if (!resItem || !Array.isArray(resItem.candidates) || resItem.candidates.length === 0) {
          sessionMissed++;
          continue;
        }
        const fipiCheck = await verifyCandidatesAgainstFipi(proxy, task, resItem.candidates, {
          delayMs: args.fipiDelayMs,
          maxCandidates: args.retryUnsolved ? 8 : 6,
        });
        if (fipiCheck.verified) {
          batchVerified++;
          sessionVerified++;
          unsavedChanges++;
          upsertVerifiedEntry(db, task.fipiId, {
            primaryAnswer: fipiCheck.primaryAnswer,
            acceptedAnswers: [fipiCheck.primaryAnswer],
            explanation: typeof resItem.explanation === 'string' ? resItem.explanation : '',
            source: 'gemini_verified',
          });
        } else {
          sessionMissed++;
        }
        await sleep(args.fipiDelayMs);
      }

      const totalNow = Object.keys(db.answers).length;
      console.log(
        `[Stage B] Батч ${bIdx + 1}/${batches.length}: +${batchVerified}/${batch.length} подтверждено ФИПИ | Всего в базе: ${totalNow}/${allTasks.length} (${Math.round((totalNow / allTasks.length) * 100)}%)`
      );

      if (totalNow - lastNotifiedTotal >= args.notifyEvery) {
        lastNotifiedTotal = totalNow;
        sendNotify(
          `ФИПИ ЕГЭ: проверено ${totalNow} из ${allTasks.length} заданий (${Math.round((totalNow / allTasks.length) * 100)}%) через Gemini + живой ФИПИ.`
        );
      }
    }

    if (unsavedChanges >= 25 || bIdx === batches.length - 1) {
      saveAnswersDb(db);
      unsavedChanges = 0;
    }

    await sleep(args.apiDelayMs);
  }

  saveAnswersDb(db);
  const totalFinal = Object.keys(db.answers).length;
  console.log(
    `[Stage B] Завершено! За этот запуск: обработано ${sessionProcessed}, подтверждено ФИПИ ${sessionVerified}, не принято ${sessionMissed}. Итого в data/answers.json: ${totalFinal}/${allTasks.length}.`
  );
}

main().catch((err) => {
  console.error('[Stage B] Критическая ошибка:', err instanceof Error ? err.message : err);
  process.exit(1);
});
