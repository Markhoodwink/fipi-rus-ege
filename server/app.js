import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import compression from 'compression';
import { createApiRouter } from './routes/api.js';
import { createAuthRouter } from './routes/auth.js';
import { createProfileRouter } from './routes/profile.js';
import { ProfileStore } from './services/profileStore.js';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function normalizeBasePath(raw) {
  if (!raw || raw === '/') return '';
  const trimmed = String(raw).trim().replace(/\/+$/, '');
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function createApp({
  taskStore,
  fipiProxy,
  profileStore = new ProfileStore(),
  authRateLimitOptions,
  appVersion = '1.2.0',
  basePath = process.env.BASE_PATH || '',
  clientDistDir = path.join(ROOT_DIR, 'client', 'dist'),
  assetsDir = path.join(ROOT_DIR, 'public', 'fipi-assets'),
}) {
  const app = express();
  const normalizedBase = normalizeBasePath(basePath);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));

  const apiRouter = createApiRouter({ taskStore, fipiProxy, appVersion });
  const authRouter = createAuthRouter({
    profileStore,
    taskStore,
    rateLimitOptions: authRateLimitOptions,
  });
  const profileRouter = createProfileRouter({ profileStore, taskStore });

  // Поддерживаем API и по корню /api, и под префиксом BASE_PATH/api (для обратной совместимости)
  app.use('/api/auth', authRouter);
  app.use('/api/profile', profileRouter);
  app.use('/api', apiRouter);
  if (normalizedBase) {
    app.use(`${normalizedBase}/api/auth`, authRouter);
    app.use(`${normalizedBase}/api/profile`, profileRouter);
    app.use(`${normalizedBase}/api`, apiRouter);
  }

  // Зеркалированные изображения ФИПИ с длительным кэшем
  const staticAssetOpts = { maxAge: '30d', immutable: true };
  app.use('/fipi-assets', express.static(assetsDir, staticAssetOpts));
  if (normalizedBase) {
    app.use(`${normalizedBase}/fipi-assets`, express.static(assetsDir, staticAssetOpts));
  }

  // Собранный фронтенд Vite (client/dist)
  if (fs.existsSync(clientDistDir)) {
    const staticDistOpts = {
      maxAge: '7d',
      setHeaders(res, filePath) {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (filePath.endsWith('sw.js')) {
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
        } else if (filePath.endsWith('manifest.webmanifest')) {
          res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    };
    if (normalizedBase) {
      app.use(normalizedBase, express.static(clientDistDir, staticDistOpts));
    }
    app.use('/', express.static(clientDistDir, staticDistOpts));

    const indexHtmlPath = path.join(clientDistDir, 'index.html');
    const serveSpa = (req, res, next) => {
      if (req.method !== 'GET') return next();
      if (req.path.includes('/api/')) return next();
      if (fs.existsSync(indexHtmlPath)) {
        res.setHeader('Cache-Control', 'no-cache');
        return res.sendFile(indexHtmlPath);
      }
      return next();
    };

    if (normalizedBase) {
      app.get(`${normalizedBase}`, serveSpa);
      app.get(`${normalizedBase}/*`, serveSpa);
    }
    app.get('*', serveSpa);
  }

  // Глобальный обработчик ошибок JSON
  app.use((err, _req, res, _next) => {
    console.error('[server error]', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера. Попробуйте повторить запрос.' });
  });

  return app;
}
