import express from 'express';
import { evaluateLearningState } from '../../shared/adaptiveEngine.js';
import { SESSION_TTL_MS } from '../services/profileStore.js';

export const SESSION_COOKIE_NAME = 'fipi_session';

export function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function getSessionTokenFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function isHttpsRequest(req) {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return proto.split(',')[0].trim() === 'https';
}

function setSessionCookie(req, res, token) {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req, res) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

/**
 * Лёгкий in-memory rate-limiter для защиты /api/auth/login и /api/auth/register от перебора.
 */
function createRateLimiter({ maxRequests = 20, windowMs = 15 * 60 * 1000 } = {}) {
  const buckets = new Map();

  return (req, res, next) => {
    const ip =
      String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.ip ||
      req.socket?.remoteAddress ||
      'unknown';
    const now = Date.now();

    // Периодическая очистка устаревших записей (экономим ОЗУ на VPS)
    if (buckets.size > 500) {
      for (const [k, b] of buckets.entries()) {
        if (b.resetAt <= now) buckets.delete(k);
      }
    }

    let bucket = buckets.get(ip);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(ip, bucket);
    }

    bucket.count += 1;
    if (bucket.count > maxRequests) {
      return res.status(429).json({
        error: 'Слишком много попыток входа или регистрации. Повторите через несколько минут.',
      });
    }
    return next();
  };
}

export function createAuthRouter({ profileStore, taskStore, rateLimitOptions }) {
  const router = express.Router();
  const authRateLimit =
    rateLimitOptions === false ? (_req, _res, next) => next() : createRateLimiter(rateLimitOptions);

  const buildAdaptive = (user, progress) =>
    evaluateLearningState(progress, {
      targetScore: user.targetScore,
      dailyGoal: user.dailyGoal,
      examDate: user.examDate,
      taskIndex: (id) => taskStore.getRawTaskById(id),
    });

  router.post('/register', authRateLimit, (req, res) => {
    const { username, password, displayName, initialProgress } = req.body || {};
    const result = profileStore.registerUser({
      username,
      password,
      displayName,
      initialProgress,
    });
    if (!result.ok) {
      return res.status(result.status || 400).json({ error: result.error });
    }
    setSessionCookie(req, res, result.token);
    return res.status(201).json({
      user: result.user,
      progress: result.progress,
      adaptive: buildAdaptive(result.user, result.progress),
    });
  });

  router.post('/login', authRateLimit, (req, res) => {
    const { username, password, initialProgress } = req.body || {};
    const result = profileStore.authenticateUser({
      username,
      password,
      initialProgress,
    });
    if (!result.ok) {
      return res.status(result.status || 401).json({ error: result.error });
    }
    setSessionCookie(req, res, result.token);
    return res.json({
      user: result.user,
      progress: result.progress,
      adaptive: buildAdaptive(result.user, result.progress),
    });
  });

  router.post('/logout', (req, res) => {
    const token = getSessionTokenFromRequest(req);
    if (token) {
      profileStore.revokeSession(token);
    }
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  });

  router.get('/me', (req, res) => {
    const token = getSessionTokenFromRequest(req);
    const user = profileStore.getUserBySessionToken(token);
    return res.json({ user: user || null });
  });

  return router;
}
