import { Download, Share, PlusSquare, X, Smartphone } from 'lucide-react';
import type { PwaInstallState } from '../lib/pwa';

interface InstallAppPromptProps {
  pwa: PwaInstallState;
}

export function InstallAppPrompt({ pwa }: InstallAppPromptProps) {
  return (
    <>
      {/* Компактный ненавязчивый баннер установки */}
      {pwa.bannerVisible && (
        <div
          role="region"
          aria-label="Установка приложения на устройство"
          className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 sm:px-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--accent-border)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-serif-editorial text-sm font-bold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
              aria-hidden="true"
            >
              Я
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold sm:text-sm">
                Установите «ЕГЭ Русский» на экран
              </div>
              <p className="text-[11px] leading-snug sm:text-xs" style={{ color: 'var(--text-secondary)' }}>
                Быстрый запуск без адресной строки и доступ к открытым заданиям при слабом интернете.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void pwa.promptInstall()}
              className="flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Установить</span>
            </button>
            <button
              type="button"
              onClick={pwa.dismissBanner}
              aria-label="Скрыть предложение установки на 14 дней"
              title="Позже"
              className="flex h-9 w-9 items-center justify-center rounded-lg border transition-opacity hover:opacity-80"
              style={{
                borderColor: 'var(--border-color)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-muted)',
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Инструкция для iOS Safari (2 шага) */}
      {pwa.iosGuideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={pwa.closeIosGuide}
        >
          <div
            className="w-full max-w-md rounded-2xl border p-5 shadow-xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-color)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <Smartphone className="h-5 w-5" />
                </span>
                <div>
                  <h2 id="ios-install-title" className="font-serif-editorial text-base font-bold">
                    Установка на iPhone и iPad
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Добавьте тренажёр на экран «Домой» в Safari
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={pwa.closeIosGuide}
                aria-label="Закрыть инструкцию"
                className="rounded-lg p-1.5"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="mt-4 space-y-3 text-sm">
              <li
                className="flex items-start gap-3 rounded-xl border p-3"
                style={{
                  borderColor: 'var(--border-color)',
                  backgroundColor: 'var(--bg-page)',
                }}
              >
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  1
                </span>
                <div className="min-w-0 flex-1 text-xs leading-relaxed sm:text-sm">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <span>Нажмите «Поделиться» внизу экрана</span>
                    <Share className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Кнопка с квадратом и стрелкой вверх на нижней панели браузера Safari.
                  </p>
                </div>
              </li>

              <li
                className="flex items-start gap-3 rounded-xl border p-3"
                style={{
                  borderColor: 'var(--border-color)',
                  backgroundColor: 'var(--bg-page)',
                }}
              >
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  2
                </span>
                <div className="min-w-0 flex-1 text-xs leading-relaxed sm:text-sm">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <span>Выберите «На экран „Домой“»</span>
                    <PlusSquare className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Прокрутите меню вниз, нажмите «На экран „Домой“», затем — «Добавить».
                  </p>
                </div>
              </li>
            </ol>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={pwa.closeIosGuide}
                className="min-h-11 rounded-lg px-5 py-2 text-sm font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Понятно
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
