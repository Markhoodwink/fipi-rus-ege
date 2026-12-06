import { useState, useEffect, useCallback } from 'react';
import type { ActiveTab } from '../types';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

const VALID_TABS: readonly ActiveTab[] = ['plan', 'bank', 'variant', 'mistakes', 'stats'];
const PWA_DISMISS_STORAGE_KEY = 'fipi_rus_ege_pwa_install_dismissed_v1';
const PWA_DISMISS_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 дней

export function parseInitialTabFromSearch(search: string, fallback: ActiveTab = 'plan'): ActiveTab {
  try {
    const params = new URLSearchParams(search);
    const raw = (params.get('tab') || '').trim().toLowerCase();
    if ((VALID_TABS as readonly string[]).includes(raw)) {
      return raw as ActiveTab;
    }
  } catch {
    // Игнорируем некорректную строку запроса
  }
  return fallback;
}

export function isStandaloneDisplayMode(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return Boolean(mediaStandalone || nav.standalone === true);
}

export function isIosSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  if (!isIosDevice) return false;
  const isOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|YaBrowser/i.test(ua);
  const isSafari = /Safari/i.test(ua);
  return isSafari && !isOtherBrowser;
}

export function isInstallBannerDismissed(): boolean {
  try {
    const raw = window.localStorage.getItem(PWA_DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts)) return false;
    return Date.now() - ts < PWA_DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

export function markInstallBannerDismissed(): void {
  try {
    window.localStorage.setItem(PWA_DISMISS_STORAGE_KEY, String(Date.now()));
  } catch {
    // Игнорируем недоступность localStorage
  }
}

export function syncThemeColorMeta(theme: 'light' | 'dark'): void {
  if (typeof document === 'undefined') return;
  const color = theme === 'dark' ? '#141619' : '#FAF8F4';
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = color;
}

export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (import.meta.env.DEV) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registration) => {
        if (registration.waiting) {
          registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              installing.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
      })
      .catch(() => {
        // Регистрация SW не критична для работы приложения
      });
  });
}

export interface PwaInstallState {
  canInstall: boolean;
  isIos: boolean;
  isStandalone: boolean;
  bannerVisible: boolean;
  iosGuideOpen: boolean;
  openIosGuide: () => void;
  closeIosGuide: () => void;
  promptInstall: () => Promise<void>;
  dismissBanner: () => void;
}

export function usePwaInstall(): PwaInstallState {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => isStandaloneDisplayMode());
  const [isIos] = useState<boolean>(() => isIosSafari());
  const [dismissed, setDismissed] = useState<boolean>(() => isInstallBannerDismissed());
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setIosGuideOpen(false);
    };

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;

    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsStandalone(true);
        setDeferredPrompt(null);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery?.addEventListener('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener('change', handleDisplayModeChange);
    };
  }, []);

  const canInstall = !isStandalone && (Boolean(deferredPrompt) || isIos);
  const bannerVisible = canInstall && !dismissed;

  const dismissBanner = useCallback(() => {
    markInstallBannerDismissed();
    setDismissed(true);
  }, []);

  const promptInstall = useCallback(async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setDeferredPrompt(null);
        }
      } catch {
        // Пользователь отменил или браузер закрыл диалог
      }
      return;
    }

    if (isIos) {
      setIosGuideOpen(true);
    }
  }, [deferredPrompt, isIos]);

  return {
    canInstall,
    isIos,
    isStandalone,
    bannerVisible,
    iosGuideOpen,
    openIosGuide: () => setIosGuideOpen(true),
    closeIosGuide: () => setIosGuideOpen(false),
    promptInstall,
    dismissBanner,
  };
}
