import type { Locale } from '@/i18n/locale';
import { formatEventDate, formatTimeRange } from './dates';
import {
  getLocalizedCampusName,
  getLocalizedTitle,
  type EventVisitAssignment,
  type EventWithCampus,
} from './types';

export const DEFAULT_DIVINE_BLISS_PACKAGE = 'com.dmf.radiomercy.missionis';
export const DEFAULT_DIVINE_BLISS_PLAY_URL =
  'https://play.google.com/store/apps/details?id=com.dmf.radiomercy.missionis&pcampaignid=web_share';
export const DEFAULT_DIVINE_BLISS_APPSTORE_URL =
  'https://apps.apple.com/in/app/catholic-mass-times/id789923520';

export const DEFAULT_CONVERGE_PACKAGE = 'org.jesusyouth.jyevents';
export const DEFAULT_CONVERGE_PLAY_URL =
  'https://play.google.com/store/apps/details?id=org.jesusyouth.jyevents';
export const DEFAULT_CONVERGE_APPSTORE_URL =
  'https://apps.apple.com/in/app/converge/id6738051981';
export const DEFAULT_CONVERGE_WEB_URL = 'https://jyconverge.com';

export interface DivineBlissLinks {
  androidPackage: string;
  playStoreUrl: string;
  appStoreUrl: string;
  androidIntentUrl: string;
}

export interface ConvergeLinks {
  androidPackage: string;
  playStoreUrl: string;
  appStoreUrl: string;
  webUrl: string;
  androidIntentUrl: string;
}

export function getDivineBlissLinks(): DivineBlissLinks {
  const androidPackage =
    process.env.NEXT_PUBLIC_DIVINE_BLISS_ANDROID_PACKAGE?.trim() ||
    DEFAULT_DIVINE_BLISS_PACKAGE;
  const playStoreUrl =
    process.env.NEXT_PUBLIC_DIVINE_BLISS_PLAY_URL?.trim() ||
    DEFAULT_DIVINE_BLISS_PLAY_URL;
  const appStoreUrl =
    process.env.NEXT_PUBLIC_DIVINE_BLISS_APPSTORE_URL?.trim() ||
    DEFAULT_DIVINE_BLISS_APPSTORE_URL;

  const fallbackEncoded = encodeURIComponent(playStoreUrl);
  const androidIntentUrl = `intent://open#Intent;package=${androidPackage};S.browser_fallback_url=${fallbackEncoded};end`;

  return {
    androidPackage,
    playStoreUrl,
    appStoreUrl,
    androidIntentUrl,
  };
}

/**
 * Picks the best Mass-times app URL for the current browser userAgent:
 * Divine Blizz on Android, Catholic Mass Times on iOS.
 */
export function resolveDivineBlissUrl(userAgent = ''): string {
  const links = getDivineBlissLinks();
  const ua = userAgent.toLowerCase();
  if (ua.includes('android')) {
    return links.androidIntentUrl;
  }
  if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod')) {
    return links.appStoreUrl;
  }
  return links.playStoreUrl;
}

export function getConvergeLinks(): ConvergeLinks {
  const androidPackage = DEFAULT_CONVERGE_PACKAGE;
  const playStoreUrl = DEFAULT_CONVERGE_PLAY_URL;
  const appStoreUrl = DEFAULT_CONVERGE_APPSTORE_URL;
  const webUrl = DEFAULT_CONVERGE_WEB_URL;

  const fallbackEncoded = encodeURIComponent(playStoreUrl);
  const androidIntentUrl = `intent://open#Intent;package=${androidPackage};S.browser_fallback_url=${fallbackEncoded};end`;

  return {
    androidPackage,
    playStoreUrl,
    appStoreUrl,
    webUrl,
    androidIntentUrl,
  };
}

/**
 * Picks the best Jesus Youth Converge launch URL for the current browser userAgent.
 */
export function resolveConvergeUrl(userAgent = ''): string {
  const links = getConvergeLinks();
  const ua = userAgent.toLowerCase();
  if (ua.includes('android')) {
    return links.androidIntentUrl;
  }
  if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod')) {
    return links.appStoreUrl;
  }
  return links.webUrl;
}

/**
 * Builds a pre-filled WhatsApp share link for an event.
 */
export function buildWhatsAppShareUrl(
  event: EventWithCampus,
  locale: Locale = 'en',
  siteUrl?: string,
): string {
  const title = getLocalizedTitle(event, locale);
  const dateLabel = formatEventDate(event.event_date, locale, { weekday: 'long' });
  const timeLabel = formatTimeRange(event.start_time, event.end_time, locale);
  const campusLabel = event.campus ? getLocalizedCampusName(event.campus, locale) : '';

  const baseUrl =
    siteUrl ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const eventUrl = baseUrl ? `${baseUrl.replace(/\/$/, '')}/events/${event.id}` : '';

  const lines = [
    event.status === 'cancelled' ? `[CANCELLED] ${title}` : `*${title}*`,
    campusLabel ? `📍 ${campusLabel}` : '',
    `🗓 ${dateLabel} • ${timeLabel}`,
    `🏛 ${event.venue}`,
    event.maps_url ? `🗺 ${event.maps_url}` : '',
    eventUrl ? `🔗 ${eventUrl}` : '',
  ].filter(Boolean);

  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * Sanitizes a phone number for wa.me links; 10-digit Indian mobiles get prefixed with 91.
 */
function sanitizeWhatsAppPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  let digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = `91${digits.slice(1)}`;
  } else if (digits.length === 10) {
    digits = `91${digits}`;
  }
  return digits;
}

/**
 * Builds a pre-filled WhatsApp reminder URL for a Campus Gathering Visit Assignment.
 */
export function buildWhatsAppVisitReminderUrl(
  event: EventWithCampus,
  assignment: EventVisitAssignment,
  locale: Locale = 'en',
  siteUrl = '',
): string {
  const title = getLocalizedTitle(event, locale);
  const dateLabel = formatEventDate(event.event_date, locale, { weekday: 'long' });
  const timeLabel = formatTimeRange(event.start_time, event.end_time, locale);
  const campusLabel = event.campus
    ? getLocalizedCampusName(event.campus, locale)
    : '';
  const mapsUrl = event.maps_url || event.campus?.maps_url || '';
  const baseUrl =
    siteUrl.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const confirmUrl = baseUrl ? `${baseUrl.replace(/\/$/, '')}/me` : '';

  const lines =
    locale === 'ml'
      ? [
          `പ്രിയ ${assignment.assignee_name},`,
          `എറണാകുളം ക്യാമ്പസ് മിനിസ്ട്രി സന്ദർശന ഓർമ്മപ്പെടുത്തൽ:`,
          '',
          `*${title}*`,
          campusLabel ? `📍 ${campusLabel}` : '',
          `🗓 ${dateLabel} • ${timeLabel}`,
          `🏛 ${event.venue}`,
          mapsUrl ? `🗺 ${mapsUrl}` : '',
          assignment.notes?.trim() ? `📝 കുറിപ്പ്: ${assignment.notes.trim()}` : '',
          confirmUrl ? `✅ സ്ഥിരീകരിക്കാൻ: ${confirmUrl}` : '',
        ].filter((line, idx) => idx === 2 || Boolean(line))
      : [
          `Hi ${assignment.assignee_name},`,
          `Gentle reminder for your Jesus Youth Ernakulam campus visit:`,
          '',
          `*${title}*`,
          campusLabel ? `📍 ${campusLabel}` : '',
          `🗓 ${dateLabel} • ${timeLabel}`,
          `🏛 ${event.venue}`,
          mapsUrl ? `🗺 ${mapsUrl}` : '',
          assignment.notes?.trim() ? `📝 Notes: ${assignment.notes.trim()}` : '',
          confirmUrl ? `✅ Confirm / view details: ${confirmUrl}` : '',
        ].filter((line, idx) => idx === 2 || Boolean(line));

  const phoneDigits = sanitizeWhatsAppPhone(assignment.assignee_phone);
  const base = phoneDigits ? `https://wa.me/${phoneDigits}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(lines.join('\n'))}`;
}

function toGoogleCalendarUtcStamp(dateStr: string, timeStr: string, addMinutes = 0): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [h, min] = timeStr.split(':').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d, h, min - 330 + addMinutes, 0));
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${utc.getUTCFullYear()}` +
    `${pad(utc.getUTCMonth() + 1)}` +
    `${pad(utc.getUTCDate())}T` +
    `${pad(utc.getUTCHours())}` +
    `${pad(utc.getUTCMinutes())}` +
    `${pad(utc.getUTCSeconds())}Z`
  );
}

/**
 * Builds a direct Google Calendar template link for a Campus Gathering Visit Assignment.
 */
export function buildGoogleCalendarVisitUrl(
  event: EventWithCampus,
  assignment: EventVisitAssignment,
): string {
  const title = event.title_en?.trim() || event.title_ml?.trim() || 'Campus Gathering';
  const campusLabel = event.campus?.short_name || event.campus?.name_en || 'Ernakulam Campus';
  const text = `Campus Visit: ${title} (${campusLabel})`;

  const start = toGoogleCalendarUtcStamp(event.event_date, event.start_time);
  const end = event.end_time
    ? toGoogleCalendarUtcStamp(event.event_date, event.end_time)
    : toGoogleCalendarUtcStamp(event.event_date, event.start_time, 90);

  const location = event.campus
    ? `${event.venue}, ${event.campus.name_en}, ${event.campus.area}`
    : event.venue;

  const detailsParts: string[] = [
    `Assigned Visitor: ${assignment.assignee_name}`,
    event.campus ? `Campus: ${event.campus.name_en} (${event.campus.area})` : '',
    assignment.notes?.trim() ? `Notes: ${assignment.notes.trim()}` : '',
    event.contact_name || event.contact_phone
      ? `Campus Contact: ${[event.contact_name, event.contact_phone].filter(Boolean).join(' ')}`
      : '',
    event.maps_url || event.campus?.maps_url
      ? `Maps: ${event.maps_url || event.campus?.maps_url}`
      : '',
  ].filter(Boolean);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text,
    dates: `${start}/${end}`,
    details: detailsParts.join('\n'),
    location,
    ctz: 'Asia/Kolkata',
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Builds the Campus Welcome Card WhatsApp CTA URL from a per-campus or global link.
 * For direct `https://wa.me/...` chat links without an existing `text=` query param,
 * appends a friendly pre-filled greeting mentioning the student's campus.
 */
export function buildCampusWelcomeWhatsappUrl(
  baseUrl: string | null | undefined,
  campusName: string,
): string | null {
  const trimmed = baseUrl?.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('https://wa.me/')) {
    const hasTextParam = /[?&]text=/i.test(trimmed);
    if (!hasTextParam) {
      const greeting = `Hi! I'm from ${campusName} and I'd like to connect with Jesus Youth Ernakulam.`;
      const separator = trimmed.includes('?') ? '&' : '?';
      return `${trimmed}${separator}text=${encodeURIComponent(greeting)}`;
    }
  }

  return trimmed;
}
