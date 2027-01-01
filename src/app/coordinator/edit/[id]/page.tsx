import { getTranslations } from 'next-intl/server';
import { PortalGate } from '@/components/portal/PortalGate';
import { PortalHeader } from '@/components/portal/PortalHeader';
import { EventForm } from '@/components/portal/EventForm';
import {
  getAppSettings,
  getCurrentSession,
  getEventById,
  listCampuses,
} from '@/lib/data';
import { canManageEventsRole, hasAdminAccess } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function EditCoordinatorEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, tCoord, tErrors, tPortal, session] = await Promise.all([
    params,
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

  const [event, allCampuses, settings] = await Promise.all([
    getEventById(id),
    listCampuses({ includeInactive: false }),
    getAppSettings(),
  ]);

  if (!event) {
    return (
      <PortalGate
        title={tCoord('title')}
        message={tErrors('notFound')}
        back={{ href: '/coordinator', label: tPortal('backToCoordinator') }}
      />
    );
  }

  const isAdmin = hasAdminAccess(session.profile.role, session.profile.is_active);
  const canEditThisEvent =
    isAdmin ||
    session.managedCampusIds.includes(event.campus_id);

  if (!canEditThisEvent) {
    return (
      <PortalGate
        title={tCoord('title')}
        message={tErrors('forbidden')}
        back={{ href: '/coordinator', label: tPortal('backToCoordinator') }}
      />
    );
  }

  const allowedCampuses = isAdmin
    ? allCampuses
    : allCampuses.filter((c) => session.managedCampusIds.includes(c.id));

  return (
    <div className="pb-24">
      <PortalHeader
        back={{ href: '/coordinator', label: tPortal('backToCoordinator') }}
        title={tCoord('editEvent')}
      />
      <div className="mx-auto mt-10 max-w-3xl">
        <EventForm
          mode="edit"
          campuses={allowedCampuses}
          defaultCampusId={event.campus_id}
          userRole={isAdmin ? 'admin' : 'coordinator'}
          requireApprovalForCoreTeam={settings.require_approval_for_core_team_meetings}
          initialEvent={event}
        />
      </div>
    </div>
  );
}
