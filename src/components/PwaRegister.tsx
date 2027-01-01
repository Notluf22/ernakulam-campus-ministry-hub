'use client';
// Registers the service worker and keeps the browser's install prompt so an "Install app" button can show it later.

import { useEffect } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

/**
 * Notifies the Service Worker to clear any authenticated/private caches on sign-out.
 */
export function clearPrivateSwCache(): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const controller = navigator.serviceWorker.controller;
  if (controller) {
    controller.postMessage({ type: 'CLEAR_PRIVATE_CACHE' });
  }
}

/** Fired on window when the browser offers (or withdraws) its install prompt. */
export const INSTALL_PROMPT_EVENT = 'jy:install-prompt';

interface WindowWithInstallPrompt extends Window {
  __jyDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;

/** The install prompt the browser offered, if it is still usable. */
export function getDeferredInstallPrompt(): BeforeInstallPromptEvent | null {
  return deferredPrompt;
}

/** Shows the browser's install dialog once; the prompt can't be reused after. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const prompt = deferredPrompt;
  if (!prompt) return 'unavailable';
  deferredPrompt = null;
  if (typeof window !== 'undefined') {
    (window as WindowWithInstallPrompt).__jyDeferredInstallPrompt = null;
  }
  window.dispatchEvent(new Event(INSTALL_PROMPT_EVENT));
  await prompt.prompt();
  const { outcome } = await prompt.userChoice;
  return outcome;
}

export function PwaRegister() {
  useEffect(() => {
    const win = window as WindowWithInstallPrompt;
    if (win.__jyDeferredInstallPrompt) {
      deferredPrompt = win.__jyDeferredInstallPrompt;
      win.__jyDeferredInstallPrompt = null;
      window.dispatchEvent(new Event(INSTALL_PROMPT_EVENT));
    }

    const onPrompt = (e: Event) => {
      e.preventDefault(); // keep it for our own button instead of the browser mini-bar
      deferredPrompt = e as BeforeInstallPromptEvent;
      win.__jyDeferredInstallPrompt = null;
      window.dispatchEvent(new Event(INSTALL_PROMPT_EVENT));
    };
    const onInstalled = () => {
      deferredPrompt = null;
      win.__jyDeferredInstallPrompt = null;
      window.dispatchEvent(new Event(INSTALL_PROMPT_EVENT));
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const register = () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {
          // Silently ignore SW registration errors in dev or unsupported contexts
        });
    };

    if (document.readyState === 'complete') {
      register();
    } else {
      window.addEventListener('load', register, { once: true });
      return () => window.removeEventListener('load', register);
    }
  }, []);

  return null;
}
