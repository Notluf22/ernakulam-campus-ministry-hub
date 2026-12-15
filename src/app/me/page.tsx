import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import {
  AlertIcon,
  ClockIcon,
  LockIcon,
  MapPinIcon,
} from '@/components/Icons';
import { MyVisitsSection } from '@/components/portal/MyVisitsSection';
import { DemoRoleQuickPicker, SignInButton } from '@/components/portal/SignInButton';
import { SignOutButton } from '@/components/portal/SignOutButton';
import {
  getCurrentSession,
  getDemoRole,
  isDemoMode,
  listCampuses,
  listCoreTeamEvents,
  listMyVisitAssignments,
  listPendingEvents,
} from '@/lib/data';
import { formatEventDate, formatTimeRange } from '@/lib/dates';
import {
  canManageEventsRole,
  getLocalizedCampusName,
  getLocalizedTitle,
  isActiveTeamRole,
  type UserRole,
} from '@/lib/types';

export const dynamic = 'force-dynamic';

function getRoleDotStyle(role: UserRole): string {
  switch (role) {
    case 'admin':
      return 'bg-[var(--accent)]';
    case 'coordinator':
      return 'bg-emerald-500';
    case 'core_team':
      return 'bg-indigo-500';
    default:
      return 'bg-amber-500';
  }
}

export default async function MePage() {
  const [tMe, tCommon, tEvents, session, demoRole, campuses] = await Promise.all([
    getTranslations('me'),
    getTranslations('common'),
    getTranslations('events'),
    getCurrentSession(),
    getDemoRole(),
    listCampuses({ includeInactive: false }),
  ]);

  const demo = isDemoMode();

  const roleLabels: Record<UserRole, string> = {
    unassigned: tMe('roleUnassigned'),
    core_team: tMe('roleCoreTeam'),
    coordinator: tMe('roleCoordinator'),
    admin: tMe('roleAdmin'),
  };

  // 1. Signed-out / Public Student view
  if (!session) {
    return (
      <div className="space-y-10 pb-8">
        <header className="border-b border-[var(--border)] pt-4 pb-8 sm:pt-8">
          <div className="mb-4 flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/jy-logo.png"
              alt="Jesus Youth"
              width={28}
              height={28}
              className="h-7 w-7 object-contain dark:invert"
            />
            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
              Jesus Youth · Ernakulam Campus Ministry
            </span>
          </div>
          <h1 className="text-4xl font-semibold tracking-[-0.03em] leading-[1.04] text-[var(--ink)] sm:text-5xl">
            {tMe('title')}
          </h1>
        </header>

        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm lg:col-span-7 space-y-6">
            <div className="space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
                {tMe('signInTitle')}
              </p>
              <p className="text-[15px] leading-relaxed text-[var(--muted)]">
                {tMe('signInBody')}
              </p>
            </div>

            {!demo ? (
              <div className="max-w-sm">
                <SignInButton />
              </div>
            ) : (
              <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
                    {tCommon('demoMode')}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--muted)]">
                    {tCommon('demoBanner')}
                  </p>
                </div>
                <DemoRoleQuickPicker currentRole={demoRole} />
              </div>
            )}
          </section>

          <Link
            href="/"
            className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-6 transition-colors hover:border-[var(--accent)] lg:col-span-5"
          >
            <div className="space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
                {tEvents('visibilityPublic')}
              </p>
              <h2 className="text-xl font-semibold tracking-tight text-[var(--ink)]">
                {tEvents('title')}
              </h2>
              <p className="text-sm leading-relaxed text-[var(--muted)]">
                {tEvents('subtitle')}
              </p>
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4">
              <span className="text-xs font-medium text-[var(--ink)]">
                {tCommon('viewAll')}
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-sm text-[var(--ink)] transition-all duration-200 group-hover:border-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-ink)]">
                ↗
              </span>
            </div>
          </Link>
        </div>
      </div>
    );
  }

  const isTeam = isActiveTeamRole(session.profile.role, session.profile.is_active);
  const canManage = canManageEventsRole(session.profile.role, session.profile.is_active);
  const isAdmin = session.profile.role === 'admin' && session.profile.is_active;

  const primaryCampus = campuses.find((c) => c.id === session.profile.campus_id) ?? null;
  const managedCampuses = campuses.filter((c) =>
    session.managedCampusIds.includes(c.id),
  );

  // 2. Signed-in but Unassigned / Disabled user
  if (!isTeam) {
    return (
      <div className="space-y-8 pb-8">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pt-4 pb-6 sm:pt-8">
          <div className="space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
              {tMe('signedInAs')}
            </p>
            <h1 className="text-4xl font-semibold tracking-[-0.03em] leading-[1.04] text-[var(--ink)] sm:text-5xl">
              {tMe('title')}
            </h1>
          </div>
          <SignOutButton isDemo={demo} />
        </header>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm space-y-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-sm font-semibold text-[var(--ink)]">
              {(session.profile.full_name || session.email).slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="truncate text-base font-semibold text-[var(--ink)]">
                {session.profile.full_name || session.email}
              </p>
              <p className="truncate text-xs text-[var(--muted)]">{session.email}</p>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                {roleLabels[session.profile.role]}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-4">
            <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[var(--ink)]">
                {tMe('unassignedTitle')}
              </h2>
              <p className="text-xs leading-relaxed text-[var(--muted)]">
                {tMe('unassignedBody')}
              </p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // 3. Active Team Member (Core Team / Coordinator / Admin)
  const [coreTeamEvents, myVisitAssignments, pendingEvents] = await Promise.all([
    listCoreTeamEvents({ dateRange: 'upcoming' }),
    listMyVisitAssignments(session.profile.id),
    isAdmin ? listPendingEvents() : Promise.resolve([]),
  ]);

  const previewMeetings = coreTeamEvents.slice(0, 3);
  const initials = (session.profile.full_name || session.email)
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-10 pb-8">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pt-4 pb-6 sm:pt-8">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/jy-logo.png"
              alt="Jesus Youth"
              width={22}
              height={22}
              className="h-5 w-5 object-contain dark:invert"
            />
            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
              Jesus Youth · Ernakulam Campus Ministry
            </span>
          </div>
          <h1 className="text-4xl font-semibold tracking-[-0.03em] leading-[1.04] text-[var(--ink)] sm:text-5xl">
            {tMe('title')}
          </h1>
        </div>
        <SignOutButton isDemo={demo} />
      </header>

      {/* Profile & Campus Summary */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)]">
              {initials}
            </div>
            <div className="min-w-0 space-y-1">
              <h2 className="truncate text-lg font-semibold tracking-tight text-[var(--ink)]">
                {session.profile.full_name}
              </h2>
              <p className="truncate text-xs text-[var(--muted)]">{session.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-xs font-medium text-[var(--ink)]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${getRoleDotStyle(
                  session.profile.role,
                )}`}
              />
              {roleLabels[session.profile.role]}
            </span>
            {primaryCampus && (
              <span className="inline-flex items-center rounded-full border border-[var(--border)] px-3 py-1 text-xs font-medium text-[var(--muted)]">
                {tMe('myCampus')}: {primaryCampus.short_name}
              </span>
            )}
          </div>
        </div>

        {canManage && managedCampuses.length > 0 && (
          <div className="mt-5 border-t border-[var(--border)] pt-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
              {tMe('managedCampuses')}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {managedCampuses.slice(0, 12).map((c) => (
                <span
                  key={c.id}
                  className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-xs font-medium text-[var(--ink)]"
                >
                  {c.short_name}
                </span>
              ))}
              {managedCampuses.length > 12 && (
                <span className="rounded-full border border-[var(--border)] px-3 py-1 text-xs font-medium text-[var(--muted)]">
                  +{managedCampuses.length - 12} more
                </span>
              )}
            </div>
          </div>
        )}
      </section>

      {/* My Assigned Campus Visits */}
      <MyVisitsSection assignments={myVisitAssignments} />

      {/* Portal Navigation Cards */}
      <section className="space-y-4">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
          {tMe('quickActions')}
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/core-team"
            className="group flex min-h-[112px] flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition-colors hover:border-[var(--accent)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                  Ernakulam Team Only
                </span>
                <p className="text-base font-semibold tracking-tight text-[var(--ink)]">
                  {tMe('coreTeamMeetingsTitle')}
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-sm text-[var(--ink)] transition-all duration-200 group-hover:border-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-ink)]">
                ↗
              </span>
            </div>
            <p className="mt-3 text-xs text-[var(--muted)]">
              {coreTeamEvents.length} {tEvents('upcoming').toLowerCase()} · Visit Roster &amp; CCT Directory
            </p>
          </Link>

          {canManage && (
            <Link
              href="/coordinator/new"
              className="group flex min-h-[112px] flex-col justify-between rounded-2xl border border-[var(--accent)] bg-[var(--accent)] p-5 text-[var(--accent-ink)] shadow-sm transition-opacity hover:opacity-92"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-[11px] font-medium uppercase tracking-[0.14em] opacity-75">
                    {tMe('coordinatorPortal')}
                  </span>
                  <p className="text-base font-semibold tracking-tight">
                    Post Event &amp; Poster
                  </p>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-current/25 text-sm">
                  ↗
                </span>
              </div>
              <p className="mt-3 text-xs opacity-80">{tMe('coordinatorPortalDesc')}</p>
            </Link>
          )}

          {canManage && (
            <Link
              href="/coordinator"
              className="group flex min-h-[112px] flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition-colors hover:border-[var(--accent)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
                    {tMe('roleCoordinator')}
                  </span>
                  <p className="text-base font-semibold tracking-tight text-[var(--ink)]">
                    {tMe('coordinatorPortal')}
                  </p>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-sm text-[var(--ink)] transition-all duration-200 group-hover:border-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-ink)]">
                  ↗
                </span>
              </div>
              <p className="mt-3 text-xs text-[var(--muted)]">
                {tMe('coordinatorPortalDesc')}
              </p>
            </Link>
          )}

          {isAdmin && (
            <Link
              href="/admin"
              className="group flex min-h-[112px] flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm transition-colors hover:border-[var(--accent)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
                      {tMe('roleAdmin')}
                    </span>
                    {pendingEvents.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        {pendingEvents.length}
                      </span>
                    )}
                  </div>
                  <p className="text-base font-semibold tracking-tight text-[var(--ink)]">
                    {tMe('adminDashboard')}
                  </p>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-sm text-[var(--ink)] transition-all duration-200 group-hover:border-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-ink)]">
                  ↗
                </span>
              </div>
              <p className="mt-3 text-xs text-[var(--muted)]">
                {tMe('adminDashboardDesc')}
              </p>
            </Link>
          )}
        </div>
      </section>

      {/* Upcoming Private Core Team Meetings Preview */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <div className="flex items-center gap-2">
            <LockIcon className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
              {tMe('coreTeamMeetingsTitle')}
            </h2>
          </div>
          <Link
            href="/core-team"
            className="text-xs font-medium text-[var(--ink)] underline underline-offset-4 hover:opacity-70"
          >
            {tCommon('viewAll')}
          </Link>
        </div>

        {previewMeetings.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-6 text-center text-sm text-[var(--muted)]">
            {tMe('coreTeamMeetingsEmpty')}
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
            {previewMeetings.map((ev) => (
              <Link
                key={ev.id}
                href={`/events/${ev.id}`}
                className="group flex items-center justify-between gap-4 p-4 transition-colors hover:bg-[var(--surface-muted)]"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                      {tEvents('privateBadge')}
                    </span>
                    {ev.campus && (
                      <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-[var(--muted)]">
                        {getLocalizedCampusName(ev.campus, 'en')}
                      </span>
                    )}
                  </div>
                  <p className="font-semibold tracking-tight text-[var(--ink)]">
                    {getLocalizedTitle(ev, 'en')}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <ClockIcon className="h-3.5 w-3.5" />
                      {formatEventDate(ev.event_date, 'en')} ·{' '}
                      {formatTimeRange(ev.start_time, ev.end_time, 'en')}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPinIcon className="h-3.5 w-3.5" />
                      {ev.venue}
                    </span>
                  </div>
                </div>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-xs text-[var(--ink)] transition-all duration-200 group-hover:border-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-ink)]">
                  ↗
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
