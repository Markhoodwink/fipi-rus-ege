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
});
