const CACHE_NAME = 'fipi-rus-ege-v1.6.0';
const API_CACHE_NAME = 'fipi-rus-ege-api-v1.6.0';
const VALID_CACHES = new Set([CACHE_NAME, API_CACHE_NAME]);

const APP_SHELL_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/favicon.svg',
];

const OFFLINE_HTML = `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <title>Нет подключения • Русский ЕГЭ</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: #FAF8F4;
        color: #1B1F23;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }
      .card {
        max-width: 420px;
        background: #FFFFFF;
        border: 1px solid #E2DCD0;
        border-radius: 16px;
        padding: 28px;
        text-align: center;
        box-shadow: 0 4px 16px rgba(27, 31, 35, 0.06);
      }
      .emblem {
        width: 48px;
        height: 48px;
        margin: 0 auto 14px;
        border-radius: 12px;
        background: #8B1E3F;
        color: #FAF8F4;
        font-family: Georgia, serif;
        font-size: 26px;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      h1 { margin: 0 0 8px; font-family: Georgia, serif; font-size: 20px; }
      p { margin: 0 0 18px; color: #4D555E; font-size: 14px; line-height: 1.5; }
      button {
        border: 0;
        border-radius: 10px;
        background: #8B1E3F;
        color: #FFFFFF;
        padding: 10px 18px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="emblem">Я</div>
      <h1>Нет подключения к сети</h1>
      <p>Проверьте интернет-соединение и обновите страницу — сохранённый локальный прогресс никуда не пропадёт.</p>
      <button onclick="location.reload()">Попробовать снова</button>
    </div>
  </body>
</html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          APP_SHELL_URLS.map((url) =>
            cache.add(url).catch(() => {
              // Не прерываем установку SW при временной ошибке одного ассета
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => !VALID_CACHES.has(key)).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isExcludedApiPath(pathname) {
  return (
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/profile') ||
    pathname.includes('/api/auth/') ||
    pathname.includes('/api/profile/')
  );
}

function isCacheableReadApiPath(pathname) {
  return (
    pathname === '/api/meta' ||
    pathname === '/api/tasks' ||
    pathname.startsWith('/api/tasks/')
  );
}

function isStaticAssetPath(pathname) {
  return (
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/icons/') ||
    pathname.startsWith('/fipi-assets/') ||
    pathname === '/manifest.webmanifest'
  );
}

async function networkFirstApi(request) {
  const cache = await caches.open(API_CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok && response.status === 200) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    return new Response(
      JSON.stringify({
        error: 'Нет подключения к сети. Не удалось загрузить данные с сервера.',
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      }
    );
  }
}

async function cacheFirstStatic(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) {
    // Для нехешированных файлов (иконки, манифест) обновляем кэш в фоне (stale-while-revalidate)
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/assets/')) {
      fetch(request)
        .then((fresh) => {
          if (fresh && fresh.ok && fresh.status === 200) {
            cache.put(request, fresh.clone()).catch(() => {});
          }
        })
        .catch(() => {});
    }
    return cached;
  }

  const response = await fetch(request);
  if (response && response.ok && response.status === 200) {
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

async function networkFirstNavigation(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response && response.ok && response.status === 200) {
      cache.put('/', response.clone()).catch(() => {});
    }
    return response;
  } catch {
    const cachedRoot = await cache.match('/', { ignoreSearch: true });
    if (cachedRoot) return cachedRoot;
    const cachedIndex = await cache.match('/index.html', { ignoreSearch: true });
    if (cachedIndex) return cachedIndex;
    return new Response(OFFLINE_HTML, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Никогда не перехватываем и не кэшируем мутирующие запросы (POST, PUT, PATCH, DELETE)
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Никогда не кэшируем авторизацию и персональный профиль
  if (isExcludedApiPath(url.pathname)) return;

  // Read-only GET API (/api/meta, /api/tasks): Network-first с кэш-фолбэком
  if (isCacheableReadApiPath(url.pathname)) {
    event.respondWith(networkFirstApi(request));
    return;
  }

  // Прочие /api/* (например, /api/health) идут напрямую в сеть
  if (url.pathname.startsWith('/api/')) return;

  // Навигация SPA (App Shell)
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  // Статика и ассеты (/assets/*, /icons/*, /fipi-assets/*, /manifest.webmanifest)
  if (isStaticAssetPath(url.pathname)) {
    event.respondWith(cacheFirstStatic(request));
  }
});
