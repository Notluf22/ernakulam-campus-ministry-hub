import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import {
  CalendarIcon,
  ClockIcon,
  LockIcon,
  MapPinIcon,
  PlusIcon,
  RepeatIcon,
} from '@/components/Icons';
import { SignInButton } from '@/components/portal/SignInButton';
import { TeamCampusDirectory } from '@/components/portal/TeamCampusDirectory';
import { TeamVisitsRoster } from '@/components/portal/TeamVisitsRoster';
import {
  getCurrentSession,
  isDemoMode,
  listCampuses,
  listCoreTeamEvents,
  listPublicEvents,
  listVisitAssignments,
} from '@/lib/data';
import { formatEventDate, formatTimeRange, getTodayIST } from '@/lib/dates';
import { getSiteUrl } from '@/lib/site-url';
import {
  canManageEventsRole,
  getLocalizedDescription,
  getLocalizedTitle,
  isActiveTeamRole,
  type EventWithCampus,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function CoreTeamPage() {
  const [tMe, tEvents, tCommon, tErrors, session] = await Promise.all([
    getTranslations('me'),
    getTranslations('events'),
    getTranslations('common'),
    getTranslations('errors'),
    getCurrentSession(),
  ]);

  const demo = isDemoMode();
  const isAuthorized = Boolean(
    session && isActiveTeamRole(session.profile.role, session.profile.is_active),
  );

  // Strict server-side authorization gate for public & unassigned users
  if (!isAuthorized) {
    return (
      <div className="space-y-8 pb-8">
        <div>
          <Link
            href="/me"
            className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
          >
            ← {tCommon('back')}
          </Link>
        </div>

        <section className="mx-auto max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-sm space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-indigo-500/25 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            <LockIcon className="h-5 w-5" />
          </div>
          <div className="space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
              Ernakulam Campus Team &amp; Ministry Admin Only
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
              {tMe('coreTeamMeetingsTitle')}
            </h1>
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              {session ? tMe('unassignedBody') : tEvents('coreTeamOnlyNotice')}
            </p>
            {!session && (
              <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                {tErrors('unauthorized')}
              </p>
            )}
          </div>

          <div className="mx-auto max-w-xs pt-2">
            {!session && !demo ? (
              <SignInButton />
            ) : (
              <Link
                href="/me"
                className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-[var(--accent)] px-6 text-sm font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90"
              >
                {tMe('title')}
              </Link>
            )}
          </div>
        </section>
      </div>
    );
  }

  const [allMeetings, campuses, publicUpcoming, visitAssignments] = await Promise.all([
    listCoreTeamEvents({ dateRange: 'all' }),
    listCampuses({ includeInactive: false }),
    listPublicEvents({ dateRange: 'upcoming' }),
    listVisitAssignments(),
  ]);

  const upcomingApprovedGatherings = publicUpcoming.filter(
    (ev) => ev.status === 'approved',
  );
  const siteUrl = getSiteUrl();
  const isAdmin = session!.profile.role === 'admin' && session!.profile.is_active;

  const today = getTodayIST();
  const upcomingMeetings = allMeetings.filter((ev) => ev.event_date >= today);
  const recentMeetings = allMeetings
    .filter((ev) => ev.event_date < today)
    .reverse()
    .slice(0, 10);

  const canManage = canManageEventsRole(session!.profile.role, session!.profile.is_active);

  return (
    <div className="space-y-10 pb-8">
      {/* Header */}
      <header className="space-y-5 border-b border-[var(--border)] pt-2 pb-8 sm:pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/me"
            className="inline-flex min-h-[38px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
          >
            ← {tMe('title')}
          </Link>
          {canManage && (
            <Link
              href="/coordinator/new?type=core_team_meeting"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 text-xs font-medium text-[var(--accent-ink)] shadow-xs transition-opacity hover:opacity-90"
            >
              <PlusIcon className="h-4 w-4" />
              {tMe('createEvent')}
            </Link>
          )}
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.12em] text-indigo-700 dark:text-indigo-300">
              <LockIcon className="h-3 w-3" />
              Ernakulam Campus Team &amp; Ministry Admin Only
            </span>
            <h1 className="text-4xl font-semibold tracking-[-0.03em] leading-[1.04] text-[var(--ink)] sm:text-5xl">
              Core Team Space
            </h1>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-[var(--muted)]">
            Private Core Team Meetings, Campus Visit Roster, and the Campus Contacts &amp;
            CCT Directory — hidden from public students.
          </p>
        </div>
      </header>

      {/* Campus Visit Roster (Team-only coverage for upcoming gatherings) */}
      <TeamVisitsRoster
        upcomingEvents={upcomingApprovedGatherings}
        visitAssignments={visitAssignments}
        currentUserId={session!.id}
        isAdmin={isAdmin}
        siteUrl={siteUrl}
      />

      {/* Upcoming Core Team Meetings */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
            {tMe('coreTeamMeetingsTitle')} · {tEvents('upcoming')} ·{' '}
            {String(upcomingMeetings.length).padStart(2, '0')}
          </h2>
        </div>

        {upcomingMeetings.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-8 text-center space-y-2">
            <CalendarIcon className="mx-auto h-7 w-7 text-[var(--muted)]" />
            <p className="text-sm text-[var(--muted)]">
              {tMe('coreTeamMeetingsEmpty')}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {upcomingMeetings.map((ev) => (
              <MeetingCard key={ev.id} ev={ev} tEvents={tEvents} />
            ))}
          </div>
        )}
      </section>

      {/* Campus Contacts & CCT Directory */}
      <TeamCampusDirectory campuses={campuses} />

      {/* Recent / Past Core Team Meetings */}
      {recentMeetings.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
            {tEvents('past')} · {String(recentMeetings.length).padStart(2, '0')}
          </h2>
          <div className="grid gap-4 opacity-80 md:grid-cols-2">
            {recentMeetings.map((ev) => (
              <MeetingCard key={ev.id} ev={ev} tEvents={tEvents} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function MeetingCard({
  ev,
  tEvents,
}: {
  ev: EventWithCampus;
  tEvents: Awaited<ReturnType<typeof getTranslations<'events'>>>;
}) {
  const title = getLocalizedTitle(ev, 'en');
  const desc = getLocalizedDescription(ev, 'en');
  const isCancelled = ev.status === 'cancelled';

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition-colors hover:border-[var(--accent)] space-y-4">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            {tEvents('typeCoreTeamMeeting')}
          </span>
          {ev.campus && (
            <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink)]">
              {ev.campus.short_name}
            </span>
          )}
          {isCancelled && (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-medium text-rose-700 dark:text-rose-300">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
              {tEvents('cancelledBadge')}
            </span>
          )}
          {ev.recurrence_rule !== 'none' && (
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)]">
              <RepeatIcon className="h-3 w-3" />
              {ev.recurrence_rule === 'weekly'
                ? tEvents('recurrenceWeekly')
                : tEvents('recurrenceMonthly')}
            </span>
          )}
        </div>

        <h3
          className={`text-lg font-semibold tracking-tight text-[var(--ink)] ${
            isCancelled ? 'line-through opacity-60' : ''
          }`}
        >
          {title}
        </h3>

        {desc && (
          <p className="text-sm leading-relaxed text-[var(--muted)] line-clamp-3">
            {desc}
          </p>
        )}

        <div className="space-y-1.5 pt-1 text-xs text-[var(--muted)]">
          <div className="flex items-center gap-2">
            <ClockIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="font-medium text-[var(--ink)]">
              {formatEventDate(ev.event_date, 'en', { includeYear: false })} ·{' '}
              {formatTimeRange(ev.start_time, ev.end_time, 'en')}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <MapPinIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{ev.venue}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3.5">
        <div className="flex items-center gap-2">
          <Link
            href={`/events/${ev.id}`}
            className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-4 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
          >
            {tEvents('viewDetails')}
          </Link>
          {ev.maps_url && (
            <a
              href={ev.maps_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
            >
              {tEvents('getDirections')} ↗
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
