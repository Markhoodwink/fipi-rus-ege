import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { detectEge22Format } from '../shared/egeClassifier.js';
import { selectSmartSessionTasks } from '../shared/adaptiveEngine.js';
import { TaskStore } from '../server/services/taskStore.js';
import { createApp } from '../server/app.js';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const TASKS_PATH = path.join(ROOT_DIR, 'data', 'tasks.json');
const ANSWERS_PATH = path.join(ROOT_DIR, 'data', 'answers.json');

interface RawTask {
  fipiId: string;
  egeNumber: number | null;
  hasSourceText?: boolean;
  sourceTextHtml?: string | null;
  plainTextPreview?: string;
  html?: string;
  taskFormat?: 'new_2027' | 'legacy_text' | null;
}

describe('ЕГЭ №22: классификация формата (new_2027 vs legacy_text), API, варианты и умные тренировки', () => {
  const rawDataset = JSON.parse(fs.readFileSync(TASKS_PATH, 'utf8')) as {
    meta: {
      totalTasks: number;
      ege22FormatCounts?: { new_2027: number; legacy_text: number };
    };
    tasks: RawTask[];
  };

  it('detectEge22Format точно различает 2E29D4 (new_2027), старый формат с текстом (legacy_text) и не-22 задания (null)', () => {
    const task2E29D4 = rawDataset.tasks.find((t) => t.fipiId === '2E29D4');
    expect(task2E29D4).toBeDefined();
    expect(task2E29D4?.egeNumber).toBe(22);
    expect(task2E29D4?.hasSourceText).toBe(false);
    expect(detectEge22Format(task2E29D4)).toBe('new_2027');

    const legacySample = rawDataset.tasks.find((t) => t.egeNumber === 22 && t.hasSourceText);
    expect(legacySample).toBeDefined();
    expect(detectEge22Format(legacySample)).toBe('legacy_text');

    expect(
      detectEge22Format({
        egeNumber: 22,
        hasSourceText: false,
        plainText:
          'Установите соответствие между предложениями и названиями изобразительно-выразительных средств языка: А) ... Д) ...',
      })
    ).toBe('new_2027');

    expect(
      detectEge22Format({
        egeNumber: 22,
        hasSourceText: false,
        plainText:
          'Прочитайте фрагмент рецензии. В этом фрагменте рассматриваются языковые особенности текста. (А)___ ... (Г)___ Список терминов:',
      })
    ).toBe('legacy_text');

    expect(detectEge22Format({ egeNumber: 8, hasSourceText: false, plainText: 'Установите соответствие' })).toBeNull();
  });

  it('полный аудит data/tasks.json: 100% заданий №22 имеют валидный taskFormat и точный meta.ege22FormatCounts', () => {
    const ege22Tasks = rawDataset.tasks.filter((t) => t.egeNumber === 22);
    expect(ege22Tasks.length).toBeGreaterThan(0);

    let newCount = 0;
    let legacyCount = 0;
    for (const task of ege22Tasks) {
      expect(['new_2027', 'legacy_text']).toContain(task.taskFormat);
      if (task.taskFormat === 'new_2027') {
        expect(Boolean(task.hasSourceText)).toBe(false);
        newCount += 1;
      } else {
        expect(Boolean(task.hasSourceText)).toBe(true);
        legacyCount += 1;
      }
    }

    expect(newCount).toBeGreaterThan(0);
    expect(legacyCount).toBeGreaterThan(0);
    expect(newCount + legacyCount).toBe(ege22Tasks.length);
    expect(rawDataset.meta.ege22FormatCounts).toEqual({
      new_2027: newCount,
      legacy_text: legacyCount,
    });
  });

  it('API /api/meta, /api/tasks?format22=..., /api/variant/generate и smart-session корректно работают с форматами №22', async () => {
    const taskStore = new TaskStore({
      tasksPath: TASKS_PATH,
      answersPath: ANSWERS_PATH,
    });
    const app = createApp({
      taskStore,
      fipiProxy: { verify: async () => ({ ok: false, correct: null }) },
      appVersion: '1.6.0',
    });

    const metaRes = await request(app).get('/api/meta');
    expect(metaRes.status).toBe(200);
    expect(metaRes.body.ege22FormatCounts).toEqual(rawDataset.meta.ege22FormatCounts);

    const newRes = await request(app).get('/api/tasks?egeNumber=22&format22=new_2027&limit=100');
    expect(newRes.status).toBe(200);
    expect(newRes.body.items.length).toBe(rawDataset.meta.ege22FormatCounts?.new_2027);
    expect(newRes.body.items.every((t: RawTask) => t.egeNumber === 22 && t.taskFormat === 'new_2027' && !t.hasSourceText)).toBe(true);
    expect(newRes.body.items.some((t: RawTask) => t.fipiId === '2E29D4')).toBe(true);

    const legacyRes = await request(app).get('/api/tasks?egeNumber=22&format22=legacy_text&limit=100');
    expect(legacyRes.status).toBe(200);
    expect(legacyRes.body.items.length).toBe(rawDataset.meta.ege22FormatCounts?.legacy_text);
    expect(legacyRes.body.items.every((t: RawTask) => t.egeNumber === 22 && t.taskFormat === 'legacy_text' && Boolean(t.hasSourceText))).toBe(true);

    // Мультивыбор №21 + №22: не-22 задания остаются без ограничений
    const multiRes = await request(app).get('/api/tasks?egeNumber=21,22&format22=new_2027&limit=100');
    expect(multiRes.status).toBe(200);
    const num21Items = multiRes.body.items.filter((t: RawTask) => t.egeNumber === 21);
    const num22Items = multiRes.body.items.filter((t: RawTask) => t.egeNumber === 22);
    expect(num21Items.length).toBeGreaterThan(0);
    expect(num22Items.length).toBe(rawDataset.meta.ege22FormatCounts?.new_2027);
    expect(num22Items.every((t: RawTask) => t.taskFormat === 'new_2027')).toBe(true);

    // Полный вариант ЕГЭ (1–27) по умолчанию выбирает new_2027 для слота №22
    for (const seed of [101, 202, 303, 404, 505]) {
      const varRes = await request(app)
        .post('/api/variant/generate')
        .send({ mode: 'full', seed });
      expect(varRes.status).toBe(200);
      const slot22 = varRes.body.tasks.find((t: RawTask) => t.egeNumber === 22);
      expect(slot22).toBeDefined();
      expect(slot22.taskFormat).toBe('new_2027');
      expect(slot22.hasSourceText).toBe(false);
    }

    // Если все new_2027 исчерпаны через excludeIds, генератор аккуратно откатывается к остальным №22
    const allNewIds = newRes.body.items.map((t: RawTask) => t.fipiId);
    const fallbackVarRes = await request(app)
      .post('/api/variant/generate')
      .send({ mode: 'full', seed: 777, excludeIds: allNewIds });
    expect(fallbackVarRes.status).toBe(200);
    const fallbackSlot22 = fallbackVarRes.body.tasks.find((t: RawTask) => t.egeNumber === 22);
    expect(fallbackSlot22).toBeDefined();
    expect(fallbackSlot22.taskFormat).toBe('legacy_text');

    // Умная тренировка по №22 по умолчанию подбирает только new_2027
    const smartRes = selectSmartSessionTasks<RawTask>(taskStore.tasks, {}, {
      mode: 'weak_spots',
      egeNumbers: [22],
      count: 10,
      seed: 42,
    });
    expect(smartRes.items.length).toBe(10);
    expect(smartRes.items.every((it) => it.task.egeNumber === 22 && it.task.taskFormat === 'new_2027')).toBe(true);
  });
});
