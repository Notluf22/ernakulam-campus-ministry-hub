import { getTranslations } from 'next-intl/server';
import { PortalGate } from '@/components/portal/PortalGate';
import { PortalHeader } from '@/components/portal/PortalHeader';
import { AdminPanelClient } from '@/components/portal/AdminPanelClient';
import {
  getAppSettings,
  getCurrentSession,
  listAllEventsAdmin,
  listAuditLogs,
  listCampuses,
  listCctMembers,
  listInvites,
  listPendingEvents,
  listProfiles,
  listVisitAssignments,
} from '@/lib/data';
import { getSiteUrl } from '@/lib/site-url';
import { hasAdminAccess } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const [tAdmin, tMe, tPortal, tErrors, session] = await Promise.all([
    getTranslations('admin'),
    getTranslations('me'),
    getTranslations('portal'),
    getTranslations('errors'),
    getCurrentSession(),
  ]);

  const isAdmin = Boolean(
    session && hasAdminAccess(session.profile.role, session.profile.is_active),
  );

  if (!isAdmin || !session) {
    return (
      <PortalGate
        title={tAdmin('title')}
        message={session ? tErrors('forbidden') : tErrors('unauthorized')}
        back={{ href: '/me', label: tPortal('backHome') }}
      />
    );
  }

  const [
    pendingEvents,
    allEvents,
    visitAssignments,
    profiles,
    invites,
    campuses,
    cctMembers,
    settings,
    auditLogs,
  ] = await Promise.all([
    listPendingEvents(),
    listAllEventsAdmin(),
    listVisitAssignments(),
    listProfiles(),
    listInvites(),
    listCampuses({ includeInactive: true }),
    listCctMembers(),
    getAppSettings(),
    listAuditLogs(100),
  ]);

  const siteUrl = getSiteUrl();


  return (
    <div className="space-y-10 pb-24">
      <PortalHeader
        back={{ href: '/me', label: tPortal('backHome') }}
        kicker={
          <>
            {session.profile.role === 'core_team' ? tMe('roleCoreTeam') : tMe('roleAdmin')} <span className="text-[var(--red)]">{'//'}</span> {tPortal('adminKicker')}
          </>
        }
        title={tAdmin('title')}
        intro={tPortal('adminIntro')}
        action={{ href: '/coordinator/new', label: tPortal('postEvent') }}
        stats={[
          { label: tPortal('statPending'), value: pendingEvents.length, attention: pendingEvents.length > 0 },
          { label: tPortal('statEvents'), value: allEvents.length },
          { label: tPortal('statCampuses'), value: campuses.length },
          { label: tPortal('statPeople'), value: profiles.length },
        ]}
      />

      <AdminPanelClient
        currentUserId={session.id}
        pendingEvents={pendingEvents}
        allEvents={allEvents}
        visitAssignments={visitAssignments}
        profiles={profiles}
        invites={invites}
        campuses={campuses}
        cctMembers={cctMembers}
        settings={settings}
        auditLogs={auditLogs}
        siteUrl={siteUrl}
      />
    </div>
  );
}
