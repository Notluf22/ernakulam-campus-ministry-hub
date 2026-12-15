import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import {
  getCurrentSession,
  listCampuses,
  listCoreTeamEvents,
  listPublicEvents,
} from '@/lib/data';
import { isActiveTeamRole, type Campus } from '@/lib/types';
import { CampusesDirectoryClient } from '@/components/public/CampusesDirectoryClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Ernakulam Campuses',
  description:
    'Active Jesus Youth fellowships, weekly prayer gathering schedules, and locations across Ernakulam colleges.',
};

function sanitizeCampusForPublic(campus: Campus): Campus {
  return {
    ...campus,
    core_meeting_day: null,
    core_meeting_time: null,
    contact_phone: null,
    cct_responsible: null,
  };
}

function CampusesDirectorySkeleton() {
  return (
    <div className="space-y-8" role="status" aria-busy="true">
      <div className="animate-pulse space-y-4 border-b border-[var(--border)] pb-6">
        <div className="flex gap-2 overflow-hidden">
          <div className="h-11 w-36 shrink-0 rounded-full bg-[var(--surface-muted)]" />
          <div className="h-11 w-44 shrink-0 rounded-full bg-[var(--surface-muted)]/70" />
          <div className="h-11 w-32 shrink-0 rounded-full bg-[var(--surface-muted)]/70" />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
          <div className="h-11 w-48 rounded-full bg-[var(--surface-muted)]/70" />
          <div className="h-11 w-full rounded-full bg-[var(--surface-muted)]/70 sm:max-w-xs" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="animate-pulse overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm"
            aria-hidden="true"
          >
            <div className="space-y-4 p-5 sm:p-6">
              <div className="flex items-start justify-between">
                <div className="space-y-2">
                  <div className="h-6 w-24 rounded bg-[var(--surface-muted)]" />
                  <div className="h-3 w-28 rounded bg-[var(--surface-muted)]/70" />
                </div>
                <div className="h-9 w-9 rounded-full bg-[var(--surface-muted)]" />
              </div>
              <div className="h-5 w-4/5 rounded bg-[var(--surface-muted)]" />
              <div className="space-y-2 border-t border-[var(--border)] pt-3.5">
                <div className="h-3.5 w-full rounded bg-[var(--surface-muted)]/70" />
                <div className="h-3.5 w-2/3 rounded bg-[var(--surface-muted)]/70" />
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-[var(--border)] px-5 py-3 sm:px-6">
              <div className="h-4 w-24 rounded bg-[var(--surface-muted)]/70" />
              <div className="h-8 w-28 rounded-full bg-[var(--surface-muted)]/70" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

async function CampusesDirectoryLoader() {
  const [session, campuses, upcomingPublic, rawUpcomingCore] = await Promise.all([
    getCurrentSession(),
    listCampuses(),
    listPublicEvents({ dateRange: 'upcoming' }),
    listCoreTeamEvents({ dateRange: 'upcoming' }),
  ]);

  const isTeamMember = Boolean(
    session && isActiveTeamRole(session.profile.role, session.profile.is_active),
  );

  const upcomingCore = isTeamMember ? rawUpcomingCore : [];

  const upcomingCounts: Record<string, number> = {};
  for (const ev of [...upcomingPublic, ...upcomingCore]) {
    if (ev.status !== 'approved') continue;
    upcomingCounts[ev.campus_id] = (upcomingCounts[ev.campus_id] ?? 0) + 1;
  }

  const safeCampuses: Campus[] = isTeamMember
    ? campuses
    : campuses.map(sanitizeCampusForPublic);

  return (
    <CampusesDirectoryClient
      campuses={safeCampuses}
      upcomingCounts={upcomingCounts}
      isTeamMember={isTeamMember}
    />
  );
}

export default async function CampusesPage() {
  const tCampuses = await getTranslations('campuses');

  return (
    <div className="space-y-8 sm:space-y-10">
      <header className="editorial-in border-b border-[var(--border)] pt-6 pb-8 sm:pt-12 sm:pb-12">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
              {tCampuses('activeCampuses')} · Ernakulam
            </p>
            <h1 className="text-4xl leading-[0.98] font-semibold tracking-[-0.035em] text-[var(--ink)] sm:text-6xl">
              Campuses
            </h1>
          </div>

          <p className="max-w-sm text-[15px] leading-relaxed text-[var(--muted)] sm:text-base lg:text-right">
            {tCampuses('subtitle')}
          </p>
        </div>
      </header>

      <Suspense fallback={<CampusesDirectorySkeleton />}>
        <CampusesDirectoryLoader />
      </Suspense>
    </div>
  );
}
