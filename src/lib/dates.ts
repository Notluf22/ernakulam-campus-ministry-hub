import type { Locale } from '@/i18n/locale';

const TIMEZONE = 'Asia/Kolkata';

function toIntlLocale(locale: Locale): string {
  return locale === 'ml' ? 'ml-IN' : 'en-IN';
}

/**
 * Returns today's date string in Asia/Kolkata as YYYY-MM-DD.
 */
export function getTodayIST(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Adds days to a YYYY-MM-DD date string safely in UTC (no DST issues).
 */
export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Adds months to a YYYY-MM-DD date string safely, clamping day-of-month if needed.
 */
export function addMonthsToDateString(dateStr: string, months: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const targetMonthIndex = m - 1 + months;
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, maxDay);
  const dt = new Date(Date.UTC(targetYear, normalizedMonth, clampedDay));
  return dt.toISOString().slice(0, 10);
}

/**
 * Generates an array of YYYY-MM-DD dates for weekly/monthly recurrence.
 */
export function generateRecurrenceDates(
  startDate: string,
  rule: 'none' | 'weekly' | 'monthly',
  count: number,
): string[] {
  const safeCount = Math.max(1, Math.min(12, Math.floor(count || 1)));
  if (rule === 'none' || safeCount === 1) {
    return [startDate];
  }
  const dates: string[] = [];
  for (let i = 0; i < safeCount; i++) {
    if (rule === 'weekly') {
      dates.push(addDaysToDateString(startDate, i * 7));
    } else {
      dates.push(addMonthsToDateString(startDate, i));
    }
  }
  return dates;
}

/**
 * Parses a YYYY-MM-DD string into a midday UTC Date so formatting in Asia/Kolkata never shifts days.
 */
function parseDateMidday(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 6, 30, 0));
}

/**
 * Formats YYYY-MM-DD as e.g. "Wed, 18 Mar" (en-IN) or localized ml-IN.
 */
export function formatEventDate(
  dateStr: string,
  locale: Locale = 'en',
  options?: { includeYear?: boolean; weekday?: 'short' | 'long' },
): string {
  const dt = parseDateMidday(dateStr);
  return new Intl.DateTimeFormat(toIntlLocale(locale), {
    timeZone: TIMEZONE,
    weekday: options?.weekday ?? 'short',
    day: 'numeric',
    month: 'short',
    ...(options?.includeYear ? { year: 'numeric' } : {}),
  }).format(dt);
}

/**
 * Formats HH:MM (or HH:MM:SS) 24-hour string into e.g. "4:30 pm" / localized ml-IN.
 */
export function formatEventTime(timeStr: string | null | undefined, locale: Locale = 'en'): string {
  if (!timeStr) return '';
  const [hStr, mStr] = timeStr.split(':');
  const hours = Number(hStr ?? 0);
  const minutes = Number(mStr ?? 0);
  // Build a UTC timestamp whose IST wall clock equals hours:minutes (IST = UTC+5:30)
  const utcMinutes = hours * 60 + minutes - 330;
  const dt = new Date(Date.UTC(2026, 0, 15, 0, utcMinutes, 0));
  return new Intl.DateTimeFormat(toIntlLocale(locale), {
    timeZone: TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(dt);
}

export function formatTimeRange(
  startTime: string,
  endTime: string | null | undefined,
  locale: Locale = 'en',
): string {
  const start = formatEventTime(startTime, locale);
  if (!endTime) return start;
  return `${start} – ${formatEventTime(endTime, locale)}`;
}

/**
 * Formats an ISO timestamp for audit logs / approval timestamps in Asia/Kolkata.
 */
export function formatTimestamp(isoString: string, locale: Locale = 'en'): string {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return isoString;
  return new Intl.DateTimeFormat(toIntlLocale(locale), {
    timeZone: TIMEZONE,
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(dt);
}

/**
 * Checks if a YYYY-MM-DD event date falls within a filter range relative to IST today.
 */
export function matchesDateRange(
  eventDate: string,
  range: 'today' | 'week' | 'month' | 'upcoming' | 'past' | 'all' | undefined,
  todayIst: string = getTodayIST(),
): boolean {
  if (!range || range === 'all') return true;
  if (range === 'today') return eventDate === todayIst;
  if (range === 'week') {
    const endOfWeek = addDaysToDateString(todayIst, 7);
    return eventDate >= todayIst && eventDate <= endOfWeek;
  }
  if (range === 'month') {
    const endOfMonth = addDaysToDateString(todayIst, 31);
    return eventDate >= todayIst && eventDate <= endOfMonth;
  }
  if (range === 'upcoming') {
    return eventDate >= todayIst;
  }
  if (range === 'past') {
    return eventDate < todayIst;
  }
  return true;
}

const WEEKDAY_ML_MAP: Record<string, string> = {
  monday: 'തിങ്കൾ',
  tuesday: 'ചൊവ്വ',
  wednesday: 'ബുധൻ',
  thursday: 'വ്യാഴം',
  friday: 'വെള്ളി',
  saturday: 'ശനി',
  sunday: 'ഞായർ',
};

/**
 * Localizes English weekday names (e.g. "Wednesday") stored in campuses table.
 */
export function formatWeekdayName(day: string | null | undefined, locale: Locale): string {
  if (!day) return '';
  if (locale === 'ml') {
    return WEEKDAY_ML_MAP[day.trim().toLowerCase()] ?? day;
  }
  return day;
}
