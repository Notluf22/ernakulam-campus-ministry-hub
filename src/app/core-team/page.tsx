import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import {
  CalendarIcon,
  ClockIcon,
  MapPinIcon,
  RepeatIcon,
} from '@/components/Icons';
import { PortalGate } from '@/components/portal/PortalGate';
import { PortalHeader } from '@/components/portal/PortalHeader';
import { SignInButton } from '@/components/portal/SignInButton';
import { TeamCampusDirectory } from '@/components/portal/TeamCampusDirectory';
import { TeamVisitsRoster } from '@/components/portal/TeamVisitsRoster';
import {
  getCurrentSession,
  isDemoMode,
  listCampuses,
  listCctMembers,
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
  hasAdminAccess,
  isActiveTeamRole,
  type EventWithCampus,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function CoreTeamPage() {
  const [tMe, tEvents, tErrors, tPortal, session] = await Promise.all([
    getTranslations('me'),
    getTranslations('events'),
    getTranslations('errors'),
    getTranslations('portal'),
    getCurrentSession(),
  ]);

  const demo = isDemoMode();
  const isAuthorized = Boolean(
    session && isActiveTeamRole(session.profile.role, session.profile.is_active),
  );

  // Strict server-side authorization gate for public & unassigned users
  if (!isAuthorized) {
    return (
      <PortalGate
        title={tPortal('coreTitle')}
        message={session ? tMe('unassignedBody') : tEvents('coreTeamOnlyNotice')}
        note={session ? undefined : tErrors('unauthorized')}
        back={{ href: '/me', label: tPortal('backHome') }}
        action={!session && !demo ? <SignInButton /> : undefined}
      />
    );
  }

  const [allMeetings, campuses, publicUpcoming, visitAssignments, cctMembers] =
    await Promise.all([
      listCoreTeamEvents({ dateRange: 'all' }),
      listCampuses({ includeInactive: false }),
      listPublicEvents({ dateRange: 'upcoming' }),
      listVisitAssignments(),
      listCctMembers(),
    ]);

  const upcomingApprovedGatherings = publicUpcoming.filter(
    (ev) => ev.status === 'approved',
  );
  const siteUrl = getSiteUrl();
  const isAdmin = hasAdminAccess(session!.profile.role, session!.profile.is_active);

  const today = getTodayIST();
  const upcomingMeetings = allMeetings.filter((ev) => ev.event_date >= today);
  const recentMeetings = allMeetings
    .filter((ev) => ev.event_date < today)
    .reverse()
    .slice(0, 10);

  const canManage = canManageEventsRole(session!.profile.role, session!.profile.is_active);

  const coveredIds = new Set(
    visitAssignments.filter((a) => a.status !== 'declined').map((a) => a.event_id),
  );
  const uncovered = upcomingApprovedGatherings.filter((ev) => !coveredIds.has(ev.id)).length;
  const myVisits = visitAssignments.filter(
    (a) => a.assignee_profile_id === session!.id && a.status !== 'declined' && (a.event?.event_date ?? '') >= today,
  ).length;

  return (
    <div className="space-y-10 pb-24">
      <PortalHeader
        back={{ href: '/me', label: tPortal('backHome') }}
        privateNote={tPortal('teamOnly')}
        title={tPortal('coreTitle')}
        intro={tPortal('coreIntro')}
        action={canManage ? { href: '/coordinator/new?type=core_team_meeting', label: tPortal('planMeeting') } : undefined}
        stats={[
          { label: tPortal('statMeetings'), value: upcomingMeetings.length },
          { label: tPortal('statToCover'), value: uncovered, attention: uncovered > 0 },
          { label: tPortal('statMyVisits'), value: myVisits },
          { label: tPortal('statCampusesShort'), value: campuses.length },
        ]}
      />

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
          <h2 className="display text-[clamp(36px,4.4vw,56px)]">
            {tMe('coreTeamMeetingsTitle')}{' '}
            <span className="text-[var(--red)]">{String(upcomingMeetings.length).padStart(2, '0')}</span>
          </h2>
        </div>

        {upcomingMeetings.length === 0 ? (
          <div className="bg-[var(--surface-muted)] p-8 text-center space-y-2">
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
      <TeamCampusDirectory campuses={campuses} cctMembers={cctMembers} />

      {/* Recent / Past Core Team Meetings */}
      {recentMeetings.length > 0 && (
        <section className="space-y-4">
          <h2 className="display text-[clamp(36px,4.4vw,56px)]">
            {tEvents('past')}{' '}<span className="text-[var(--red)]">{String(recentMeetings.length).padStart(2, '0')}</span>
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
    <article className="group flex flex-col justify-between py-5 transition-colors hover:border-[var(--ink)] space-y-4 border-t border-[var(--ink)]">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[var(--ink)] text-[13px] font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--ink)]" />
            {tEvents('typeCoreTeamMeeting')}
          </span>
          {ev.campus && (
            <span className="inline-flex text-[var(--ink)] items-center text-[13px] font-semibold">
              {ev.campus.short_name}
            </span>
          )}
          {isCancelled && (
            <span className="inline-flex items-center gap-1 text-[var(--red)] text-[13px] font-semibold">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--red)]" />
              {tEvents('cancelledBadge')}
            </span>
          )}
          {ev.recurrence_rule !== 'none' && (
            <span className="inline-flex items-center gap-1 text-[13px] text-[var(--muted)]">
              <RepeatIcon className="h-3 w-3" />
              {ev.recurrence_rule === 'weekly'
                ? tEvents('recurrenceWeekly')
                : tEvents('recurrenceMonthly')}
            </span>
          )}
        </div>

        <h3
          className={`display text-[26px] leading-[0.95] sm:text-[30px] ${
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

        <div className="space-y-1.5 pt-1 text-sm text-[var(--muted)]">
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
            className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--ink)] bg-[var(--surface-muted)] px-4 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
          >
            {tEvents('viewDetails')}
          </Link>
          {ev.maps_url && (
            <a
              href={ev.maps_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[var(--ink)] px-3.5 text-sm font-medium text-[var(--muted)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
            >
              {tEvents('getDirections')} ↗
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
