import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getCurrentSession, getEventById } from '@/lib/data';
import { formatEventDate, formatTimeRange } from '@/lib/dates';
import {
  getLocalizedCampusName,
  getLocalizedDescription,
  getLocalizedTitle,
  isActiveTeamRole,
  type EventWithCampus,
} from '@/lib/types';
import { AlertIcon, LockIcon, RepeatIcon } from '@/components/Icons';
import { EventBilingualContent } from '@/components/public/EventBilingualContent';
import { ShareActions } from '@/components/public/ShareActions';

export const dynamic = 'force-dynamic';

interface EventPageProps {
  params: Promise<{ id: string }>;
}

const BRAND_TITLE = 'Jesus Youth Ernakulam Campus Ministry';

function getHeroDateStamp(dateStr: string): { month: string; day: string; year: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1, 6, 30, 0));
  return {
    month: new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      month: 'short',
    }).format(dt),
    day: new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
    }).format(dt),
    year: String(y || 2026),
  };
}

export async function generateMetadata({ params }: EventPageProps): Promise<Metadata> {
  const { id } = await params;
  const event = await getEventById(id);

  // Never leak private Core Team meetings or unapproved drafts to WhatsApp/OG scrapers
  if (!event) {
    return {
      title: BRAND_TITLE,
      description: 'Gatherings, celebrations, and fellowship across Ernakulam campuses.',
      robots: { index: false, follow: false },
    };
  }

  if (
    event.visibility === 'core_team' ||
    (event.status !== 'approved' && event.status !== 'cancelled')
  ) {
    return {
      title: `Private Team Event — ${BRAND_TITLE}`,
      description: 'Visible only to verified Jesus Youth Ernakulam team members.',
      robots: { index: false, follow: false },
      openGraph: {
        title: `Private Team Event — ${BRAND_TITLE}`,
        description: 'Visible only to verified Jesus Youth Ernakulam team members.',
        type: 'website',
        siteName: BRAND_TITLE,
      },
      twitter: {
        card: 'summary_large_image',
        title: `Private Team Event — ${BRAND_TITLE}`,
        description: 'Visible only to verified Jesus Youth Ernakulam team members.',
      },
    };
  }

  const rawTitle = getLocalizedTitle(event, 'en');
  const ogTitle = event.status === 'cancelled' ? `[CANCELLED] ${rawTitle}` : rawTitle;
  const dateLabel = formatEventDate(event.event_date, 'en', { weekday: 'long' });
  const timeLabel = formatTimeRange(event.start_time, event.end_time, 'en');
  const campusLabel = event.campus ? getLocalizedCampusName(event.campus, 'en') : '';
  const descSnippet = getLocalizedDescription(event, 'en');

  const summaryParts = [
    `${dateLabel} • ${timeLabel}`,
    campusLabel ? `${campusLabel} (${event.venue})` : event.venue,
    descSnippet ? descSnippet.slice(0, 140) : '',
  ].filter(Boolean);
  const ogDescription = summaryParts.join(' — ');

  return {
    title: ogTitle,
    description: ogDescription,
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      type: 'website',
      siteName: BRAND_TITLE,
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle,
      description: ogDescription,
    },
  };
}

export default async function EventDetailPage({ params }: EventPageProps) {
  const { id } = await params;
  const [event, session, tEvents, tNav] = await Promise.all([
    getEventById(id),
    getCurrentSession(),
    getTranslations('events'),
    getTranslations('nav'),
  ]);

  if (!event) {
    notFound();
  }

  const isTeam = Boolean(
    session && isActiveTeamRole(session.profile.role, session.profile.is_active),
  );
  const isAdmin = Boolean(
    session && session.profile.role === 'admin' && session.profile.is_active,
  );
  const isCoordinatorOrCreator = Boolean(
    session &&
      session.profile.is_active &&
      (event.created_by === session.id ||
        (session.profile.role === 'coordinator' &&
          session.managedCampusIds.includes(event.campus_id))),
  );

  // Explicit defense-in-depth access checks (never leak private or unapproved events)
  if (event.visibility === 'core_team' && !isTeam) {
    notFound();
  }
  if (
    (event.status === 'pending' || event.status === 'rejected') &&
    !isAdmin &&
    !isCoordinatorOrCreator
  ) {
    notFound();
  }

  const isPrivate =
    event.visibility === 'core_team' || event.event_type === 'core_team_meeting';
  const isCancelled = event.status === 'cancelled';

  const dateLabel = formatEventDate(event.event_date, 'en', {
    weekday: 'long',
    includeYear: true,
  });
  const timeLabel = formatTimeRange(event.start_time, event.end_time, 'en');
  const campusName = event.campus ? getLocalizedCampusName(event.campus, 'en') : null;
  const dateStamp = getHeroDateStamp(event.event_date);

  const typeLabel =
    event.event_type === 'celebration'
      ? tEvents('typeCelebration')
      : event.event_type === 'core_team_meeting'
        ? tEvents('typeCoreTeamMeeting')
        : tEvents('typeGathering');

  const semanticDotClass = isCancelled
    ? 'bg-rose-500'
    : isPrivate
      ? 'bg-indigo-500'
      : event.event_type === 'celebration'
        ? 'bg-emerald-600 dark:bg-emerald-400'
        : 'bg-[var(--accent)]';

  // Sanitize all private campus internal fields before passing to client component for non-team visitors
  const safeEventForClient: EventWithCampus = isTeam
    ? event
    : {
        ...event,
        campus: event.campus
          ? {
              ...event.campus,
              core_meeting_day: null,
              core_meeting_time: null,
              contact_phone: null,
              cct_responsible: null,
            }
          : null,
      };

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || undefined;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Clean Back Bar */}
      <div className="flex items-center justify-between pt-2">
        <Link
          href={isPrivate ? '/core-team' : '/'}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]"
        >
          <span aria-hidden="true">←</span>
          <span>{tNav('events')}</span>
        </Link>

        <span className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
          <span className={`h-1.5 w-1.5 rounded-full ${semanticDotClass}`} aria-hidden="true" />
          <span>{typeLabel}</span>
        </span>
      </div>

      {/* Private Core Team Banner */}
      {isPrivate && (
        <div
          role="note"
          className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-5 py-4 text-sm text-indigo-950 dark:border-indigo-900/70 dark:bg-indigo-950/40 dark:text-indigo-100"
        >
          <LockIcon className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <div>
            <p className="font-semibold">{tEvents('privateBadge')}</p>
            <p className="mt-0.5 text-xs text-indigo-800 dark:text-indigo-200">
              {tEvents('coreTeamOnlyNotice')}
            </p>
          </div>
        </div>
      )}

      {/* Cancelled Event Banner */}
      {isCancelled && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 px-5 py-4 text-sm font-medium text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertIcon className="h-4.5 w-4.5 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{tEvents('statusCancelled')}</span>
        </div>
      )}

      {/* Pending / Rejected Status Notice (visible only to admin / coordinator owner) */}
      {(event.status === 'pending' || event.status === 'rejected') && (
        <div
          role="status"
          className={`rounded-2xl border px-5 py-4 text-sm ${
            event.status === 'pending'
              ? 'border-amber-300 bg-amber-50/80 text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-100'
              : 'border-rose-300 bg-rose-50/80 text-rose-950 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-100'
          }`}
        >
          <p className="font-semibold">
            {event.status === 'pending'
              ? tEvents('statusPending')
              : tEvents('statusRejected')}
          </p>
          {event.status === 'rejected' && event.rejection_reason && (
            <p className="mt-1 text-xs opacity-90">{event.rejection_reason}</p>
          )}
        </div>
      )}

      {/* Top Visual Band: Full Poster Showcase OR Warm Typographic Date Banner */}
      {event.poster_url ? (
        <div className="editorial-in space-y-2.5">
          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={event.poster_url}
              alt={`${tEvents('posterAlt')}: ${getLocalizedTitle(event, 'en')}`}
              loading="lazy"
              decoding="async"
              className="max-h-[520px] w-full rounded-2xl bg-[var(--surface-muted)] object-contain"
            />
          </div>
          <div className="flex justify-end">
            <a
              href={event.poster_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]"
            >
              <span>Open full poster</span>
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      ) : (
        <div className="editorial-in overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
          <div className="flex flex-col justify-between gap-6 px-6 py-8 sm:flex-row sm:items-end sm:px-10 sm:py-12">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--muted)] uppercase">
                {dateStamp.month} · {dateStamp.year}
              </p>
              <p className="mt-1 text-6xl leading-none font-semibold tracking-[-0.05em] text-[var(--ink)] sm:text-8xl">
                {dateStamp.day}
              </p>
            </div>

            <div className="space-y-1.5 sm:text-right">
              {event.campus?.short_name && (
                <p className="text-2xl font-semibold tracking-[-0.03em] text-[var(--ink)] sm:text-4xl">
                  {event.campus.short_name}
                </p>
              )}
              <p className="text-xs font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                {timeLabel} · {event.venue}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2-Column Editorial Layout */}
      <div className="grid grid-cols-1 gap-10 border-t border-[var(--border)] pt-8 lg:grid-cols-12 lg:gap-12">
        <article className="space-y-6 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            {isCancelled && (
              <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-semibold tracking-[0.1em] text-rose-700 uppercase dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                {tEvents('cancelledBadge')}
              </span>
            )}

            {event.recurrence_rule !== 'none' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[11px] font-medium tracking-[0.1em] text-[var(--muted)] uppercase">
                <RepeatIcon className="h-3 w-3" />
                <span>
                  {event.recurrence_rule === 'weekly'
                    ? tEvents('recurrenceWeekly')
                    : tEvents('recurrenceMonthly')}
                </span>
              </span>
            )}
          </div>

          <EventBilingualContent
            titleEn={event.title_en}
            titleMl={event.title_ml}
            descriptionEn={event.description_en}
            descriptionMl={event.description_ml}
            isCancelled={isCancelled}
          />
        </article>

        {/* Structured Metadata Table + Action Pills */}
        <aside className="space-y-8 lg:col-span-5">
          <dl className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
            <div className="flex items-baseline justify-between gap-4 py-4">
              <dt className="text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
                {tEvents('when')}
              </dt>
              <dd className="text-right text-sm font-medium text-[var(--ink)]">
                <div>{dateLabel}</div>
                <div className="mt-0.5 text-xs text-[var(--muted)]">{timeLabel}</div>
              </dd>
            </div>

            <div className="flex items-baseline justify-between gap-4 py-4">
              <dt className="text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
                {tEvents('where')}
              </dt>
              <dd className="text-right text-sm font-medium text-[var(--ink)]">
                <div>{event.venue}</div>
                {event.campus?.area && (
                  <div className="mt-0.5 text-xs text-[var(--muted)]">
                    {event.campus.area}
                  </div>
                )}
              </dd>
            </div>

            {event.campus && campusName && (
              <div className="flex items-baseline justify-between gap-4 py-4">
                <dt className="text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
                  {tEvents('organizedBy')}
                </dt>
                <dd className="text-right text-sm font-medium">
                  <Link
                    href={`/campuses/${encodeURIComponent(event.campus.code.toLowerCase())}`}
                    className="text-[var(--ink)] underline decoration-[var(--border)] underline-offset-4 transition-colors hover:decoration-[var(--accent)]"
                  >
                    {campusName}
                  </Link>
                  <div className="mt-0.5 text-xs text-[var(--muted)]">
                    {event.campus.short_name}
                  </div>
                </dd>
              </div>
            )}

            {(event.contact_name || event.contact_phone) && (
              <div className="flex items-baseline justify-between gap-4 py-4">
                <dt className="text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
                  {tEvents('contact')}
                </dt>
                <dd className="text-right text-sm font-medium text-[var(--ink)]">
                  {event.contact_name && <div>{event.contact_name}</div>}
                  {event.contact_phone && (
                    <div className="mt-0.5 text-xs text-[var(--muted)]">
                      {event.contact_phone}
                    </div>
                  )}
                </dd>
              </div>
            )}
          </dl>

          <ShareActions event={safeEventForClient} siteUrl={siteUrl} />
        </aside>
      </div>
    </div>
  );
}
