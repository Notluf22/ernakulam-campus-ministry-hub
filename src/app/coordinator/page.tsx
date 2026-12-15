import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AlertIcon, CheckIcon, LockIcon, PlusIcon } from '@/components/Icons';
import { CoordinatorEventList } from '@/components/portal/CoordinatorEventList';
import {
  getCurrentSession,
  listCampuses,
  listCoordinatorEvents,
} from '@/lib/data';
import { canManageEventsRole } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function CoordinatorPage({
  searchParams,
}: {
  searchParams: Promise<{ updated?: string }>;
}) {
  const [params, tCoord, tMe, tCommon, tErrors, session] = await Promise.all([
    searchParams,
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
            className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
          >
            ← {tMe('title')}
          </Link>
        </div>
        <section className="mx-auto max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-sm space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink)]">
            <LockIcon className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">
            {tCoord('title')}
          </h1>
          <p className="text-sm text-[var(--muted)]">
            {session ? tErrors('forbidden') : tErrors('unauthorized')}
          </p>
          <div className="pt-2">
            <Link
              href="/me"
              className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent)] px-6 text-sm font-medium text-[var(--accent-ink)] transition-opacity hover:opacity-90"
            >
              {tMe('title')}
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const [events, allCampuses] = await Promise.all([
    listCoordinatorEvents({ status: 'all' }),
    listCampuses({ includeInactive: false }),
  ]);

  const managedCampuses =
    session.profile.role === 'admin'
      ? allCampuses
      : allCampuses.filter((c) => session.managedCampusIds.includes(c.id));

  return (
    <div className="space-y-8 pb-8">
      <header className="space-y-5 border-b border-[var(--border)] pt-2 pb-8 sm:pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/me"
            className="inline-flex min-h-[38px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--ink)]"
          >
            ← {tMe('title')}
          </Link>

          <Link
            href="/coordinator/new"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 text-xs font-medium text-[var(--accent-ink)] shadow-xs transition-opacity hover:opacity-90"
          >
            <PlusIcon className="h-4 w-4" />
            <span>Post Event &amp; Poster</span>
          </Link>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
              {tCoord('myEvents')} · {String(events.length).padStart(2, '0')}
            </p>
            <h1 className="text-4xl font-semibold tracking-[-0.03em] leading-[1.04] text-[var(--ink)] sm:text-5xl">
              {tCoord('title')}
            </h1>
          </div>
          <p className="max-w-xs text-xs leading-relaxed text-[var(--muted)]">
            {tCoord('subtitle')}
          </p>
        </div>
      </header>

      {params.updated === '1' && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300"
        >
          <CheckIcon className="h-4 w-4 shrink-0" />
          <span>{tCoord('updateSuccess')}</span>
        </div>
      )}

      {managedCampuses.length === 0 ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-5 text-sm text-[var(--ink)]">
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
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
