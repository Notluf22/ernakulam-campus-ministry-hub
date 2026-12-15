import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AlertIcon, LockIcon } from '@/components/Icons';
import { EventForm } from '@/components/portal/EventForm';
import {
  getAppSettings,
  getCurrentSession,
  getEventById,
  listCampuses,
} from '@/lib/data';
import { canManageEventsRole } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function EditCoordinatorEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, tCoord, tMe, tCommon, tErrors, session] = await Promise.all([
    params,
    getTranslations('coordinator'),
    getTranslations('me'),
    getTranslations('common'),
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
            {tCoord('editEvent')}
          </h1>
          <p className="text-sm text-[var(--muted)]">
            {session ? tErrors('forbidden') : tErrors('unauthorized')}
          </p>
        </section>
      </div>
    );
  }

  const [event, allCampuses, settings] = await Promise.all([
    getEventById(id),
    listCampuses({ includeInactive: false }),
    getAppSettings(),
  ]);

  if (!event) {
    return (
      <div className="space-y-8 pb-8">
        <div>
          <Link
            href="/coordinator"
            className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]"
          >
            ← {tCoord('title')}
          </Link>
        </div>
        <section className="mx-auto max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-sm space-y-4">
          <AlertIcon className="mx-auto h-9 w-9 text-[var(--muted)]" />
          <h1 className="text-xl font-semibold text-[var(--ink)]">
            {tErrors('notFound')}
          </h1>
          <Link
            href="/coordinator"
            className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent)] px-6 text-sm font-medium text-[var(--accent-ink)] hover:opacity-90"
          >
            {tCommon('back')}
          </Link>
        </section>
      </div>
    );
  }

  const canEditThisEvent =
    session.profile.role === 'admin' ||
    session.managedCampusIds.includes(event.campus_id);

  if (!canEditThisEvent) {
    return (
      <div className="space-y-8 pb-8">
        <div>
          <Link
            href="/coordinator"
            className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]"
          >
            ← {tCoord('title')}
          </Link>
        </div>
        <section className="mx-auto max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-sm space-y-4">
          <LockIcon className="mx-auto h-9 w-9 text-rose-600 dark:text-rose-400" />
          <h1 className="text-xl font-semibold text-[var(--ink)]">
            {tErrors('forbidden')}
          </h1>
        </section>
      </div>
    );
  }

  const allowedCampuses =
    session.profile.role === 'admin'
      ? allCampuses
      : allCampuses.filter((c) => session.managedCampusIds.includes(c.id));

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
            {tCoord('editEvent')}
          </h1>
        </div>
      </header>

      <EventForm
        mode="edit"
        campuses={allowedCampuses}
        defaultCampusId={event.campus_id}
        userRole={session.profile.role === 'admin' ? 'admin' : 'coordinator'}
        requireApprovalForCoreTeam={settings.require_approval_for_core_team_meetings}
        initialEvent={event}
      />
    </div>
  );
}
