'use client';
// Client-only localStorage helper for "Pin My Campus" (zero login required).

export const PINNED_CAMPUS_KEY = 'jy_ekm_pinned_campus';
export const PINNED_CAMPUS_EVENT = 'jy-pinned-campus-change';

export function getPinnedCampusCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PINNED_CAMPUS_KEY);
    const trimmed = raw?.trim();
    return trimmed ? trimmed : null;
  } catch {
    return null;
  }
}

export function setPinnedCampusCode(code: string | null): void {
  if (typeof window === 'undefined') return;
  const normalized = code?.trim() || null;
  try {
    if (normalized) {
      window.localStorage.setItem(PINNED_CAMPUS_KEY, normalized);
    } else {
      window.localStorage.removeItem(PINNED_CAMPUS_KEY);
    }
  } catch {
    // Ignore private-mode storage quota errors
  }
  window.dispatchEvent(
    new CustomEvent<string | null>(PINNED_CAMPUS_EVENT, { detail: normalized }),
  );
}

export function subscribePinnedCampus(
  listener: (code: string | null) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleCustom = (event: Event) => {
    const custom = event as CustomEvent<string | null>;
    listener(custom.detail ?? getPinnedCampusCode());
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key === PINNED_CAMPUS_KEY) {
      listener(getPinnedCampusCode());
    }
  };

  window.addEventListener(PINNED_CAMPUS_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(PINNED_CAMPUS_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}
