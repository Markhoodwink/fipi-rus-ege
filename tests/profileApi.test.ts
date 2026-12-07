import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { TaskStore } from '../server/services/taskStore.js';
import { ProfileStore } from '../server/services/profileStore.js';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function createProfileTestEnv() {
  const runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fipi-profile-test-'));
  tempDirs.push(runtimeDir);

  const tasks = [];
  for (let num = 1; num <= 15; num++) {
    tasks.push({
      id: `TASK_${num}_A`,
      fipiId: `TASK_${num}_A`,
      egeNumber: num,
      egeTitle: `Задание №${num}`,
      kesCodes: [`3.${num}`],
      themes: [`3.${num} Правило №${num}`],
      answerType: 'short',
      html: `<p>Условие ${num}</p>`,
      options: [],
      matchingSlots: [],
      sourceTextHtml: null,
      hasSourceText: false,
      plainTextPreview: `Условие ${num}`,
      fipiCheckPayload: { guid: `GUID_${num}`, proj: 'TEST', mode: 'short' },
      bankOrder: num,
    });
  }

  const taskStore = new TaskStore({
    initialData: {
      meta: { scrapedAt: '2026-12-06T12:00:00.000Z', sourceUrl: 'https://ege.fipi.ru' },
      tasks,
    },
  });

  const profileStore = new ProfileStore({ runtimeDir });
  const app = createApp({
    taskStore,
    fipiProxy: { verify: async () => ({ ok: true, correct: true }) },
    profileStore,
    authRateLimitOptions: false,
    appVersion: '1.1.0',
    clientDistDir: '/non-existent-dist',
  });

  return { app, runtimeDir, taskStore, profileStore };
}

describe('Auth & Profile Cloud Sync REST API', () => {
  it('регистрация, отказ при дубликате логина, вход, неверный пароль, /me и выход', async () => {
    const { app, runtimeDir } = createProfileTestEnv();
    const agent = request.agent(app);

    // Гость -> { user: null }
    const guestMe = await agent.get('/api/auth/me');
    expect(guestMe.status).toBe(200);
    expect(guestMe.body.user).toBeNull();

    // Регистрация с переносом гостевого прогресса v1
    const reg = await agent.post('/api/auth/register').send({
      username: 'anna_ege',
      password: 'secretPassword123',
      displayName: 'Анна',
      initialProgress: {
        schemaVersion: 1,
        theme: 'dark',
        streak: 3,
        bestStreak: 4,
        favorites: ['task_9_a'],
        notes: { task_9_a: 'Проверить корень' },
        tasks: {
          task_9_a: {
            fipiId: 'task_9_a',
            egeNumber: 9,
            status: 'correct',
            attempts: [{ answer: '23', correct: true, at: '2026-12-05T10:00:00.000Z' }],
            updatedAt: '2026-12-05T10:00:00.000Z',
          },
        },
      },
    });

    expect(reg.status).toBe(201);
    expect(reg.body.user.username).toBe('anna_ege');
    expect(reg.body.user.displayName).toBe('Анна');
    expect(reg.body.progress.schemaVersion).toBe(2);
    expect(reg.body.progress.tasks.TASK_9_A.status).toBe('correct');
    expect(reg.body.progress.favorites).toContain('TASK_9_A');
    expect(reg.body.adaptive.overview.totalSolvedUnique).toBe(1);

    // Проверка создания отдельных файлов в data/runtime/
    expect(fs.existsSync(path.join(runtimeDir, 'users.json'))).toBe(true);
    expect(fs.existsSync(path.join(runtimeDir, 'sessions.json'))).toBe(true);
    expect(fs.existsSync(path.join(runtimeDir, 'progress', `${reg.body.user.id}.json`))).toBe(true);

    // Дубликат логина (регистронезависимый) -> 409
    const dup = await request(app).post('/api/auth/register').send({
      username: 'ANNA_EGE',
      password: 'anotherPassword123',
    });
    expect(dup.status).toBe(409);

    // Проверка /api/auth/me с кукой
    const authMe = await agent.get('/api/auth/me');
    expect(authMe.status).toBe(200);
    expect(authMe.body.user.username).toBe('anna_ege');

    // Выход
    const logout = await agent.post('/api/auth/logout');
    expect(logout.status).toBe(200);
    const afterLogoutMe = await agent.get('/api/auth/me');
    expect(afterLogoutMe.body.user).toBeNull();

    // Неверный пароль -> 401
    const badLogin = await agent.post('/api/auth/login').send({
      username: 'anna_ege',
      password: 'wrongPassword',
    });
    expect(badLogin.status).toBe(401);

    // Успешный вход
    const goodLogin = await agent.post('/api/auth/login').send({
      username: 'anna_ege',
      password: 'secretPassword123',
    });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.user.displayName).toBe('Анна');
    expect(goodLogin.body.progress.tasks.TASK_9_A.note).toBe('Проверить корень');
  });

  it('обновляет настройки профиля, безопасно сливает прогресс v1 и записывает попытки + умную тренировку', async () => {
    const { app, runtimeDir } = createProfileTestEnv();
    const agent = request.agent(app);

    await agent.post('/api/auth/register').send({
      username: 'ivan_2026',
      password: 'password123',
    });

    // Обновление настроек профиля
    const settingsRes = await agent.patch('/api/profile/settings').send({
      displayName: 'Иван Петров',
      targetScore: 94,
      examDate: '2027-05-28',
      dailyGoal: 20,
    });
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.user.displayName).toBe('Иван Петров');
    expect(settingsRes.body.user.targetScore).toBe(94);
    expect(settingsRes.body.user.examDate).toBe('2027-05-28');
    expect(settingsRes.body.user.dailyGoal).toBe(20);
    expect(settingsRes.body.adaptive.forecast.targetScore).toBe(94);

    // Инкрементальная запись попытки, заметки, избранного и завершённого варианта
    const att1 = await agent.post('/api/profile/attempt').send({
      kind: 'attempt',
      fipiId: 'TASK_12_A',
      egeNumber: 12,
      answer: '12',
      correct: false,
      source: 'bank',
    });
    expect(att1.status).toBe(200);
    expect(att1.body.progress.tasks.TASK_12_A.status).toBe('wrong');
    expect(att1.body.progress.attemptHistory).toHaveLength(1);

    await agent.post('/api/profile/attempt').send({
      kind: 'bookmark',
      fipiId: 'TASK_12_A',
      bookmarked: true,
    });

    await agent.post('/api/profile/attempt').send({
      kind: 'note',
      fipiId: 'TASK_12_A',
      note: 'Глаголы I и II спряжения',
    });

    await agent.post('/api/profile/attempt').send({
      kind: 'variant',
      variant: {
        id: 'var_test_1',
        mode: 'full',
        primaryScore: 38,
        secondaryScore: 75,
        totalTasks: 27,
        correctCount: 20,
        durationSec: 4200,
        perEgeBreakdown: { '12': { total: 1, correct: 0 } },
      },
    });

    // Синхронизация со старым клиентом v1 (не должна стирать серверные данные!)
    const syncRes = await agent.put('/api/profile/progress/sync').send({
      schemaVersion: 1,
      theme: 'light',
      streak: 2,
      bestStreak: 6,
      favorites: ['TASK_4_A'],
      notes: { TASK_4_A: 'торты, банты' },
      tasks: {
        TASK_4_A: {
          fipiId: 'TASK_4_A',
          egeNumber: 4,
          status: 'correct',
          attempts: [{ answer: '24', correct: true, at: '2026-12-06T09:00:00.000Z' }],
          updatedAt: '2026-12-06T09:00:00.000Z',
        },
      },
    });

    expect(syncRes.status).toBe(200);
    expect(syncRes.body.progress.tasks.TASK_12_A.status).toBe('wrong');
    expect(syncRes.body.progress.tasks.TASK_12_A.note).toBe('Глаголы I и II спряжения');
    expect(syncRes.body.progress.tasks.TASK_4_A.status).toBe('correct');
    expect(syncRes.body.progress.favorites).toEqual(expect.arrayContaining(['TASK_12_A', 'TASK_4_A']));
    expect(syncRes.body.progress.variantHistory).toHaveLength(1);
    expect(syncRes.body.progress.bestStreak).toBe(6);

    // Получение GET /api/profile/progress
    const progRes = await agent.get('/api/profile/progress');
    expect(progRes.status).toBe(200);
    expect(progRes.body.adaptive.recommendations.length).toBeGreaterThan(0);

    // Генерация умной тренировки POST /api/profile/smart-session
    const smartRes = await agent.post('/api/profile/smart-session').send({
      mode: 'optimal',
      count: 10,
      seed: 77,
    });
    expect(smartRes.status).toBe(200);
    expect(smartRes.body.items).toHaveLength(10);
    expect(smartRes.body.items[0].task.fipiId).toBeTruthy();
    expect(smartRes.body.items[0].reasonBadge).toBeTruthy();

    // Проверяем, что данные восстанавливаются при перезагрузке ProfileStore с диска
    const reloadedStore = new ProfileStore({ runtimeDir });
    const users = Object.values(reloadedStore.users);
    expect(users).toHaveLength(1);
    const reloadedProgress = reloadedStore.getProgress(users[0].id);
    expect(reloadedProgress.tasks.TASK_12_A.note).toBe('Глаголы I и II спряжения');
    expect(reloadedProgress.variantHistory).toHaveLength(1);
  });

  it('принимает пользовательскую дневную цель 1..200 и отклоняет некорректные значения с понятным сообщением', async () => {
    const { app } = createProfileTestEnv();
    const agent = request.agent(app);

    await agent.post('/api/auth/register').send({
      username: 'goal_tester',
      password: 'password123',
    });

    // Допустимые значения: 1, 12, 45, 200
    for (const validGoal of [1, 12, 45, 200]) {
      const res = await agent.patch('/api/profile/settings').send({ dailyGoal: validGoal });
      expect(res.status).toBe(200);
      expect(res.body.user.dailyGoal).toBe(validGoal);
      expect(res.body.adaptive.activity.dailyGoal).toBe(validGoal);

      const meRes = await agent.get('/api/auth/me');
      expect(meRes.status).toBe(200);
      expect(meRes.body.user.dailyGoal).toBe(validGoal);

      const progressRes = await agent.get('/api/profile/progress');
      expect(progressRes.status).toBe(200);
      expect(progressRes.body.progress.preferences.dailyGoal).toBe(validGoal);
      expect(progressRes.body.adaptive.activity.dailyGoal).toBe(validGoal);
    }

    // Недопустимые значения: 0, -3, 201, 10.5
    for (const invalidGoal of [0, -3, 201, 10.5, 'abc']) {
      const badRes = await agent.patch('/api/profile/settings').send({ dailyGoal: invalidGoal });
      expect(badRes.status).toBe(400);
      expect(badRes.body.error).toContain('от 1 до 200');
    }

    // После отклонённых запросов сохраняется последнее валидное значение (200)
    const afterBadMe = await agent.get('/api/auth/me');
    expect(afterBadMe.body.user.dailyGoal).toBe(200);
  });
});
