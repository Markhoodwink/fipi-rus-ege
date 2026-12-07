import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { TaskStore } from '../server/services/taskStore.js';

function createTestServer(mockVerify?: ReturnType<typeof vi.fn>) {
  const taskStore = new TaskStore({
    initialData: {
      meta: {
        scrapedAt: '2026-12-06T12:00:00.000Z',
        sourceUrl: 'https://ege.fipi.ru/bank/index.php?proj=AF0ED3F2557F8FFC4C06F80B6803FD26',
      },
      tasks: [
        {
          id: 'DFB145',
          fipiId: 'DFB145',
          egeNumber: 13,
          egeTitle: 'Правописание НЕ и НИ',
          kesCodes: ['3.7.7'],
          themes: ['3.7.7 Правописание не и ни'],
          answerType: 'short',
          html: '<p>(НЕ)ЗАЧЕМ думать</p>',
          options: [],
          matchingSlots: [],
          sourceTextHtml: null,
          hasSourceText: false,
          plainTextPreview: '(НЕ)ЗАЧЕМ думать',
          fipiCheckPayload: { guid: '0784157C', proj: 'AF0ED3F2557F8FFC4C06F80B6803FD26', mode: 'short' },
          bankOrder: 1,
        },
        {
          id: 'ESSAY1',
          fipiId: 'ESSAY1',
          egeNumber: 27,
          egeTitle: 'Сочинение (часть 2)',
          kesCodes: ['1.4'],
          themes: ['1.4 Сочинение'],
          answerType: 'extended',
          html: '<p>Напишите сочинение</p>',
          options: [],
          matchingSlots: [],
          sourceTextHtml: '<p>Текст</p>',
          hasSourceText: true,
          plainTextPreview: 'Напишите сочинение',
          fipiCheckPayload: null,
          bankOrder: 2,
        },
      ],
    },
  });

  const fipiProxy = {
    verify:
      mockVerify ||
      vi.fn(async (_task: unknown, answer: string) => {
        const isCorrect = answer.trim().toLowerCase() === 'незачем';
        return { ok: true, correct: isCorrect, rawCode: isCorrect ? '3' : '2' };
      }),
  };

  const app = createApp({
    taskStore,
    fipiProxy,
    appVersion: '1.0.0',
    basePath: '/fipi',
    clientDistDir: '/non-existent-dist-for-api-tests',
  });

  return { app, taskStore, fipiProxy };
}

describe('Express REST API интеграционные тесты', () => {
  it('GET /api/health и /fipi/api/health возвращают статус ok', async () => {
    const { app } = createTestServer();
    const resRoot = await request(app).get('/api/health');
    expect(resRoot.status).toBe(200);
    expect(resRoot.body.status).toBe('ok');
    expect(resRoot.body.version).toBe('1.0.0');
    expect(resRoot.body.tasksLoaded).toBe(2);

    const resSubpath = await request(app).get('/fipi/api/health');
    expect(resSubpath.status).toBe(200);
    expect(resSubpath.body.tasksLoaded).toBe(2);
  });

  it('GET /api/meta возвращает справочник 1–27 и темы КЭС', async () => {
    const { app } = createTestServer();
    const res = await request(app).get('/api/meta');
    expect(res.status).toBe(200);
    expect(res.body.egeDirectory).toHaveLength(27);
    expect(res.body.totalTasks).toBe(2);
  });

  it('GET /api/tasks и GET /api/tasks/:fipiId работают и не раскрывают кэш-ответ', async () => {
    const { app } = createTestServer();
    const listRes = await request(app).get('/api/tasks?egeNumber=13');
    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.items[0].fipiId).toBe('DFB145');

    const oneRes = await request(app).get('/api/tasks/DFB145');
    expect(oneRes.status).toBe(200);
    expect(oneRes.body.hasCachedAnswer).toBe(false);
    expect(oneRes.body.answer).toBeUndefined();
  });

  it('POST /api/check-answer проверяет через ФИПИ, кэширует верный ответ и повторно отдаёт из кэша', async () => {
    const { app, fipiProxy } = createTestServer();

    // 1. Неверный ответ -> fipi_live
    const wrong = await request(app)
      .post('/api/check-answer')
      .send({ fipiId: 'DFB145', answer: 'незнаю' });
    expect(wrong.status).toBe(200);
    expect(wrong.body.correct).toBe(false);
    expect(wrong.body.source).toBe('fipi_live');
    expect(fipiProxy.verify).toHaveBeenCalledTimes(1);

    // 2. Верный ответ -> fipi_live и сохранение в кэш
    const right = await request(app)
      .post('/api/check-answer')
      .send({ fipiId: 'DFB145', answer: 'НЕЗАЧЕМ' });
    expect(right.status).toBe(200);
    expect(right.body.correct).toBe(true);
    expect(right.body.source).toBe('fipi_live');
    expect(fipiProxy.verify).toHaveBeenCalledTimes(2);

    // 3. Повторный верный ответ -> мгновенно из локального кэша (без вызова ФИПИ!)
    const cached = await request(app)
      .post('/api/check-answer')
      .send({ fipiId: 'DFB145', answer: 'незачем' });
    expect(cached.status).toBe(200);
    expect(cached.body.correct).toBe(true);
    expect(cached.body.source).toBe('cache');
    expect(fipiProxy.verify).toHaveBeenCalledTimes(2);

    // 4. Раскрытие кэшированного ответа
    const reveal = await request(app).post('/api/tasks/DFB145/reveal-cache');
    expect(reveal.status).toBe(200);
    expect(reveal.body.available).toBe(true);
    expect(reveal.body.answer).toBe('незачем');
  });

  it('POST /api/check-answer мягко деградирует при недоступности ФИПИ (без 500)', async () => {
    const failingVerify = vi.fn(async () => ({
      ok: false,
      correct: null,
      error: 'Timeout',
    }));
    const { app } = createTestServer(failingVerify);
    const res = await request(app)
      .post('/api/check-answer')
      .send({ fipiId: 'DFB145', answer: 'незачем' });
    expect(res.status).toBe(200);
    expect(res.body.correct).toBeNull();
    expect(res.body.source).toBe('unavailable');
  });

  it('POST /api/variant/generate собирает вариант', async () => {
    const { app } = createTestServer();
    const res = await request(app)
      .post('/api/variant/generate')
      .send({ mode: 'custom', egeNumbers: [13, 27], count: 2 });
    expect(res.status).toBe(200);
    expect(res.body.tasks).toHaveLength(2);
  });

  it('загружает и объединяет data/answers.json + verified-answers.json, отдаёт разбор и проверяет альтернативные формы через ФИПИ', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fipi-answers-test-'));
    try {
      const answersPath = path.join(tmpDir, 'answers.json');
      const verifiedPath = path.join(tmpDir, 'verified-answers.json');
      fs.writeFileSync(
        answersPath,
        JSON.stringify({
          schemaVersion: 1,
          answers: {
            DFB145: {
              primaryAnswer: 'незачем',
              acceptedAnswers: ['незачем'],
              explanation: 'Отрицательное местоименное наречие «незачем» под ударением пишется слитно.',
              source: 'agent_verified',
              verifiedAt: '2026-12-06T19:00:00.000Z',
            },
          },
        }),
        'utf8'
      );
      fs.writeFileSync(
        verifiedPath,
        JSON.stringify({
          DFB145: {
            answers: ['незачем', 'незачемдумать'],
            display: 'незачем',
            updatedAt: '2026-12-06T20:00:00.000Z',
          },
        }),
        'utf8'
      );

      const store = new TaskStore({
        answersPath,
        verifiedPath,
        initialData: {
          meta: { scrapedAt: '2026-12-06T12:00:00.000Z', sourceUrl: '' },
          tasks: [
            {
              id: 'DFB145',
              fipiId: 'DFB145',
              egeNumber: 13,
              egeTitle: 'Правописание НЕ и НИ',
              kesCodes: ['3.7.7'],
              themes: ['3.7.7 Правописание не и ни'],
              answerType: 'short',
              html: '<p>(НЕ)ЗАЧЕМ думать</p>',
              options: [],
              matchingSlots: [],
              sourceTextHtml: null,
              hasSourceText: false,
              plainTextPreview: '(НЕ)ЗАЧЕМ думать',
              fipiCheckPayload: { guid: '0784157C', proj: 'P', mode: 'short' },
              bankOrder: 1,
            },
          ],
        },
      });

      const altProxy = {
        verify: vi.fn(async (_task: unknown, answer: string) => {
          const ok = answer === 'незачемуж';
          return { ok: true, correct: ok, rawCode: ok ? '3' : '2' };
        }),
      };

      const app = createApp({
        taskStore: store,
        fipiProxy: altProxy,
        appVersion: '1.3.0',
        clientDistDir: '/non-existent-dist',
      });

      // 1. /api/tasks/:fipiId возвращает hasVerifiedAnswer и hasExplanation
      const taskRes = await request(app).get('/api/tasks/DFB145');
      expect(taskRes.status).toBe(200);
      expect(taskRes.body.hasVerifiedAnswer).toBe(true);
      expect(taskRes.body.hasExplanation).toBe(true);

      // 2. /api/check-answer при попадании в кэш возвращает explanation без обращения к ФИПИ
      const hitRes = await request(app)
        .post('/api/check-answer')
        .send({ fipiId: 'DFB145', answer: 'незачем' });
      expect(hitRes.status).toBe(200);
      expect(hitRes.body.correct).toBe(true);
      expect(hitRes.body.source).toBe('cache');
      expect(hitRes.body.explanation).toContain('слитно');
      expect(altProxy.verify).not.toHaveBeenCalled();

      // 3. Альтернативная форма, отсутствующая в кэше, проверяется через живой ФИПИ fallback
      const altRes = await request(app)
        .post('/api/check-answer')
        .send({ fipiId: 'DFB145', answer: 'незачемуж' });
      expect(altRes.status).toBe(200);
      expect(altRes.body.correct).toBe(true);
      expect(altRes.body.source).toBe('fipi_live');
      expect(altRes.body.explanation).toContain('слитно');
      expect(altProxy.verify).toHaveBeenCalledTimes(1);

      // 4. /reveal-cache возвращает primaryAnswer, acceptedAnswers, explanation и source
      const revealRes = await request(app).post('/api/tasks/DFB145/reveal-cache');
      expect(revealRes.status).toBe(200);
      expect(revealRes.body.available).toBe(true);
      expect(revealRes.body.answer).toBe('незачем');
      expect(revealRes.body.acceptedAnswers).toContain('незачем');
      expect(revealRes.body.acceptedAnswers).toContain('незачемдумать');
      expect(revealRes.body.explanation).toContain('слитно');
      expect(revealRes.body.source).toBe('agent_verified');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('.gitignore исключает .env.local и временные runtime-данные', () => {
    const gitignore = fs.readFileSync(path.resolve(import.meta.dirname, '..', '.gitignore'), 'utf8');
    expect(gitignore).toContain('.env.local');
    expect(gitignore).toContain('data/runtime/');
  });
});
