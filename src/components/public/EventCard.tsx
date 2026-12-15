import Link from 'next/link';
import type { Locale } from '@/i18n/locale';
import { formatTimeRange } from '@/lib/dates';
import {
  getLocalizedCampusName,
  getLocalizedDescription,
  getLocalizedTitle,
  type EventWithCampus,
} from '@/lib/types';
import { LockIcon, MapPinIcon, RepeatIcon } from '@/components/Icons';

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

function getEditorialDateParts(dateStr: string): { monthDay: string; weekday: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1, 6, 30, 0));
  const month = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
  }).format(dt);
  const day = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
  }).format(dt);
  const weekday = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
  }).format(dt);

  return {
    monthDay: `${month} ${day}`,
    weekday,
  };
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
  const description = getLocalizedDescription(event, 'en');
  const timeRange = formatTimeRange(event.start_time, event.end_time, 'en');
  const dateParts = getEditorialDateParts(event.event_date);
  const isCancelled = event.status === 'cancelled';
  const isPrivate =
    event.visibility === 'core_team' || event.event_type === 'core_team_meeting';

  const typeLabel =
    event.event_type === 'celebration'
      ? labels.typeCelebration
      : event.event_type === 'core_team_meeting'
        ? labels.typeCoreTeamMeeting
        : labels.typeGathering;

  const campusLabel = event.campus ? getLocalizedCampusName(event.campus, 'en') : null;

  const semanticDotClass = isCancelled
    ? 'bg-rose-500'
    : isPrivate
      ? 'bg-indigo-500'
      : event.event_type === 'celebration'
        ? 'bg-emerald-600 dark:bg-emerald-400'
        : 'bg-[var(--accent)]';

  return (
    <Link
      href={`/events/${event.id}`}
      className={`cv-card editorial-in group flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--accent)] active:scale-[0.985] ${
        isCancelled ? 'opacity-80' : ''
      }`}
    >
      <div>
        {/* Top Band: Date/Time + Campus Badge */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-5 pt-5 pb-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-[0.06em] text-[var(--ink)] uppercase">
              {dateParts.monthDay}
            </p>
            <p className="mt-0.5 text-[13px] text-[var(--muted)]">
              {dateParts.weekday} · {timeRange}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            {!hideCampus && event.campus?.short_name && (
              <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-semibold tracking-[0.1em] text-[var(--ink)] uppercase">
                {event.campus.short_name}
              </span>
            )}

            {isPrivate && (
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-800 dark:border-indigo-900/70 dark:bg-indigo-950/60 dark:text-indigo-200">
                <LockIcon className="h-3 w-3" />
                <span>{labels.privateBadge}</span>
              </span>
            )}

            {isCancelled && (
              <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/60 dark:text-rose-200">
                {labels.cancelledBadge}
              </span>
            )}
          </div>
        </div>

        {/* Crisp Framed Event Poster Preview */}
        {event.poster_url && (
          <div className="aspect-[16/10] w-full overflow-hidden border-b border-[var(--border)] bg-[var(--surface-muted)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={event.poster_url}
              alt={`${labels.posterAlt}: ${title}`}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
            />
          </div>
        )}

        {/* Main Body */}
        <div className="space-y-3 p-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 rounded-full ${semanticDotClass}`}
                aria-hidden="true"
              />
              <span>{typeLabel}</span>
            </span>

            {event.recurrence_rule !== 'none' && !isCancelled && (
              <span className="inline-flex items-center gap-1 tracking-[0.1em]">
                <RepeatIcon className="h-3 w-3" />
                <span>
                  {event.recurrence_rule === 'weekly'
                    ? labels.recurrenceWeekly
                    : labels.recurrenceMonthly}
                </span>
              </span>
            )}
          </div>

          <h3
            className={`text-xl leading-snug font-semibold tracking-[-0.02em] text-[var(--ink)] transition-opacity group-hover:opacity-85 sm:text-[1.35rem] ${
              isCancelled ? 'line-through decoration-rose-500/80 decoration-2' : ''
            }`}
          >
            {title}
          </h3>

          {description && (
            <p className="line-clamp-2 text-[15px] leading-relaxed text-[var(--muted)]">
              {description}
            </p>
          )}
        </div>
      </div>

      {/* Bottom Footer: Venue / Contact + Circular Arrow Button */}
      <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] px-5 py-3.5">
        <div className="min-w-0 space-y-0.5">
          <p className="flex items-center gap-1.5 text-sm font-medium text-[var(--ink)]">
            <MapPinIcon className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
            <span className="truncate">{event.venue}</span>
          </p>
          {(!hideCampus && campusLabel) || event.contact_name ? (
            <p className="truncate pl-5 text-xs text-[var(--muted)]">
              {[!hideCampus ? campusLabel : null, event.contact_name]
                .filter(Boolean)
                .join(' · ')}
            </p>
          ) : null}
        </div>

        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)]/60 text-sm font-medium text-[var(--ink)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:border-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-ink)]"
          aria-hidden="true"
        >
          <span className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
            ↗
          </span>
        </span>
      </div>
    </Link>
  );
}
