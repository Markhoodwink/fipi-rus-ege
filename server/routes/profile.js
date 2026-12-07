import express from 'express';
import {
  evaluateLearningState,
  selectSmartSessionTasks,
} from '../../shared/adaptiveEngine.js';
import {
  DAILY_GOAL_ERROR_MESSAGE,
  parseValidDailyGoal,
} from '../../shared/progressMerge.js';
import { getSessionTokenFromRequest } from './auth.js';

export function createProfileRouter({ profileStore, taskStore }) {
  const router = express.Router();

  const resolveAuthUser = (req) => {
    const token = getSessionTokenFromRequest(req);
    return profileStore.getUserBySessionToken(token);
  };

  const requireAuth = (req, res, next) => {
    const user = resolveAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Для выполнения этого действия необходимо войти в профиль.' });
    }
    req.authUser = user;
    return next();
  };

  const buildAdaptive = (user, progress) =>
    evaluateLearningState(progress, {
      targetScore: user?.targetScore,
      dailyGoal: user?.dailyGoal,
      examDate: user?.examDate,
      taskIndex: (id) => taskStore.getRawTaskById(id),
    });

  router.patch('/settings', requireAuth, (req, res) => {
    const body = req.body && typeof req.body === 'object' ? { ...req.body } : {};
    if (body.dailyGoal !== undefined) {
      const validDailyGoal = parseValidDailyGoal(body.dailyGoal);
      if (validDailyGoal === null) {
        return res.status(400).json({ error: DAILY_GOAL_ERROR_MESSAGE });
      }
      body.dailyGoal = validDailyGoal;
    }

    const updated = profileStore.updateSettings(req.authUser.id, body);
    if (!updated) {
      return res.status(404).json({ error: 'Профиль не найден.' });
    }
    const progress = profileStore.getProgress(updated.id);
    return res.json({
      user: updated,
      adaptive: buildAdaptive(updated, progress),
    });
  });

  router.get('/progress', requireAuth, (req, res) => {
    const progress = profileStore.getProgress(req.authUser.id);
    return res.json({
      progress,
      adaptive: buildAdaptive(req.authUser, progress),
    });
  });

  router.put('/progress/sync', requireAuth, (req, res) => {
    const body = req.body || {};
    const clientProgress = body.progress || body;
    const unionBookmarks = body.unionBookmarks !== false;
    const progress = profileStore.syncProgress(req.authUser.id, clientProgress, {
      unionBookmarks,
    });
    return res.json({
      progress,
      adaptive: buildAdaptive(req.authUser, progress),
      syncedAt: new Date().toISOString(),
    });
  });

  router.post('/attempt', requireAuth, (req, res) => {
    const progress = profileStore.applyIncrementalUpdate(
      req.authUser.id,
      req.body || {},
      (id) => taskStore.getRawTaskById(id)
    );
    return res.json({
      ok: true,
      progress,
      adaptive: buildAdaptive(req.authUser, progress),
    });
  });

  router.post('/smart-session', (req, res) => {
    const user = resolveAuthUser(req);
    const body = req.body || {};
    const progress = user
      ? profileStore.getProgress(user.id)
      : body.progress || {};

    const session = selectSmartSessionTasks(taskStore.tasks, progress, {
      mode: body.mode,
      count: body.count,
      egeNumbers: Array.isArray(body.egeNumbers) ? body.egeNumbers : undefined,
      theme: typeof body.theme === 'string' ? body.theme : undefined,
      format22: typeof body.format22 === 'string' ? body.format22 : undefined,
      seed: body.seed,
      targetScore: user?.targetScore ?? body.targetScore,
      dailyGoal: user?.dailyGoal ?? body.dailyGoal,
    });

    return res.json({
      mode: session.mode,
      title: session.title,
      description: session.description,
      items: session.items.map((item) => ({
        task: taskStore.toPublicTask(item.task),
        bucket: item.bucket,
        reasonBadge: item.reasonBadge,
        reasonDetail: item.reasonDetail,
      })),
      adaptive: session.learningState,
    });
  });

  return router;
}
