import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AlertIcon, CheckIcon } from '@/components/Icons';
import { PortalGate } from '@/components/portal/PortalGate';
import { PortalHeader } from '@/components/portal/PortalHeader';
import { CoordinatorEventList } from '@/components/portal/CoordinatorEventList';
import {
  getCurrentSession,
  listCampuses,
  listCoordinatorEvents,
} from '@/lib/data';
import { getTodayIST } from '@/lib/dates';
import { canManageEventsRole, hasAdminAccess } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function CoordinatorPage({
  searchParams,
}: {
  searchParams: Promise<{ updated?: string }>;
}) {
  const [params, tCoord, tMe, tCommon, tErrors, tPortal, session] = await Promise.all([
    searchParams,
    getTranslations('coordinator'),
    getTranslations('me'),
    getTranslations('common'),
    getTranslations('errors'),
    getTranslations('portal'),
    getCurrentSession(),
  ]);

  const isAllowed = Boolean(
    session && canManageEventsRole(session.profile.role, session.profile.is_active),
  );

  if (!isAllowed || !session) {
    return (
      <PortalGate
        title={tCoord('title')}
        message={session ? tErrors('forbidden') : tErrors('unauthorized')}
        back={{ href: '/me', label: tPortal('backHome') }}
      />
    );
  }

  const [events, allCampuses] = await Promise.all([
    listCoordinatorEvents({ status: 'all' }),
    listCampuses({ includeInactive: false }),
  ]);

  const isAdmin = hasAdminAccess(session.profile.role, session.profile.is_active);
  const managedCampuses = isAdmin
    ? allCampuses
    : allCampuses.filter((c) => session.managedCampusIds.includes(c.id));

  const today = getTodayIST();
  const upcoming = events.filter((e) => e.event_date >= today);
  const sentBack = events.filter((e) => e.status === 'rejected').length;
  const roleLabel =
    session.profile.role === 'admin'
      ? tMe('roleAdmin')
      : session.profile.role === 'core_team'
        ? tMe('roleCoreTeam')
        : tMe('roleCoordinator');

  return (
    <div className="space-y-10 pb-24">
      <PortalHeader
        back={{ href: '/me', label: tPortal('backHome') }}
        kicker={
          <>
            {roleLabel} <span className="text-[var(--red)]">{'//'}</span>{' '}
            {isAdmin
              ? tPortal('adminKicker')
              : managedCampuses.map((c) => c.short_name).join(', ') || '—'}
          </>
        }
        title={tCoord('title')}
        intro={tPortal('coordIntro')}
        action={{ href: '/coordinator/new', label: tPortal('postEvent') }}
        stats={[
          { label: tPortal('statLive'), value: upcoming.filter((e) => e.status === 'approved').length },
          { label: tPortal('statWaiting'), value: upcoming.filter((e) => e.status === 'pending').length },
          { label: tPortal('statSentBack'), value: sentBack, attention: sentBack > 0 },
          { label: tPortal('statPast'), value: events.length - upcoming.length },
        ]}
      />

      {params.updated === '1' && (
        <div
          role="status"
          className="flex items-center gap-2 border-[var(--ink)] px-4 py-3 text-sm font-medium text-[var(--ink)] border-t"
        >
          <CheckIcon className="h-4 w-4 shrink-0" />
          <span>{tCoord('updateSuccess')}</span>
        </div>
      )}

      {managedCampuses.length === 0 ? (
        <div className="flex items-start gap-3 border-[var(--red)] py-5 text-sm text-[var(--ink)] border-t">
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--red)]" />
          <div className="space-y-1">
            <p className="font-medium">{tCoord('noManagedCampuses')}</p>
            <Link href="/me" className="text-xs font-medium underline underline-offset-4">
              {tCommon('back')}
            </Link>
          </div>
        </div>
      ) : (
        <CoordinatorEventList events={events} managedCampuses={managedCampuses} />
      )}
    </div>
  );
}
