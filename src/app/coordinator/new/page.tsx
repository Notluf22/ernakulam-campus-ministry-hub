import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AlertIcon, LockIcon } from '@/components/Icons';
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
  const [params, tCoord, tMe, tErrors, session] = await Promise.all([
    searchParams,
    getTranslations('coordinator'),
    getTranslations('me'),
    getTranslations('errors'),
    getCurrentSession(),
  ]);

  const isAllowed = Boolean(
    session && canManageEventsRole(session.profile.role, session.profile.is_active),
  );

  if (!isAllowed || !session) {
    return (
      <div className="space-y-8 pb-8">
        <div>
          <Link
            href="/me"
            className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]"
          >
            ← {tMe('title')}
          </Link>
        </div>
        <section className="mx-auto max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-sm space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink)]">
            <LockIcon className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
            {tCoord('createEvent')}
          </h1>
          <p className="text-sm text-[var(--muted)]">
            {session ? tErrors('forbidden') : tErrors('unauthorized')}
          </p>
          <div className="pt-2">
            <Link
              href="/me"
              className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent)] px-6 text-sm font-medium text-[var(--accent-ink)] hover:opacity-90"
            >
              {tMe('title')}
            </Link>
          </div>
        </section>
      </div>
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
    <div className="mx-auto max-w-3xl space-y-8 pb-8">
      <header className="space-y-4 border-b border-[var(--border)] pt-2 pb-6 sm:pt-6">
        <Link
          href="/coordinator"
          className="inline-flex min-h-[38px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
        >
          ← {tCoord('title')}
        </Link>
        <div className="space-y-2">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
            {tCoord('title')}
          </p>
          <h1 className="text-4xl font-semibold tracking-[-0.03em] leading-[1.04] text-[var(--ink)] sm:text-5xl">
            {tCoord('createEvent')}
          </h1>
          <p className="text-sm text-[var(--muted)]">{tCoord('subtitle')}</p>
        </div>
      </header>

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
  );
}
