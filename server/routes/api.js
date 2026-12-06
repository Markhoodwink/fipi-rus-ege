import express from 'express';
import {
  normalizeUserAnswer,
  formatDisplayAnswer,
} from '../../shared/answerNormalizer.js';

export function createApiRouter({ taskStore, fipiProxy, appVersion }) {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      version: appVersion,
      tasksLoaded: taskStore.meta.totalTasks,
      verifiedCached: Object.keys(taskStore.verifiedAnswers).length,
      uptime: Math.round(process.uptime()),
    });
  });

  router.get('/meta', (_req, res) => {
    res.json(taskStore.getMeta());
  });

  router.get('/tasks', (req, res) => {
    const result = taskStore.queryTasks({
      egeNumber: req.query.egeNumber,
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
    const entry = taskStore.getVerifiedEntry(task.fipiId);
    if (!entry || !entry.answers?.length) {
      return res.json({
        available: false,
        answer: null,
        message:
          'Проверенный ответ для этого задания пока не сохранён в базе кэша. Как только кто-то даст верный ответ через проверку ФИПИ, он появится здесь.',
      });
    }
    const formatted = entry.display || formatDisplayAnswer(entry.answers[0], task.answerType);
    return res.json({
      available: true,
      answer: formatted,
      updatedAt: entry.updatedAt,
      message: 'Показан ответ, ранее подтверждённый системой ФИПИ.',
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

    // 1. Быстрая проверка по локальному кэшу подтверждённых ответов
    if (taskStore.isAnswerVerifiedLocally(task.fipiId, normalized)) {
      return res.json({
        correct: true,
        source: 'cache',
        normalizedAnswer: normalized,
        hasCachedAnswer: true,
        message: 'Верно! Ответ подтверждён базой проверенных решений.',
      });
    }

    // 2. Живая прокси-проверка через сервер ФИПИ solve.php
    const fipiResult = await fipiProxy.verify(task, rawAnswer);
    if (fipiResult.ok && fipiResult.correct === true) {
      const display = formatDisplayAnswer(normalized, task.answerType);
      taskStore.recordVerifiedAnswer(task.fipiId, normalized, display);
      return res.json({
        correct: true,
        source: 'fipi_live',
        normalizedAnswer: normalized,
        hasCachedAnswer: true,
        message: 'Верно! Ответ подтверждён официальной системой ФИПИ.',
      });
    }

    if (fipiResult.ok && fipiResult.correct === false) {
      return res.json({
        correct: false,
        source: 'fipi_live',
        normalizedAnswer: normalized,
        hasCachedAnswer: taskStore.hasCachedAnswer(task.fipiId),
        message: 'Ответ неверный. Проверьте формулировку задания и попробуйте ещё раз.',
      });
    }

    // 3. Деградация без ошибки 500, если сервер ФИПИ временно недоступен
    return res.json({
      correct: null,
      source: 'unavailable',
      normalizedAnswer: normalized,
      hasCachedAnswer: taskStore.hasCachedAnswer(task.fipiId),
      message:
        'Сервер проверки ФИПИ сейчас не отвечает. Попробуйте отправить ответ чуть позже или воспользуйтесь самопроверкой.',
    });
  });

  return router;
}
