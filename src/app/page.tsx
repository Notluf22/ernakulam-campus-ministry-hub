import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import {
  getCurrentSession,
  listCampuses,
  listCoreTeamEvents,
  listPublicEvents,
} from '@/lib/data';
import { getTodayIST } from '@/lib/dates';
import { isActiveTeamRole, type Campus, type EventWithCampus } from '@/lib/types';
import { LockIcon } from '@/components/Icons';
import { EventsFeedClient } from '@/components/public/EventsFeedClient';

export const dynamic = 'force-dynamic';

function stripPrivateCampus(c: Campus): Campus {
  return {
    ...c,
    core_meeting_day: null,
    core_meeting_time: null,
    contact_phone: null,
    cct_responsible: null,
  };
}

export default async function HomePage() {
  // Single parallel batch — zero server waterfalls & zero duplicate event queries
  const [
    tLanding,
    tEvents,
    session,
    campuses,
    publicEvents,
    rawCoreTeamEvents,
  ] = await Promise.all([
    getTranslations('landing'),
    getTranslations('events'),
    getCurrentSession(),
    listCampuses(),
    listPublicEvents(),
    listCoreTeamEvents(),
  ]);

  const isTeamMember = Boolean(
    session && isActiveTeamRole(session.profile.role, session.profile.is_active),
  );

  // Public feed strictly showcases public Gatherings & Celebrations;
  // private Core Team meetings live cleanly in /core-team!
  const safePublicEvents: EventWithCampus[] = isTeamMember
    ? publicEvents
    : publicEvents.map((ev) => ({
        ...ev,
        campus: ev.campus ? stripPrivateCampus(ev.campus) : null,
      }));

  const safeCampuses: Campus[] = isTeamMember
    ? campuses
    : campuses.map(stripPrivateCampus);

  const todayIst = getTodayIST();
  const upcomingPublicCount = publicEvents.filter(
    (e) => e.event_date >= todayIst && e.status === 'approved',
  ).length;
  const upcomingCoreTeamCount = isTeamMember
    ? rawCoreTeamEvents.filter(
        (e) => e.event_date >= todayIst && e.status === 'approved',
      ).length
    : 0;
  const countLabel = String(upcomingPublicCount).padStart(2, '0');

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* Serene Landing Hero + Campus Prayer Sanctuary */}
      <header className="editorial-in space-y-8 border-b border-[var(--border)] pt-6 pb-10 sm:pt-12 sm:pb-14">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase shadow-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" />
            <span>{tLanding('badge')}</span>
          </div>

          <h1 className="max-w-4xl text-4xl leading-[1.06] font-semibold tracking-[-0.035em] text-[var(--ink)] sm:text-6xl">
            {tLanding('heroTitle')}
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-[var(--muted)] sm:text-lg">
            {tLanding('heroSubtitle')}
          </p>
        </div>

        {/* Featured Campus Prayer Card */}
        <section
          aria-labelledby="campus-prayer-heading"
          className="rounded-2xl border border-[var(--border)] border-l-4 border-l-[var(--accent)] bg-[var(--surface)] p-6 shadow-sm sm:p-8"
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/jy-logo.png"
                alt="Jesus Youth"
                width={32}
                height={32}
                className="h-8 w-8 object-contain dark:invert"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              <p
                id="campus-prayer-heading"
                className="text-xs font-semibold tracking-[0.16em] text-[var(--muted)] uppercase"
              >
                {tLanding('prayerHeading')}
              </p>

              <blockquote className="text-lg leading-relaxed font-normal text-[var(--ink)] sm:text-xl sm:leading-relaxed">
                &ldquo;{tLanding('prayerBody')}&rdquo;
              </blockquote>

              <p className="pt-1 text-base font-medium italic text-[var(--muted)]">
                {tLanding('prayerClosing')}
              </p>

              <div className="mt-5 flex flex-col gap-3 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-[var(--muted)]">
                  Need prayers or want to intercede for someone?
                </p>
                <a
                  href="https://prayerbank.vercel.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-xs font-semibold text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] active:scale-[0.98] sm:self-auto"
                >
                  <span>Open PrayerBank</span>
                  <span
                    className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  >
                    ↗
                  </span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Action Pills Row */}
        <div className="flex flex-wrap items-center gap-3">
          <a
            href="#events"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-[var(--accent-ink)] transition-opacity hover:opacity-90"
          >
            <span>{tLanding('ctaEvents')}</span>
            <span className="text-xs opacity-80" aria-hidden="true">
              ({countLabel})
            </span>
          </a>

          <Link
            href="/campuses"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]"
          >
            <span>{tLanding('ctaCampuses')}</span>
            <span aria-hidden="true">↗</span>
          </Link>

          <Link
            href="/mass"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]"
          >
            <span>{tLanding('ctaMass')} · Divine Blizz</span>
            <span aria-hidden="true">↗</span>
          </Link>

          {isTeamMember && (
            <Link
              href="/core-team"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/70 px-5 py-3 text-sm font-medium text-indigo-800 transition-colors hover:border-indigo-500 hover:bg-indigo-100 dark:border-indigo-900/70 dark:bg-indigo-950/40 dark:text-indigo-200 dark:hover:border-indigo-400"
            >
              <LockIcon className="h-3.5 w-3.5" />
              <span>{tLanding('coreTeamLink')}</span>
            </Link>
          )}
        </div>
      </header>

      {/* Public Gatherings & Celebrations Feed */}
      <section id="events" className="scroll-mt-24 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
              Public Feed · Ernakulam
            </p>
            <h2 className="text-2xl font-semibold tracking-[-0.025em] text-[var(--ink)] sm:text-3xl">
              {tEvents('title')}
            </h2>
          </div>

          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink)]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" />
            <span>
              {countLabel} {tEvents('upcoming')}
            </span>
          </span>
        </div>

        <EventsFeedClient
          events={safePublicEvents}
          campuses={safeCampuses}
          todayIst={todayIst}
          isTeamMember={isTeamMember}
          coreTeamCount={upcomingCoreTeamCount}
        />
      </section>
    </div>
  );
}
