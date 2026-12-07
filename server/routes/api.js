import express from 'express';
import {
  normalizeUserAnswer,
  formatDisplayAnswer,
} from '../../shared/answerNormalizer.js';

export function createApiRouter({ taskStore, fipiProxy, appVersion }) {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    const verifiedAnswersCount = taskStore.getVerifiedAnswersCount();
    res.json({
      status: 'ok',
      version: appVersion,
      tasksLoaded: taskStore.meta.totalTasks,
      verifiedCached: verifiedAnswersCount,
      verifiedAnswersCount,
      explanationsCount: taskStore.getExplanationsCount(),
      uptime: Math.round(process.uptime()),
    });
  });

  router.get('/meta', (_req, res) => {
    res.json(taskStore.getMeta());
  });

  router.get('/offline-bundle', (req, res) => {
    const tasks = taskStore.tasks.map((t) => taskStore.toPublicTask(t));
    const answers = {};
    const answerIds = new Set();

    for (const t of taskStore.tasks) {
      answerIds.add(t.fipiId);
    }
    if (taskStore.answersDb?.answers) {
      for (const id of Object.keys(taskStore.answersDb.answers)) {
        answerIds.add(String(id).toUpperCase());
      }
    }
    if (taskStore.verifiedAnswers) {
      for (const id of Object.keys(taskStore.verifiedAnswers)) {
        answerIds.add(String(id).toUpperCase());
      }
    }

    for (const id of answerIds) {
      const entry = taskStore.getCombinedAnswerEntry(id);
      if (!entry) continue;
      answers[id] = {
        primaryAnswer: entry.primaryAnswer,
        acceptedAnswers: entry.acceptedAnswers,
        normalizedAnswers: entry.normalizedAnswers,
        explanation: entry.explanation,
        source: entry.source,
        verifiedAt: entry.verifiedAt,
      };
    }

    const meta = taskStore.getMeta();
    const totalTasks = tasks.length;
    const totalAnswers = Object.keys(answers).length;
    const etag = `W/"${appVersion}-${totalTasks}-${totalAnswers}"`;

    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'no-cache');

    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }

    return res.json({
      version: appVersion,
      generatedAt: new Date().toISOString(),
      totalTasks,
      totalAnswers,
      tasks,
      answers,
      meta,
    });
  });

  router.get('/tasks', (req, res) => {
    const result = taskStore.queryTasks({
      egeNumber: req.query.egeNumber,
      format22: req.query.format22,
      theme: req.query.theme,
      answerType: req.query.answerType,
      q: req.query.q,
      ids: req.query.ids,
      sort: req.query.sort,
      seed: req.query.seed,
      page: req.query.page,
      limit: req.query.limit,
    });
    res.json(result);
  });

  router.get('/tasks/:fipiId', (req, res) => {
    const task = taskStore.getTaskById(req.params.fipiId);
    if (!task) {
      return res.status(404).json({ error: 'Задание с указанным номером ФИПИ не найдено.' });
    }
    return res.json(task);
  });

  router.post('/tasks/:fipiId/reveal-cache', (req, res) => {
    const task = taskStore.getRawTaskById(req.params.fipiId);
    if (!task) {
      return res.status(404).json({ error: 'Задание не найдено.' });
    }
    const entry = taskStore.getCombinedAnswerEntry(task.fipiId);
    if (!entry || !entry.primaryAnswer) {
      return res.json({
        available: false,
        answer: null,
        acceptedAnswers: [],
        explanation: null,
        source: null,
        message:
          'Проверенный ответ для этого задания пока не сохранён в базе. Как только кто-то даст верный ответ через проверку ФИПИ, он появится здесь.',
      });
    }
    return res.json({
      available: true,
      answer: entry.primaryAnswer,
      acceptedAnswers: entry.acceptedAnswers,
      explanation: entry.explanation,
      source: entry.source,
      updatedAt: entry.verifiedAt,
      message: 'Показан ответ, подтверждённый официальной системой ФИПИ.',
    });
  });

  router.post('/variant/generate', (req, res) => {
    const body = req.body || {};
    const variant = taskStore.generateVariant({
      mode: body.mode === 'custom' ? 'custom' : 'full',
      egeNumbers: Array.isArray(body.egeNumbers) ? body.egeNumbers : [],
      count: body.count,
      excludeIds: Array.isArray(body.excludeIds) ? body.excludeIds : [],
      seed: body.seed,
      format22: typeof body.format22 === 'string' ? body.format22 : undefined,
    });
    res.json(variant);
  });

  router.post('/check-answer', async (req, res) => {
    const { fipiId, answer } = req.body || {};
    if (!fipiId) {
      return res.status(400).json({ error: 'Не указан идентификатор задания (fipiId).' });
    }
    const task = taskStore.getRawTaskById(fipiId);
    if (!task) {
      return res.status(404).json({ error: 'Задание не найдено в базе.' });
    }

    if (task.answerType === 'extended' || !task.fipiCheckPayload?.guid) {
      return res.json({
        correct: null,
        source: 'self_check',
        hasCachedAnswer: false,
        message:
          'Это задание требует развёрнутого ответа или самопроверки. Оцените работу самостоятельно по критериям ЕГЭ.',
      });
    }

    const rawAnswer = String(answer ?? '').trim();
    if (!rawAnswer) {
      return res.status(400).json({
        correct: null,
        source: 'validation',
        message: 'Введите ответ перед проверкой.',
      });
    }

    const normalized = normalizeUserAnswer(rawAnswer, {
      answerType: task.answerType,
      optionCount: task.fipiCheckPayload.optionCount,
    });

    if (!normalized) {
      return res.status(400).json({
        correct: null,
        source: 'validation',
        message: 'Некорректный формат ответа. Проверьте введённые символы.',
      });
    }

    // 1. Быстрая проверка по локальной базе подтверждённых ответов (answers.json + verified-answers.json)
    if (taskStore.isAnswerVerifiedLocally(task.fipiId, normalized)) {
      const entry = taskStore.getCombinedAnswerEntry(task.fipiId);
      return res.json({
        correct: true,
        source: 'cache',
        normalizedAnswer: normalized,
        hasCachedAnswer: true,
        hasVerifiedAnswer: true,
        explanation: entry?.explanation || null,
        message: 'Верно! Ответ подтверждён базой проверенных решений.',
      });
    }

    // 2. Живая прокси-проверка через сервер ФИПИ solve.php
    // (Важно даже при наличии кэша: в заданиях ЕГЭ часто принимаются альтернативные варианты или перестановки цифр)
    const fipiResult = await fipiProxy.verify(task, rawAnswer);
    if (fipiResult.ok && fipiResult.correct === true) {
      const display = formatDisplayAnswer(normalized, task.answerType);
      taskStore.recordVerifiedAnswer(task.fipiId, normalized, display);
      const entry = taskStore.getCombinedAnswerEntry(task.fipiId);
      return res.json({
        correct: true,
        source: 'fipi_live',
        normalizedAnswer: normalized,
        hasCachedAnswer: true,
        hasVerifiedAnswer: true,
        explanation: entry?.explanation || null,
        message: 'Верно! Ответ подтверждён официальной системой ФИПИ.',
      });
    }

    if (fipiResult.ok && fipiResult.correct === false) {
      const hasVerified = taskStore.hasVerifiedAnswer(task.fipiId);
      return res.json({
        correct: false,
        source: 'fipi_live',
        normalizedAnswer: normalized,
        hasCachedAnswer: hasVerified,
        hasVerifiedAnswer: hasVerified,
        message: 'Ответ неверный. Проверьте формулировку задания и попробуйте ещё раз.',
      });
    }

    // 3. Деградация без ошибки 500, если сервер ФИПИ временно недоступен
    const hasVerified = taskStore.hasVerifiedAnswer(task.fipiId);
    return res.json({
      correct: null,
      source: 'unavailable',
      normalizedAnswer: normalized,
      hasCachedAnswer: hasVerified,
      hasVerifiedAnswer: hasVerified,
      message:
        'Сервер проверки ФИПИ сейчас не отвечает. Попробуйте отправить ответ чуть позже или воспользуйтесь самопроверкой.',
    });
  });

  return router;
}
