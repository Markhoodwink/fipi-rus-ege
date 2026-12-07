import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { TaskStore } from '../server/services/taskStore.js';
import { parseInitialTabFromSearch } from '../client/src/lib/pwa';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'client', 'public');
const MANIFEST_PATH = path.join(PUBLIC_DIR, 'manifest.webmanifest');
const SW_PATH = path.join(PUBLIC_DIR, 'sw.js');

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe('PWA: манифест, иконки, Service Worker и маршрутизация вкладок', () => {
  it('manifest.webmanifest существует, валиден, на русском языке и ссылается на существующие PNG-иконки', () => {
    expect(fs.existsSync(MANIFEST_PATH)).toBe(true);
    const raw = fs.readFileSync(MANIFEST_PATH, 'utf8');
    const manifest = JSON.parse(raw) as {
      name: string;
      short_name: string;
      description: string;
      lang: string;
      display: string;
      start_url: string;
      scope: string;
      icons: { src: string; sizes: string; type: string; purpose?: string }[];
      shortcuts: { name: string; url: string }[];
    };

    expect(manifest.name).toBe('Русский ЕГЭ • Архив ФИПИ');
    expect(manifest.short_name).toBe('ЕГЭ Русский');
    expect(manifest.lang).toBe('ru');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.description).toMatch(/[А-Яа-яЁё]/);

    // Проверяем, что все иконки из манифеста физически существуют и являются валидными PNG
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
    const purposes = manifest.icons.map((ic) => ic.purpose);
    expect(purposes).toContain('any');
    expect(purposes).toContain('maskable');

    for (const icon of manifest.icons) {
      const rel = icon.src.replace(/^\/+/, '');
      const fullPath = path.join(PUBLIC_DIR, rel);
      expect(fs.existsSync(fullPath)).toBe(true);
      const buf = fs.readFileSync(fullPath);
      expect(buf.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
    }

    // Проверяем дополнительные иконки для iOS и браузеров
    for (const extra of ['icons/apple-touch-icon.png', 'icons/favicon-32.png', 'icons/favicon.svg']) {
      expect(fs.existsSync(path.join(PUBLIC_DIR, extra))).toBe(true);
    }

    // Проверяем ярлыки быстрого запуска
    const shortcutUrls = manifest.shortcuts.map((s) => s.url);
    expect(shortcutUrls).toContain('/?tab=plan');
    expect(shortcutUrls).toContain('/?tab=bank');
    expect(shortcutUrls).toContain('/?tab=variant');
  });

  it('sw.js существует, содержит актуальный кэш v1.5.1 и исключает кэширование auth/profile и мутирующих запросов', () => {
    expect(fs.existsSync(SW_PATH)).toBe(true);
    const swContent = fs.readFileSync(SW_PATH, 'utf8');

    expect(swContent).toContain("CACHE_NAME = 'fipi-rus-ege-v1.5.1'");
    expect(swContent).toContain("API_CACHE_NAME = 'fipi-rus-ege-api-v1.5.1'");
    expect(swContent).toContain('/api/auth');
    expect(swContent).toContain('/api/profile');
    expect(swContent).toContain("request.method !== 'GET'");
    expect(swContent).toContain('clients.claim()');
    expect(swContent).toContain('ignoreSearch: true');
  });

  it('Express отдаёт /manifest.webmanifest с application/manifest+json и /sw.js с Cache-Control: no-cache', async () => {
    const taskStore = new TaskStore({
      initialData: {
        meta: { scrapedAt: null, sourceUrl: '' },
        tasks: [],
      },
    });
    const app = createApp({
      taskStore,
      fipiProxy: { verify: async () => ({ ok: false, correct: null }) },
      appVersion: '1.3.0',
      clientDistDir: PUBLIC_DIR,
    });

    const manifestRes = await request(app).get('/manifest.webmanifest');
    expect(manifestRes.status).toBe(200);
    expect(manifestRes.headers['content-type']).toContain('application/manifest+json');

    const swRes = await request(app).get('/sw.js');
    expect(swRes.status).toBe(200);
    expect(swRes.headers['cache-control']).toContain('no-cache');

    const iconRes = await request(app).get('/icons/icon-192.png');
    expect(iconRes.status).toBe(200);
    expect(iconRes.headers['content-type']).toContain('image/png');
  });

  it('parseInitialTabFromSearch корректно разбирает ?tab= для PWA-ярлыков', () => {
    expect(parseInitialTabFromSearch('')).toBe('plan');
    expect(parseInitialTabFromSearch('?tab=plan')).toBe('plan');
    expect(parseInitialTabFromSearch('?tab=bank')).toBe('bank');
    expect(parseInitialTabFromSearch('?tab=variant')).toBe('variant');
    expect(parseInitialTabFromSearch('?tab=mistakes')).toBe('mistakes');
    expect(parseInitialTabFromSearch('?tab=stats')).toBe('stats');
    expect(parseInitialTabFromSearch('?foo=1&tab=BANK')).toBe('bank');
    expect(parseInitialTabFromSearch('?tab=unknown')).toBe('plan');
    expect(parseInitialTabFromSearch('?tab=unknown', 'bank')).toBe('bank');
  });
});
