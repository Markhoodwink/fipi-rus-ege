import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifyEgeTask, detectEge22Format } from '../shared/egeClassifier.js';
import { EGE_META_BY_NUMBER } from '../shared/egeMeta.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const TASKS_PATH = path.join(ROOT_DIR, 'data', 'tasks.json');

function htmlToPlainText(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&hellip;/gi, '…')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildPlainTextForClassifier(task) {
  const promptPlain = htmlToPlainText(task.html || task.plainTextPreview || '');
  const optionsPlain = Array.isArray(task.options)
    ? task.options.map((o) => `${o.number}) ${htmlToPlainText(o.html)}`).join(' ')
    : '';
  return `${promptPlain} ${optionsPlain}`.trim();
}

export function reclassifyTasksDataset(dataset) {
  const migrations = new Map();
  const countByEgeNumber = {};
  const ege22FormatCounts = { new_2027: 0, legacy_text: 0 };
  let unclassifiedCount = 0;
  let totalChanged = 0;

  for (const task of dataset.tasks || []) {
    const oldEge = task.egeNumber ?? null;
    const plainText = buildPlainTextForClassifier(task);
    const classified = classifyEgeTask({
      plainText,
      kesCodes: task.kesCodes || [],
      themes: task.themes || [],
      answerType: task.answerType || 'short',
      hasSourceText: Boolean(task.hasSourceText || task.sourceTextHtml),
      hint: task.hint || '',
    });

    const newEge = classified.egeNumber ?? null;
    const newTitle = newEge ? EGE_META_BY_NUMBER[newEge]?.shortTitle || null : null;

    if (oldEge !== newEge || task.egeTitle !== newTitle) {
      if (oldEge !== newEge) {
        totalChanged += 1;
        const key = `${oldEge ?? 'null'} -> ${newEge ?? 'null'}`;
        if (!migrations.has(key)) {
          migrations.set(key, { count: 0, samples: [] });
        }
        const entry = migrations.get(key);
        entry.count += 1;
        if (entry.samples.length < 8) {
          entry.samples.push(task.fipiId);
        }
      }
      task.egeNumber = newEge;
      task.egeTitle = newTitle;
    }

    if (newEge === 22) {
      const fmt = detectEge22Format({
        ...task,
        egeNumber: 22,
        plainText,
      });
      task.taskFormat = fmt;
      if (fmt === 'new_2027' || fmt === 'legacy_text') {
        ege22FormatCounts[fmt] += 1;
      }
    } else if ('taskFormat' in task) {
      delete task.taskFormat;
    }

    if (newEge == null) {
      unclassifiedCount += 1;
    } else {
      const k = String(newEge);
      countByEgeNumber[k] = (countByEgeNumber[k] || 0) + 1;
    }
  }

  const orderedCounts = {};
  for (let n = 1; n <= 27; n += 1) {
    if (countByEgeNumber[String(n)] !== undefined) {
      orderedCounts[String(n)] = countByEgeNumber[String(n)];
    }
  }

  dataset.meta = {
    ...(dataset.meta || {}),
    totalTasks: (dataset.tasks || []).length,
    unclassifiedCount,
    countByEgeNumber: orderedCounts,
    ege22FormatCounts,
  };

  return {
    totalChanged,
    unclassifiedCount,
    migrations,
    countByEgeNumber: orderedCounts,
    ege22FormatCounts,
  };
}

function main() {
  const dryRun = process.argv.includes('--dry-run');
  const raw = fs.readFileSync(TASKS_PATH, 'utf8');
  const dataset = JSON.parse(raw);

  const { totalChanged, unclassifiedCount, migrations, countByEgeNumber, ege22FormatCounts } =
    reclassifyTasksDataset(dataset);

  console.log(`Всего заданий в банке: ${dataset.tasks.length}`);
  console.log(`Нераспознанных заданий: ${unclassifiedCount}`);
  console.log(`Переклассифицировано заданий: ${totalChanged}`);
  console.log(
    `Форматы задания №22: new_2027=${ege22FormatCounts.new_2027}, legacy_text=${ege22FormatCounts.legacy_text}`
  );

  if (migrations.size > 0) {
    console.log('\nТаблица переносов (oldEge -> newEge):');
    for (const [key, info] of [...migrations.entries()].sort()) {
      console.log(`  ${key}: ${info.count} (примеры: ${info.samples.join(', ')})`);
    }
  } else {
    console.log('\nИзменений нет.');
  }

  console.log('\nАктуальное распределение по №1–27:');
  const summaryLine = Object.entries(countByEgeNumber)
    .map(([num, cnt]) => `№${num}:${cnt}`)
    .join('  ');
  console.log(`  ${summaryLine}`);

  if (!dryRun) {
    fs.writeFileSync(TASKS_PATH, `${JSON.stringify(dataset, null, 2)}\n`, 'utf8');
    console.log(`\nСохранено в ${TASKS_PATH}`);
  } else {
    console.log('\nРежим --dry-run: файл data/tasks.json не изменён.');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main();
}
