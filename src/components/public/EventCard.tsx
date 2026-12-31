// One event as a row in a list of "stops": big date, title, time and place, optional poster, arrow.
import Link from 'next/link';
import type { Locale } from '@/i18n/locale';
import { formatTimeRange } from '@/lib/dates';
import {
  getLocalizedCampusName,
  getLocalizedTitle,
  type EventWithCampus,
} from '@/lib/types';
import { LockIcon, RepeatIcon } from '@/components/Icons';

export interface EventCardLabels {
  typeGathering: string;
  typeCelebration: string;
  typeCoreTeamMeeting: string;
  cancelledBadge: string;
  privateBadge: string;
  recurrenceWeekly: string;
  recurrenceMonthly: string;
  posterAlt: string;
  viewDetails: string;
}

export function getDateParts(dateStr: string): { day: string; weekday: string; month: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1, 6, 30, 0));
  const fmt = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...o }).format(dt);
  return { day: fmt({ day: '2-digit' }), weekday: fmt({ weekday: 'short' }), month: fmt({ month: 'short' }) };
}

export function EventCard({
  event,
  labels,
  hideCampus = false,
}: {
  event: EventWithCampus;
  locale?: Locale;
  labels: EventCardLabels;
  hideCampus?: boolean;
}) {
  const title = getLocalizedTitle(event, 'en');
  const timeRange = formatTimeRange(event.start_time, event.end_time, 'en');
  const date = getDateParts(event.event_date);
  const isCancelled = event.status === 'cancelled';
  const isPrivate = event.visibility === 'core_team' || event.event_type === 'core_team_meeting';

  const isCelebration = event.event_type === 'celebration';
  const typeLabel = isCelebration
    ? labels.typeCelebration
    : isPrivate
      ? labels.typeCoreTeamMeeting
      : labels.typeGathering;

  const typeBadgeClass = isPrivate
    ? 'border-[var(--red)]/30 bg-[var(--red-soft)] text-[var(--red)]'
    : isCelebration
      ? 'border-[var(--gold)]/30 bg-[var(--gold-soft)] text-[var(--gold)]'
      : 'border-[var(--teal)]/30 bg-[var(--teal-soft)] text-[var(--teal)]';

  const topAccentClass = isPrivate
    ? 'border-t-2 border-t-[var(--red)] before:bg-[var(--red)]'
    : isCelebration
      ? 'border-t-2 border-t-[var(--gold)] before:bg-[var(--gold)]'
      : 'border-t-2 border-t-[var(--teal)] before:bg-[var(--teal)]';

  const campusLabel = event.campus ? getLocalizedCampusName(event.campus, 'en') : null;
  const meta = [
    timeRange,
    event.venue,
    !hideCampus ? (event.campus?.short_name ?? campusLabel) : null,
    event.contact_name,
  ].filter(Boolean);

  return (
    <Link
      href={`/events/${event.id}`}
      className={`cv-card group relative grid grid-cols-[64px_1fr_auto] items-center gap-x-4 gap-y-2 border-b border-[var(--border)] px-1 py-5 transition-colors duration-200 before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:origin-top before:scale-y-0 before:transition-transform before:duration-200 before:ease-[var(--ease-editorial)] hover:bg-[var(--surface-muted)] hover:before:scale-y-100 sm:grid-cols-[92px_1fr_auto_auto] sm:gap-x-6 sm:px-3 ${topAccentClass} ${
        isCancelled ? 'opacity-75' : ''
      }`}
    >
      <div className="flex items-baseline gap-1.5 sm:flex-col sm:gap-0">
        <span className="display text-[44px] sm:text-[58px]">{date.day}</span>
        <span className="text-xs leading-tight font-semibold text-[var(--muted)] sm:text-[13px]">
          {date.weekday}
          <br className="hidden sm:inline" /> {date.month}
        </span>
      </div>

      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12px] font-bold text-[var(--muted)]">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 ${typeBadgeClass}`}
          >
            {isPrivate && <LockIcon className="h-3 w-3" />}
            {typeLabel}
          </span>
          {event.recurrence_rule !== 'none' && !isCancelled && (
            <span className="inline-flex items-center gap-1 font-semibold">
              <RepeatIcon className="h-3 w-3" />
              {event.recurrence_rule === 'weekly' ? labels.recurrenceWeekly : labels.recurrenceMonthly}
            </span>
          )}
          {isPrivate && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--red)]/30 bg-[var(--red-soft)] px-2.5 py-0.5 text-[var(--red)]">
              <LockIcon className="h-3 w-3" />
              {labels.privateBadge}
            </span>
          )}
          {isCancelled && (
            <span className="inline-flex items-center rounded-full border border-[var(--red)]/30 bg-[var(--red-soft)] px-2.5 py-0.5 text-[var(--red)]">
              {labels.cancelledBadge}
            </span>
          )}
        </p>
        <h3
          className={`display mt-1.5 text-[26px] leading-[0.95] transition-transform duration-200 ease-[var(--ease-editorial)] group-hover:translate-x-1.5 sm:text-[34px] ${
            isCancelled ? 'line-through decoration-[var(--red)] decoration-2' : ''
          }`}
        >
          {title}
        </h3>
        <p className="mt-2 text-[15px] text-[var(--muted)]">
          {meta.map((part, i) => (
            <span key={i}>
              {i > 0 && (
                <span aria-hidden="true" className="px-1.5 text-[var(--red)]">
                  /
                </span>
              )}
              <span className={i === 0 ? 'font-semibold text-[var(--ink)]' : ''}>{part}</span>
            </span>
          ))}
        </p>
      </div>

      {event.poster_url ? (
        <div className="relative col-start-3 row-start-1 hidden h-[84px] w-[68px] rotate-2 overflow-hidden bg-[var(--print)] p-1.5 shadow-[0_6px_14px_rgba(0,0,0,0.18)] transition-[rotate,translate] duration-200 ease-[var(--ease-editorial)] group-hover:-translate-y-1 group-hover:rotate-0 sm:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={event.poster_url}
            alt={`${labels.posterAlt}: ${title}`}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
        </div>
      ) : (
        <span className="hidden sm:block" />
      )}

      <span
        aria-hidden="true"
        className="col-start-3 row-start-1 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--ink)] text-[var(--bg)] transition-[translate,background-color] duration-200 ease-[var(--ease-editorial)] group-hover:translate-x-1 group-hover:bg-[var(--red)] sm:col-start-4"
      >
        →
      </span>
    </Link>
  );
}
