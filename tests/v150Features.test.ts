import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { TaskStore } from '../server/services/taskStore.js';
import { EGE_RULES, getEgeRule } from '../client/src/data/egeRules';
import {
  ORTHOEPY_CATEGORIES,
  FIPI_ORTHOEPY_WORDS,
  FIPI_PARONYM_GROUPS,
} from '../client/src/data/fipiDictionaries';

describe('v1.5.0 — правила ЕГЭ, словники ФИПИ и офлайн-бандл', () => {
  it('справочник egeRules покрывает все задания №1–26 и сочинение №27 на русском языке', () => {
    for (let num = 1; num <= 27; num++) {
      const rule = getEgeRule(num);
      expect(rule, `Отсутствует правило для №${num}`).not.toBeNull();
      expect(rule!.egeNumber).toBe(num);
      expect(rule!.title).toMatch(/[А-Яа-яЁё]/);
      expect(rule!.shortGoal).toMatch(/[А-Яа-яЁё]/);
      expect(rule!.algorithm.length).toBeGreaterThanOrEqual(3);
      expect(rule!.keyRules.length).toBeGreaterThanOrEqual(2);
      expect(rule!.traps.length).toBeGreaterThanOrEqual(2);
      expect(rule!.examples.length).toBeGreaterThanOrEqual(1);
    }

    expect(EGE_RULES[4].hasDictionary).toBe('orthoepy');
    expect(EGE_RULES[5].hasDictionary).toBe('paronyms');
    expect(EGE_RULES[6].hasDictionary).toBeNull();
    expect(getEgeRule(null)).toBeNull();
    expect(getEgeRule(99)).toBeNull();
  });

  it('орфоэпический словник ФИПИ (№4) содержит 150+ уникальных слов с корректными ударениями', () => {
    expect(FIPI_ORTHOEPY_WORDS.length).toBeGreaterThanOrEqual(150);

    const seen = new Set<string>();
    const byCategory = new Map<string, number>();

    for (const entry of FIPI_ORTHOEPY_WORDS) {
      expect(ORTHOEPY_CATEGORIES).toContain(entry.category);
      expect(entry.normalized.length).toBeGreaterThan(1);
      expect(seen.has(entry.normalized), `Дубликат слова: ${entry.normalized}`).toBe(false);
      seen.add(entry.normalized);

      expect(entry.wordDisplay).not.toBe(entry.wrongDisplay);
      expect(entry.wordDisplay.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е')).toBe(
        entry.wrongDisplay.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е')
      );
      byCategory.set(entry.category, (byCategory.get(entry.category) || 0) + 1);
    }

    for (const cat of ORTHOEPY_CATEGORIES) {
      expect(byCategory.get(cat) || 0, `Пустая категория: ${cat}`).toBeGreaterThan(5);
    }
  });

  it('словарь паронимов ФИПИ (№5) содержит 50+ групп с примерами и предложениями для блица', () => {
    expect(FIPI_PARONYM_GROUPS.length).toBeGreaterThanOrEqual(50);

    const ids = new Set<string>();
    for (const group of FIPI_PARONYM_GROUPS) {
      expect(ids.has(group.id), `Дубликат ID группы: ${group.id}`).toBe(false);
      ids.add(group.id);
      expect(group.words.length).toBeGreaterThanOrEqual(2);
      expect(group.drillSentence).toContain('___');
      expect(group.words.some((w) => w.word === group.correctWord)).toBe(true);
      expect(group.explanation).toMatch(/[А-Яа-яЁё]/);
    }
  });

  it('GET /api/offline-bundle отдаёт все задания, проверенные ответы, метаданные и поддерживает ETag', async () => {
    const store = new TaskStore({
      initialData: {
        meta: { scrapedAt: '2026-12-07T10:00:00.000Z', sourceUrl: 'https://ege.fipi.ru' },
        tasks: [
          {
            id: 'OFF01',
            fipiId: 'OFF01',
            egeNumber: 4,
            egeTitle: 'Орфоэпические нормы',
            kesCodes: ['2.1'],
            themes: ['2.1 Орфоэпические нормы'],
            answerType: 'short',
            html: '<p>Выпишите слово</p>',
            options: [],
            matchingSlots: [],
            sourceTextHtml: null,
            hasSourceText: false,
            plainTextPreview: 'Выпишите слово',
            fipiCheckPayload: { guid: 'G1', proj: 'P1', mode: 'short' },
            bankOrder: 1,
          },
        ],
      },
      initialAnswers: {
        schemaVersion: 1,
        answers: {
          OFF01: {
            primaryAnswer: 'начавший',
            acceptedAnswers: ['начавший'],
            explanation: 'В причастии «нАчавший» ударение падает на первый слог.',
            source: 'agent_verified',
            verifiedAt: '2026-12-07T10:00:00.000Z',
          },
        },
      },
    });

    const app = createApp({
      taskStore: store,
      fipiProxy: { verify: async () => ({ ok: false, correct: null }) },
      appVersion: '1.5.0',
      clientDistDir: '/non-existent-dist',
    });

    const res = await request(app).get('/api/offline-bundle');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('no-cache');
    expect(res.headers.etag).toBeTruthy();
    expect(res.body.version).toBe('1.5.0');
    expect(res.body.totalTasks).toBe(1);
    expect(res.body.totalAnswers).toBe(1);
    expect(res.body.tasks).toHaveLength(1);
    expect(res.body.tasks[0].fipiId).toBe('OFF01');
    expect(res.body.answers.OFF01.primaryAnswer).toBe('начавший');
    expect(res.body.meta.totalTasks).toBe(1);

    const notModified = await request(app)
      .get('/api/offline-bundle')
      .set('If-None-Match', res.headers.etag);
    expect(notModified.status).toBe(304);
  });

  it('sw.js и package.json обновлены до версии 1.6.0', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as {
      version: string;
    };
    const sw = fs.readFileSync(path.join(rootDir, 'client', 'public', 'sw.js'), 'utf8');
    expect(pkg.version).toBe('1.6.0');
    expect(sw).toContain('fipi-rus-ege-v1.6.0');
  });
});
