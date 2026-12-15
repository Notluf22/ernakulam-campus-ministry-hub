// Me: the app home. Signed out shows sign-in; no role yet shows what happens next; team members get their role home.
import { getCurrentSession, getDemoRole, isDemoMode, listCampuses } from '@/lib/data';
import { isActiveTeamRole } from '@/lib/types';
import { PendingAccess } from '@/components/me/PendingAccess';
import { RoleHome } from '@/components/me/RoleHome';
import { SignedOut } from '@/components/me/SignedOut';

export const dynamic = 'force-dynamic';

export default async function MePage() {
  const [session, demoRole, campuses] = await Promise.all([
    getCurrentSession(),
    getDemoRole(),
    listCampuses({ includeInactive: false }),
  ]);
  const demo = isDemoMode();

  if (!session) return <SignedOut demo={demo} demoRole={demoRole} />;
  if (!isActiveTeamRole(session.profile.role, session.profile.is_active)) {
    return <PendingAccess session={session} demo={demo} />;
  }
  return <RoleHome session={session} campuses={campuses} demo={demo} />;
}
