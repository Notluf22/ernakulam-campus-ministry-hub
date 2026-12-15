import { getTranslations } from 'next-intl/server';
import { PortalGate } from '@/components/portal/PortalGate';
import { PortalHeader } from '@/components/portal/PortalHeader';
import { AlertIcon } from '@/components/Icons';
import { EventForm } from '@/components/portal/EventForm';
import {
  getAppSettings,
  getCurrentSession,
  getEventById,
  listCampuses,
  listCoordinatorEvents,
} from '@/lib/data';
import { canManageEventsRole, type EventType } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function NewCoordinatorEventPage({
  searchParams,
}: {
  searchParams: Promise<{ duplicate?: string; type?: string }>;
}) {
  const [params, tCoord, tErrors, tPortal, session] = await Promise.all([
    searchParams,
    getTranslations('coordinator'),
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
        back={{ href: '/coordinator', label: tPortal('backToCoordinator') }}
      />
    );
  }

  const [allCampuses, settings, previousEvents, duplicateEvent] = await Promise.all([
    listCampuses({ includeInactive: false }),
    getAppSettings(),
    listCoordinatorEvents({ status: 'all' }),
    params.duplicate ? getEventById(params.duplicate) : Promise.resolve(null),
  ]);

  const allowedCampuses =
    session.profile.role === 'admin'
      ? allCampuses
      : allCampuses.filter((c) => session.managedCampusIds.includes(c.id));

  const defaultCampusId =
    (session.profile.campus_id &&
      allowedCampuses.some((c) => c.id === session.profile.campus_id) &&
      session.profile.campus_id) ||
    allowedCampuses[0]?.id ||
    '';

  const validDuplicate =
    duplicateEvent &&
    (session.profile.role === 'admin' ||
      session.managedCampusIds.includes(duplicateEvent.campus_id) ||
      duplicateEvent.created_by === session.id)
      ? duplicateEvent
      : null;

  const defaultEventType: EventType =
    params.type === 'core_team_meeting' ||
    params.type === 'celebration' ||
    params.type === 'gathering'
      ? params.type
      : 'gathering';

  return (
    <div className="pb-24">
      <PortalHeader
        back={{ href: '/coordinator', label: tPortal('backToCoordinator') }}
        title={tCoord('createEvent')}
        intro={tCoord('subtitle')}
      />
      <div className="mx-auto mt-10 max-w-3xl">
        {allowedCampuses.length === 0 ? (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-5 text-sm text-[var(--ink)]">
            <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="font-medium">{tCoord('noManagedCampuses')}</p>
          </div>
        ) : (
          <EventForm
            mode="create"
            campuses={allowedCampuses}
            defaultCampusId={defaultCampusId}
            userRole={session.profile.role === 'admin' ? 'admin' : 'coordinator'}
            requireApprovalForCoreTeam={settings.require_approval_for_core_team_meetings}
            duplicateEvent={validDuplicate}
            previousEvents={previousEvents}
            defaultEventType={defaultEventType}
          />
        )}
      </div>
    </div>
  );
}
