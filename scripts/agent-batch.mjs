#!/usr/bin/env node
/**
 * Stage C: Компактный CLI-инструмент для точечной доработки («хвоста») сложных заданий
 * вручную или силами агента с обязательной живой проверкой через ФИПИ solve.php.
 *
 * Подкоманды:
 *   node scripts/agent-batch.mjs status
 *   node scripts/agent-batch.mjs export --ege 4,5,6 --limit 45 --out tmp_batch.json [--skip-ids ID1,ID2]
 *   node scripts/agent-batch.mjs verify <path-to-json>
 */
import fs from 'node:fs';
import {
  createFipiProxy,
  formatTaskForSolver,
  htmlToCompactText,
  isAutoCheckableTask,
  loadAnswersDb,
  loadTasks,
  saveAnswersDb,
  sleep,
  upsertVerifiedEntry,
  verifyCandidatesAgainstFipi,
} from './lib/answerPipeline.mjs';

function printStats() {
  const all = loadTasks().filter(isAutoCheckableTask);
  const db = loadAnswersDb();
  const byEge = {};
  for (let n = 1; n <= 26; n++) {
    byEge[n] = { total: 0, verified: 0, explained: 0 };
  }
  for (const t of all) {
    const n = t.egeNumber || 0;
    if (!byEge[n]) byEge[n] = { total: 0, verified: 0, explained: 0 };
    byEge[n].total++;
    const entry = db.answers[t.fipiId];
    if (entry?.primaryAnswer) {
      byEge[n].verified++;
      if (entry.explanation) byEge[n].explained++;
    }
  }
  const totalVerified = Object.keys(db.answers).length;
  const totalUnsolved = Math.max(0, all.length - totalVerified);
  const totalExplained = Object.values(db.answers).filter((v) => v?.explanation).length;
  console.log(
    `Покрытие базы: ${totalVerified} / ${all.length} (${Math.round((totalVerified / all.length) * 100)}%) | не решено: ${totalUnsolved} | с пояснениями: ${totalExplained}`
  );
  for (const num of Object.keys(byEge)
    .map(Number)
    .sort((a, b) => a - b)) {
    const s = byEge[num];
    if (s.total === 0) continue;
    const unsolved = s.total - s.verified;
    const pct = Math.round((s.verified / s.total) * 100);
    console.log(
      `  №${String(num).padStart(2, ' ')}: решено ${String(s.verified).padStart(3, ' ')} | не решено ${String(unsolved).padStart(3, ' ')} | всего ${String(s.total).padStart(3, ' ')} (${String(pct).padStart(3, ' ')}%)`
    );
  }
}

function runExport(argv) {
  let limit = 60;
  let egeFilter = [];
  let outPath = '';
  const skipIds = new Set();
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--limit') limit = Math.max(1, Number(argv[++i]) || 60);
    else if (argv[i] === '--ege') {
      egeFilter = String(argv[++i] || '')
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 26);
    } else if (argv[i] === '--out') {
      outPath = String(argv[++i] || '').trim();
    } else if (argv[i] === '--skip-ids') {
      for (const id of String(argv[++i] || '').split(',')) {
        const clean = id.trim().toUpperCase();
        if (clean) skipIds.add(clean);
      }
    }
  }

  const all = loadTasks().filter(isAutoCheckableTask);
  const db = loadAnswersDb();
  let unsolved = all.filter((t) => !db.answers[t.fipiId] && !skipIds.has(t.fipiId.toUpperCase()));
  if (egeFilter.length > 0) {
    const set = new Set(egeFilter);
    unsolved = unsolved.filter((t) => set.has(t.egeNumber));
  }
  unsolved.sort((a, b) => (a.egeNumber || 99) - (b.egeNumber || 99) || a.bankOrder - b.bankOrder);
  const slice = unsolved.slice(0, limit);

  const sharedTexts = {};
  const textToId = new Map();
  let textSeq = 1;
  const tasksOut = [];
  for (const t of slice) {
    let textId;
    if (t.sourceTextHtml) {
      const compactText = htmlToCompactText(t.sourceTextHtml);
      if (compactText) {
        if (textToId.has(compactText)) {
          textId = textToId.get(compactText);
        } else {
          textId = t.groupId && !sharedTexts[t.groupId] ? t.groupId : `T${textSeq++}`;
          textToId.set(compactText, textId);
          sharedTexts[textId] = compactText;
        }
      }
    }
    const item = {
      fipiId: t.fipiId,
      egeNumber: t.egeNumber,
      answerType: t.answerType,
      prompt: formatTaskForSolver(t, { includeSourceText: false }),
    };
    if (t.fipiCheckPayload?.optionCount) {
      item.optionCount = t.fipiCheckPayload.optionCount;
    }
    if (textId) {
      item.textId = textId;
    }
    tasksOut.push(item);
  }

  const payload = {
    remainingTotal: unsolved.length,
    exportedCount: tasksOut.length,
    sharedTexts,
    tasks: tasksOut,
  };

  const json = JSON.stringify(payload, null, 2);
  if (outPath) {
    fs.writeFileSync(outPath, json, 'utf8');
    console.log(`Экспортировано ${tasksOut.length} заданий (всего нерешённых по фильтру: ${unsolved.length}) в ${outPath}`);
  } else {
    console.log(json);
  }
}

async function runVerify(filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    console.error('Укажите существующий JSON-файл с кандидатами: node scripts/agent-batch.mjs verify <file.json>');
    process.exit(1);
  }
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const items = Array.isArray(raw) ? raw : Array.isArray(raw.results) ? raw.results : [];
  const tasksById = new Map(loadTasks().map((t) => [t.fipiId, t]));
  const db = loadAnswersDb();
  const proxy = createFipiProxy();

  let verified = 0;
  let failed = 0;
  const failedIds = [];

  for (const item of items) {
    const fipiId = String(item.fipiId || '').toUpperCase();
    const task = tasksById.get(fipiId);
    if (!task || !isAutoCheckableTask(task)) continue;

    const candidates = Array.isArray(item.candidates)
      ? item.candidates
      : item.answer
        ? [item.answer]
        : [];
    if (candidates.length === 0) continue;

    const res = await verifyCandidatesAgainstFipi(proxy, task, candidates, { delayMs: 160, maxCandidates: 10 });
    if (res.verified) {
      verified++;
      upsertVerifiedEntry(db, fipiId, {
        primaryAnswer: res.primaryAnswer,
        acceptedAnswers: [res.primaryAnswer],
        explanation: typeof item.explanation === 'string' ? item.explanation : '',
        source: 'agent_verified',
      });
      console.log(`[Verify] OK   ${fipiId} (№${task.egeNumber}) -> "${res.primaryAnswer}"`);
    } else {
      failed++;
      failedIds.push(`${fipiId}(№${task.egeNumber})`);
      console.log(`[Verify] FAIL ${fipiId} (№${task.egeNumber}) | кандидаты: [${candidates.join(', ')}]`);
    }
    await sleep(160);
  }

  saveAnswersDb(db);
  console.log(
    `[Verify] Итог: подтверждено ФИПИ ${verified}, не принято ${failed}. Всего в data/answers.json: ${Object.keys(db.answers).length}`
  );
  if (failedIds.length > 0) {
    console.log(`[Verify] Не принятые ID: ${failedIds.join(', ')}`);
  }
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'status' || cmd === 'stats') {
    printStats();
  } else if (cmd === 'export') {
    runExport(rest);
  } else if (cmd === 'verify') {
    await runVerify(rest[0]);
  } else {
    console.log(
      'Использование:\n  node scripts/agent-batch.mjs status\n  node scripts/agent-batch.mjs export --ege 4,5,6 --limit 45 --out tmp_batch.json [--skip-ids ID1,ID2]\n  node scripts/agent-batch.mjs verify <file.json>'
    );
  }
}

main().catch((err) => {
  console.error('[agent-batch] Ошибка:', err instanceof Error ? err.message : err);
  process.exit(1);
});
