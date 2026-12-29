'use client';
// "Put it on your home screen": the browser's install dialog where it offers one, steps for iPhone Safari, nothing once installed.

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  INSTALL_PROMPT_EVENT,
  getDeferredInstallPrompt,
  promptInstall,
} from '@/components/PwaRegister';

const DISMISS_KEY = 'jy-install-dismissed';

type Mode = 'hidden' | 'prompt' | 'ios';

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari(): boolean {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
}

export function InstallApp() {
  const t = useTranslations('install');
  const [mode, setMode] = useState<Mode>('hidden');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const decide = () => {
      if (isStandalone() || localStorage.getItem(DISMISS_KEY) === '1') return setMode('hidden');
      if (getDeferredInstallPrompt()) return setMode('prompt');
      setMode(isIosSafari() ? 'ios' : 'hidden');
    };
    decide();
    window.addEventListener(INSTALL_PROMPT_EVENT, decide);
    return () => window.removeEventListener(INSTALL_PROMPT_EVENT, decide);
  }, []);

  if (mode === 'hidden') return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1');
    setMode('hidden');
  };

  return (
    <section
      aria-labelledby="install-title"
      className="mt-16 grid gap-x-8 gap-y-4 border-y border-[var(--ink)] py-6 sm:grid-cols-[1fr_auto] sm:items-center"
    >
      <div className="min-w-0">
        <h2 id="install-title" className="display text-[clamp(30px,3.6vw,44px)]">
          {t('title')}
          <span className="text-[var(--red)]">.</span>
        </h2>
        <p className="mt-2 max-w-[52ch] text-[15px] leading-relaxed text-[var(--muted)]">
          {mode === 'ios' ? t('iosBody') : t('body')}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {mode === 'prompt' && (
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await promptInstall();
              setBusy(false);
            }}
          >
            {t('button')}
          </button>
        )}
        <button type="button" className="link" onClick={dismiss}>
          {t('notNow')}
        </button>
      </div>
    </section>
  );
}
