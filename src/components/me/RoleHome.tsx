// Me for an active team member: who you are, what needs you, your week, and shortcuts for your role.
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { SplitWords, afterWords } from '@/components/motion/SplitWords';
import { MyVisitsSection } from '@/components/portal/MyVisitsSection';
import { SignOutButton } from '@/components/portal/SignOutButton';
import {
  listCoordinatorEvents,
  listCoreTeamEvents,
  listMyVisitAssignments,
  listPendingEvents,
  listPublicEvents,
  resolveProfilePhotoUrl,
} from '@/lib/data';
import { getTodayIST } from '@/lib/dates';
import { canManageEventsRole, hasAdminAccess, type Campus, type EventWithCampus, type SessionUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { InstallApp } from './InstallApp';
import { NeedsYou, type NeedItem } from './NeedsYou';
import { QuickActions, type QuickAction } from './QuickActions';
import { WeekList } from './WeekList';

const WEEK_ROWS = 4;

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function firstNameOf(fullName: string): string {
  return fullName.replace(/\(.*?\)/g, '').trim().split(/\s+/)[0] || fullName;
}

export async function RoleHome({ session, campuses, demo }: { session: SessionUser; campuses: Campus[]; demo: boolean }) {
  const { profile } = session;
  const isAdmin = hasAdminAccess(profile.role, profile.is_active);
  const canManage = canManageEventsRole(profile.role, profile.is_active);

  const [t, tMe, meetings, visits, pending, managed, publicEvents, photoUrl] = await Promise.all([
    getTranslations('home'),
    getTranslations('me'),
    listCoreTeamEvents({ dateRange: 'upcoming' }),
    listMyVisitAssignments(profile.id),
    isAdmin ? listPendingEvents() : Promise.resolve([] as EventWithCampus[]),
    canManage ? listCoordinatorEvents({ status: 'all' }) : Promise.resolve([] as EventWithCampus[]),
    canManage ? Promise.resolve([] as EventWithCampus[]) : listPublicEvents(),
    resolveProfilePhotoUrl(profile),
  ]);

  const today = getTodayIST();
  const weekEnd = addDaysIso(today, 7);
  const inWeek = (e: EventWithCampus) => e.event_date >= today && e.event_date <= weekEnd && e.status === 'approved';

  // What is waiting on this person.
  const toAnswer = visits.filter(
    (a) => a.status === 'assigned' && a.event && a.event.status !== 'cancelled' && a.event.event_date >= today,
  );
  const sentBack = managed.filter((e) => e.status === 'rejected' && (!isAdmin || e.created_by === profile.id));
  const awaitingAdmin = isAdmin ? [] : managed.filter((e) => e.status === 'pending' && e.event_date >= today);
  const profileIncomplete = !profile.phone || !profile.photo_path;

  const needs: NeedItem[] = [];
  if (toAnswer.length)
    needs.push({ key: 'visits', count: toAnswer.length, title: t('needVisitsTitle', { count: toAnswer.length }), body: t('needVisitsBody'), href: '#visits', tone: 'action' });
  if (isAdmin && pending.length)
    needs.push({ key: 'approvals', count: pending.length, title: t('needApprovalsTitle', { count: pending.length }), body: t('needApprovalsBody'), href: '/admin', tone: 'action' });
  if (sentBack.length)
    needs.push({ key: 'sent-back', count: sentBack.length, title: t('needSentBackTitle', { count: sentBack.length }), body: t('needSentBackBody'), href: '/coordinator', tone: 'action' });
  if (awaitingAdmin.length)
    needs.push({ key: 'awaiting', count: awaitingAdmin.length, title: t('needAwaitingTitle', { count: awaitingAdmin.length }), body: t('needAwaitingBody'), href: '/coordinator', tone: 'info' });
  if (profileIncomplete)
    needs.push({ key: 'profile', count: null, title: t('needProfileTitle'), body: t(!profile.phone && !profile.photo_path ? 'needProfileBody' : !profile.phone ? 'needProfilePhone' : 'needProfilePhoto'), href: '/me/profile', tone: 'info' });

  // The week for this role.
  const weekMeetings = meetings.filter(inWeek).slice(0, WEEK_ROWS);
  const campusPool = canManage ? managed : publicEvents.filter((e) => e.campus_id === profile.campus_id);
  const weekCampus = campusPool.filter((e) => inWeek(e) && e.event_type !== 'core_team_meeting').slice(0, WEEK_ROWS);

  const actions: QuickAction[] = isAdmin
    ? [
        { href: '/admin', label: t('actAdmin'), note: t('actAdminNote') },
        { href: '/coordinator/new', label: t('actPost'), note: t('actPostNote') },
        { href: '/core-team', label: t('actCoreTeam'), note: t('actCoreTeamNote') },
        { href: '/coordinator', label: t('actCampusEvents'), note: t('actCampusEventsNote') },
        { href: '/me/profile', label: t('actProfile'), note: t('actProfileNote') },
        { href: '/events', label: t('actEvents'), note: t('actEventsNote') },
      ]
    : canManage
      ? [
          { href: '/coordinator/new', label: t('actPost'), note: t('actPostNote') },
          { href: '/coordinator', label: t('actCampusEvents'), note: t('actCampusEventsNote') },
          { href: '/core-team', label: t('actCoreTeam'), note: t('actCoreTeamNote') },
          { href: '/me/profile', label: t('actProfile'), note: t('actProfileNote') },
          { href: '/events', label: t('actEvents'), note: t('actEventsNote') },
          { href: '/mass', label: t('actMass'), note: t('actMassNote') },
        ]
      : [
          { href: '/core-team', label: t('actCoreTeam'), note: t('actCoreTeamNote') },
          { href: '/events', label: t('actEvents'), note: t('actEventsNote') },
          { href: '/me/profile', label: t('actProfile'), note: t('actProfileNote') },
          { href: '/mass', label: t('actMass'), note: t('actMassNote') },
        ];

  const roleLabel = { admin: tMe('roleAdmin'), coordinator: tMe('roleCoordinator'), core_team: tMe('roleCoreTeam'), unassigned: tMe('roleUnassigned') }[profile.role];
  const homeCampus = campuses.find((c) => c.id === profile.campus_id);
  const managing = canManage && !isAdmin ? campuses.filter((c) => session.managedCampusIds.includes(c.id)) : [];
  const greeting = t('greeting', { name: firstNameOf(profile.full_name) });
  const at = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

  return (
    <div className="pb-24">
      <header className="flex flex-wrap items-end gap-x-8 gap-y-6 border-b border-[var(--ink)] pt-4 pb-10 sm:pt-10">
        <div className="hero-slap" style={{ ...at(200), '--origin': 'center' } as CSSProperties}>
          <Avatar name={profile.full_name} src={photoUrl} size={112} />
        </div>
        <div className="min-w-0 flex-[1_1_420px]">
          <p className="in text-[15px] font-semibold text-[var(--muted)]" style={at(0)}>
            {roleLabel}
            {homeCampus && (
              <>
                {' '}
                <span className="text-[var(--red)]">{'//'}</span> {homeCampus.short_name}
              </>
            )}
            {isAdmin && (
              <>
                {' '}
                <span className="text-[var(--red)]">{'//'}</span> {t('allCampuses')}
              </>
            )}
          </p>
          <h1 className="display mt-2 text-[clamp(56px,9vw,128px)]">
            <SplitWords text={greeting} start={60} step={70} />
          </h1>
          {profile.bio && (
            <p className="in mt-3 max-w-[56ch] text-lg leading-relaxed text-[var(--muted)]" style={at(afterWords(greeting, 60, 70))}>
              {profile.bio}
            </p>
          )}
          {managing.length > 0 && (
            <p className="mt-3 text-[15px] font-semibold">
              {t('managing')} <span className="text-[var(--red)]">{'//'}</span>{' '}
              {managing.map((c) => c.short_name).join(', ')}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/me/profile" className="btn btn-ghost">
            {t('editProfile')}
          </Link>
          <SignOutButton isDemo={demo} />
        </div>
      </header>

      <div className="grid gap-14 pt-12 lg:grid-cols-[1.25fr_1fr]">
        <div className="min-w-0 space-y-12">
          <NeedsYou title={t('needsTitle')} items={needs} allClear={t('allClear')} />
          {toAnswer.length > 0 || visits.length > 0 ? (
            <div id="visits" className="scroll-mt-24">
              <MyVisitsSection assignments={visits} />
            </div>
          ) : null}
        </div>
        <section aria-labelledby="week-title" className="min-w-0 space-y-8">
          <h2 id="week-title" className="display text-[clamp(36px,4.4vw,60px)]">
            {t('weekTitle')}
          </h2>
          <WeekList label={t('weekMeetings')} events={weekMeetings} empty={t('weekEmpty')} />
          <WeekList
            label={isAdmin ? t('weekAllCampuses') : canManage ? t('weekYourCampuses') : t('weekHomeCampus')}
            events={weekCampus}
            empty={t('weekEmpty')}
          />
        </section>
      </div>

      <div className="pt-16">
        <QuickActions title={t('actionsTitle')} actions={actions} />
      </div>

      <InstallApp />
    </div>
  );
}
