import type { EventVisitAssignment, EventWithCampus } from './types';

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\n|\r/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Folds long ICS lines to <= 75 octets per RFC 5545 Section 3.1.
 */
function foldIcsLine(line: string): string {
  if (line.length <= 74) return line;
  const chunks: string[] = [];
  let cursor = 0;
  chunks.push(line.slice(0, 74));
  cursor = 74;
  while (cursor < line.length) {
    chunks.push(' ' + line.slice(cursor, cursor + 73));
    cursor += 73;
  }
  return chunks.join('\r\n');
}

/**
 * Converts YYYY-MM-DD + HH:MM (IST, UTC+05:30) to UTC timestamp YYYYMMDDTHHMMSSZ.
 */
function toUtcIcsTimestamp(dateStr: string, timeStr: string, addMinutes = 0): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [h, min] = timeStr.split(':').map(Number);
  // IST is UTC+5:30 => subtract 330 minutes to obtain UTC
  const utcDate = new Date(Date.UTC(y, m - 1, d, h, min - 330 + addMinutes, 0));
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${utcDate.getUTCFullYear()}` +
    `${pad(utcDate.getUTCMonth() + 1)}` +
    `${pad(utcDate.getUTCDate())}T` +
    `${pad(utcDate.getUTCHours())}` +
    `${pad(utcDate.getUTCMinutes())}` +
    `${pad(utcDate.getUTCSeconds())}Z`
  );
}

function formatNowUtcIcs(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${now.getUTCFullYear()}` +
    `${pad(now.getUTCMonth() + 1)}` +
    `${pad(now.getUTCDate())}T` +
    `${pad(now.getUTCHours())}` +
    `${pad(now.getUTCMinutes())}` +
    `${pad(now.getUTCSeconds())}Z`
  );
}

/**
 * Generates an RFC 5545 compliant .ics calendar file string for an event.
 */
export function generateEventIcs(event: EventWithCampus, siteUrl?: string): string {
  const title = event.title_en?.trim() || event.title_ml?.trim() || 'Campus Ministry Event';
  const summary = event.campus?.short_name
    ? `${title} — ${event.campus.short_name}`
    : title;

  const descriptionParts: string[] = [];
  if (event.description_en) descriptionParts.push(event.description_en.trim());
  if (event.description_ml && event.description_ml !== event.description_en) {
    descriptionParts.push(event.description_ml.trim());
  }
  if (event.campus) {
    descriptionParts.push(`Campus: ${event.campus.name_en} (${event.campus.area})`);
  }
  if (event.contact_name || event.contact_phone) {
    descriptionParts.push(
      `Contact: ${[event.contact_name, event.contact_phone].filter(Boolean).join(' ')}`,
    );
  }
  if (event.maps_url) {
    descriptionParts.push(`Maps: ${event.maps_url}`);
  }
  if (siteUrl) {
    descriptionParts.push(`Details: ${siteUrl.replace(/\/$/, '')}/events/${event.id}`);
  }

  const location = event.campus
    ? `${event.venue}, ${event.campus.name_en}, ${event.campus.area}`
    : event.venue;

  const dtStart = toUtcIcsTimestamp(event.event_date, event.start_time);
  const dtEnd = event.end_time
    ? toUtcIcsTimestamp(event.event_date, event.end_time)
    : toUtcIcsTimestamp(event.event_date, event.start_time, 90);

  const statusLine = event.status === 'cancelled' ? 'STATUS:CANCELLED' : 'STATUS:CONFIRMED';
  const uidDomain = 'ekm-jy-hub.local';

  const rawLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Jesus Youth Ernakulam//Campus Ministry Hub//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${event.id}@${uidDomain}`,
    `DTSTAMP:${formatNowUtcIcs()}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n\n'))}`,
    `LOCATION:${escapeIcsText(location)}`,
    statusLine,
    ...(siteUrl ? [`URL:${siteUrl.replace(/\/$/, '')}/events/${event.id}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return rawLines.map(foldIcsLine).join('\r\n') + '\r\n';
}

/**
 * Generates a private RFC 5545 .ics calendar reminder for a Campus Gathering Visit Assignment
 * with two VALARM alerts (24 hours before and 2 hours before).
 */
export function generateVisitReminderIcs(
  event: EventWithCampus,
  assignment: EventVisitAssignment,
  siteUrl?: string,
): string {
  const title = event.title_en?.trim() || event.title_ml?.trim() || 'Campus Gathering';
  const campusLabel = event.campus?.short_name || event.campus?.name_en || 'Ernakulam Campus';
  const summary = `Campus Visit: ${title} (${campusLabel})`;

  const descriptionParts: string[] = [
    `Assigned Visitor: ${assignment.assignee_name}`,
    event.campus
      ? `Campus: ${event.campus.name_en} (${event.campus.area})`
      : `Campus: ${campusLabel}`,
    `Venue: ${event.venue}`,
  ];
  if (assignment.notes?.trim()) {
    descriptionParts.push(`Visit Notes: ${assignment.notes.trim()}`);
  }
  if (event.contact_name || event.contact_phone) {
    descriptionParts.push(
      `Campus Contact: ${[event.contact_name, event.contact_phone].filter(Boolean).join(' ')}`,
    );
  }
  const mapsUrl = event.maps_url || event.campus?.maps_url;
  if (mapsUrl) {
    descriptionParts.push(`Google Maps: ${mapsUrl}`);
  }
  if (siteUrl) {
    descriptionParts.push(`Confirm visit: ${siteUrl.replace(/\/$/, '')}/me`);
  }

  const location = event.campus
    ? `${event.venue}, ${event.campus.name_en}, ${event.campus.area}`
    : event.venue;

  const dtStart = toUtcIcsTimestamp(event.event_date, event.start_time);
  const dtEnd = event.end_time
    ? toUtcIcsTimestamp(event.event_date, event.end_time)
    : toUtcIcsTimestamp(event.event_date, event.start_time, 90);

  const statusLine = event.status === 'cancelled' ? 'STATUS:CANCELLED' : 'STATUS:CONFIRMED';
  const uidDomain = 'ekm-jy-hub.local';
  const alarm24h = `Tomorrow: Campus Visit at ${campusLabel}`;
  const alarm2h = `In 2 hours: Campus Visit at ${campusLabel}`;

  const rawLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Jesus Youth Ernakulam//Campus Ministry Hub//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-TIMEZONE:Asia/Kolkata',
    'BEGIN:VEVENT',
    `UID:visit-${assignment.id}@${uidDomain}`,
    `DTSTAMP:${formatNowUtcIcs()}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n\n'))}`,
    `LOCATION:${escapeIcsText(location)}`,
    statusLine,
    'CLASS:PRIVATE',
    ...(siteUrl ? [`URL:${siteUrl.replace(/\/$/, '')}/me`] : []),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-P1D',
    `DESCRIPTION:${escapeIcsText(alarm24h)}`,
    'END:VALARM',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT2H',
    `DESCRIPTION:${escapeIcsText(alarm2h)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return rawLines.map(foldIcsLine).join('\r\n') + '\r\n';
}
