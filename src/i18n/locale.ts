export const LOCALES = ['en'] as const;
export type Locale = 'en' | 'ml';

export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_COOKIE_NAME = 'ekm_locale';

export function isValidLocale(value: string | undefined | null): value is Locale {
  return value === 'en';
}

export function normalizeLocale(_value: string | undefined | null): Locale {
  return DEFAULT_LOCALE;
}
