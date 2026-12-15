import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { LockIcon, PlusIcon } from '@/components/Icons';
import { AdminPanelClient } from '@/components/portal/AdminPanelClient';
import {
  getAppSettings,
  getCurrentSession,
  listAllEventsAdmin,
  listAuditLogs,
  listCampuses,
  listInvites,
  listPendingEvents,
  listProfiles,
  listVisitAssignments,
} from '@/lib/data';
import { getSiteUrl } from '@/lib/site-url';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const [tAdmin, tMe, tNav, tErrors, session] = await Promise.all([
    getTranslations('admin'),
    getTranslations('me'),
    getTranslations('nav'),
    getTranslations('errors'),
    getCurrentSession(),
  ]);

  const isAdmin = Boolean(
    session && session.profile.role === 'admin' && session.profile.is_active,
  );

  if (!isAdmin || !session) {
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
            {tAdmin('title')}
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

  const [
    pendingEvents,
    allEvents,
    visitAssignments,
    profiles,
    invites,
    campuses,
    settings,
    auditLogs,
  ] = await Promise.all([
    listPendingEvents(),
    listAllEventsAdmin(),
    listVisitAssignments(),
    listProfiles(),
    listInvites(),
    listCampuses({ includeInactive: true }),
    getAppSettings(),
    listAuditLogs(100),
  ]);

  const siteUrl = getSiteUrl();

  const kpis = [
    {
      label: tAdmin('tabApprovals'),
      value: String(pendingEvents.length).padStart(2, '0'),
      dot: pendingEvents.length > 0 ? 'bg-amber-500' : 'bg-emerald-500',
    },
    {
      label: tNav('events'),
      value: String(allEvents.length).padStart(2, '0'),
      dot: 'bg-[var(--accent)]',
    },
    {
      label: tAdmin('tabCampuses'),
      value: String(campuses.length).padStart(2, '0'),
      dot: 'bg-[var(--muted)]',
    },
    {
      label: tAdmin('tabUsers'),
      value: String(profiles.length).padStart(2, '0'),
      dot: 'bg-indigo-500',
    },
  ];

  return (
    <div className="space-y-8 pb-8">
      <header className="space-y-6 border-b border-[var(--border)] pt-2 pb-8 sm:pt-6">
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
            Post Event &amp; Poster
          </Link>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
              Jesus Youth · Ernakulam Campus Ministry · {tMe('roleAdmin')}
            </p>
            <h1 className="text-4xl font-semibold tracking-[-0.03em] leading-[1.04] text-[var(--ink)] sm:text-5xl">
              {tAdmin('title')}
            </h1>
          </div>
          <p className="max-w-xs text-xs leading-relaxed text-[var(--muted)]">
            {tAdmin('subtitle')}
          </p>
        </div>

        {/* Compact Live KPI Strip */}
        <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3"
            >
              <div className="flex items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${kpi.dot}`} />
                <span className="truncate text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--muted)]">
                  {kpi.label}
                </span>
              </div>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--ink)] tabular-nums">
                {kpi.value}
              </p>
            </div>
          ))}
        </div>
      </header>

      <AdminPanelClient
        currentUserId={session.id}
        pendingEvents={pendingEvents}
        allEvents={allEvents}
        visitAssignments={visitAssignments}
        profiles={profiles}
        invites={invites}
        campuses={campuses}
        settings={settings}
        auditLogs={auditLogs}
        siteUrl={siteUrl}
      />
    </div>
  );
}
