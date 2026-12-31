// Campuses: headline beside three taped instant prints, then the searchable directory.
import { SplitWords, afterWords } from '@/components/motion/SplitWords';
import { Suspense, type CSSProperties } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import {
  getCurrentSession,
  listCampuses,
  listCctMembers,
  listCoreTeamEvents,
  listPublicEvents,
} from '@/lib/data';
import { isActiveTeamRole, type Campus } from '@/lib/types';
import { CampusesDirectoryClient } from '@/components/public/CampusesDirectoryClient';
import { Polaroid } from '@/components/photo/Pieces';
import { PHOTOS } from '@/lib/photos';

const PRINTS: { style: CSSProperties; rotate: number }[] = [
  { style: { left: 0, top: 40 }, rotate: -6 },
  { style: { left: '27%', top: 0, zIndex: 2 }, rotate: 3 },
  { style: { right: 0, top: 120 }, rotate: -2 },
];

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
      <div className="animate-pulse space-y-4 pb-6">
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
            className="animate-pulse overflow-hidden border border-[var(--border)] bg-[var(--surface)]"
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
  const [session, campuses, upcomingPublic, rawUpcomingCore, rawCctMembers] = await Promise.all([
    getCurrentSession(),
    listCampuses(),
    listPublicEvents({ dateRange: 'upcoming' }),
    listCoreTeamEvents({ dateRange: 'upcoming' }),
    listCctMembers(),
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
      cctMembers={isTeamMember ? rawCctMembers : []}
    />
  );
}

export default async function CampusesPage() {
  const [tCampuses, campuses] = await Promise.all([getTranslations('campuses'), listCampuses()]);

  // Load sequence: the count rises word by word while the three prints are dealt onto the paper.
  const heroCount = tCampuses('heroCount', { count: campuses.length });
  const tailStart = afterWords(heroCount, 60);
  const at = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

  return (
    <div className="space-y-8 sm:space-y-10">
      <header className="grid items-center gap-4 pt-3 pb-2 sm:pt-12 sm:pb-4 lg:grid-cols-[1.15fr_1fr] lg:gap-10">
        <div className="min-w-0">
          <h1 className="display text-[clamp(44px,11vw,136px)] sm:text-[clamp(56px,8.6vw,136px)]">
            <SplitWords text={heroCount} start={60} />
            <span className="in inline-block text-[var(--red)]" style={at(tailStart)}>.</span>
            <br />
            <SplitWords text={tCampuses('heroTail')} start={tailStart} />
          </h1>
          <p className="in mt-4 max-w-[42ch] text-base leading-relaxed text-[var(--muted)] sm:mt-7 sm:text-lg" style={at(tailStart + 200)}>
            {tCampuses('heroIntro')}
          </p>
        </div>
        <div
          role="group"
          aria-label={tCampuses('printsLabel')}
          className="relative h-[265px] min-w-0 overflow-hidden sm:h-[470px] sm:overflow-visible"
        >
          <div className="relative h-[430px] w-full origin-top-left max-sm:w-[166.6%] max-sm:scale-[0.6] sm:h-full">
            {PHOTOS.campuses.map((spot, i) => (
              <Polaroid
                key={spot.label}
                spot={spot}
                caption={tCampuses(`prints.${i}`)}
                rotate={PRINTS[i].rotate}
                className="hero-drop"
                style={{ ...PRINTS[i].style, ...at(250 + i * 140) }}
              />
            ))}
          </div>
        </div>
      </header>

      <Suspense fallback={<CampusesDirectorySkeleton />}>
        <CampusesDirectoryLoader />
      </Suspense>
    </div>
  );
}
