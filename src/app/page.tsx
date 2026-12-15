// Home: hero collage, ticker, the rip, quote, the public events feed, gatherings, campus prayer, contact sheet.
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import {
  getCurrentSession,
  listCampuses,
  listCoreTeamEvents,
  listPublicEvents,
} from '@/lib/data';
import { getTodayIST } from '@/lib/dates';
import { PHOTOS } from '@/lib/photos';
import { isActiveTeamRole, type Campus, type EventWithCampus } from '@/lib/types';
import { LockIcon } from '@/components/Icons';
import { ContactSheet } from '@/components/photo/ContactSheet';
import { HalftoneBackdrop, PhotoStrip } from '@/components/photo/Pieces';
import { RipBand } from '@/components/photo/RipBand';
import { Stamp } from '@/components/photo/Stamp';
import { TornPhoto } from '@/components/photo/TornPhoto';
import { SplitWords, afterWords } from '@/components/motion/SplitWords';
import { EventTicker } from '@/components/public/EventTicker';
import { EventsFeedClient } from '@/components/public/EventsFeedClient';

export const dynamic = 'force-dynamic';

const GATHERING_STEPS = ['praise', 'worship', 'scripture', 'fellowship'] as const;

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
  const [tLanding, tEvents, session, campuses, publicEvents, rawCoreTeamEvents] =
    await Promise.all([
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

  const safeCampuses: Campus[] = isTeamMember ? campuses : campuses.map(stripPrivateCampus);

  const todayIst = getTodayIST();
  const upcomingPublic = safePublicEvents.filter(
    (e) => e.event_date >= todayIst && e.status === 'approved',
  );
  const upcomingCoreTeamCount = isTeamMember
    ? rawCoreTeamEvents.filter((e) => e.event_date >= todayIst && e.status === 'approved').length
    : 0;
  const countLabel = String(upcomingPublic.length).padStart(2, '0');
  const ripText = 'display text-[clamp(56px,8vw,128px)]';
  // Load sequence: words rise, then the copy, while the print drops, the stamp lands and the note is written.
  const headline = tLanding('headline');
  const wordsDone = afterWords(headline, 80);
  const at = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

  return (
    <div className="space-y-0">
      {/* Hero: headline beside a torn-out photo and a spinning stamp */}
      <header className="grid items-center gap-10 pt-6 pb-14 sm:pt-12 lg:grid-cols-[1.1fr_1fr] lg:pb-20">
        <div className="min-w-0">
          <p className="in text-[15px] font-semibold text-[var(--muted)]" style={at(0)}>
            {tLanding('kicker')} <span className="text-[var(--red)]">{'//'}</span>{' '}
            {tLanding('campusCount', { count: campuses.length })}
          </p>
          <h1 className="display mt-6 text-[clamp(56px,8.4vw,128px)]">
            <SplitWords text={headline} start={80} />
            <span className="in inline-block text-[var(--red)]" style={at(wordsDone + 200)}>.</span>
          </h1>
          <p className="in mt-8 max-w-[40ch] text-lg leading-relaxed text-[var(--muted)]" style={at(wordsDone)}>
            {tLanding('intro')}
          </p>
          <div className="in mt-7 flex flex-wrap items-center gap-x-7 gap-y-3" style={at(wordsDone + 90)}>
            <a href="#events" className="btn">
              {tLanding('ctaEvents')}
              <span className="opacity-70">({countLabel})</span>
            </a>
            <Link href="/campuses" className="link">
              {tLanding('ctaCampuses')}
            </Link>
            {isTeamMember && (
              <Link href="/core-team" className="link">
                <LockIcon className="h-3.5 w-3.5" />
                {tLanding('coreTeamLink')}
              </Link>
            )}
          </div>
        </div>
        <div className="relative h-[440px] min-w-0 sm:h-[560px]">
          <div className="hero-drop absolute inset-0" style={at(150)}>
            <TornPhoto
              spot={PHOTOS.home.hero}
              seed={7}
              rotate={2.5}
              priority
              style={{ top: 16, right: 0, width: '88%', height: '78%' }}
            />
          </div>
          <div
            className="hero-slap pointer-events-none absolute inset-0"
            style={{ ...at(750), '--origin': '95px calc(100% - 95px)' } as CSSProperties}
          >
            <Stamp
              spot={PHOTOS.home.selfie}
              ring={tLanding('stampRing')}
              size={190}
              style={{ left: 0, bottom: 0 }}
            />
          </div>
          <p
            aria-hidden="true"
            className="hand hero-write absolute right-2 bottom-4 m-0 -rotate-6 text-[30px] sm:text-[34px]"
            style={at(1250)}
          >
            {tLanding('heroNote')}
          </p>
        </div>
      </header>

      <EventTicker events={upcomingPublic} />

      <div className="bleed">
        <RipBand
          spot={PHOTOS.home.rip}
          label={`${tLanding('ripTop')}. ${tLanding('ripBottom')}.`}
          height={640}
          topHeight={260}
          bottomHeight={250}
          top={
            <p className={ripText}>
              {tLanding('ripTop')}
              <span className="text-[var(--red)]">.</span>
            </p>
          }
          bottom={
            <p className={`${ripText} text-right`}>
              {tLanding('ripBottom')}
              <span className="text-[var(--red)]">.</span>
            </p>
          }
        />
      </div>

      <section className="flex flex-wrap items-end gap-8 py-20 sm:py-32">
        <p className="slab reveal m-0 flex-[999_1_560px] text-[clamp(34px,5.2vw,80px)] leading-[1.04] text-balance">
          {tLanding('quote')}
        </p>
        <p className="m-0 flex-[1_1_240px] leading-relaxed text-[var(--muted)]">
          {tLanding('quoteNote')}
        </p>
      </section>

      {/* Public Gatherings & Celebrations Feed */}
      <section id="events" className="scroll-mt-24 space-y-6 pb-24">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--ink)] pb-5">
          <h2 className="display reveal text-[clamp(44px,6vw,88px)]">{tEvents('title')}</h2>
          <p className="text-[15px] font-semibold text-[var(--muted)]">
            <span className="text-[var(--red)]">{'//'}</span> {countLabel} {tEvents('upcoming')}
          </p>
        </div>

        <EventsFeedClient
          events={safePublicEvents}
          campuses={safeCampuses}
          todayIst={todayIst}
          isTeamMember={isTeamMember}
          coreTeamCount={upcomingCoreTeamCount}
        />
      </section>

      {/* What happens at a gathering, beside a photo-booth strip */}
      <section className="flex flex-wrap items-center gap-14 pb-24 sm:pb-32">
        <PhotoStrip spots={PHOTOS.home.strip} caption={tLanding('stripCaption')} className="drift" />
        <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-8">
          <h2 className="display reveal text-[clamp(40px,5vw,72px)]">{tLanding('gatheringsTitle')}</h2>
          <ol className="m-0 list-none space-y-7 p-0">
            {GATHERING_STEPS.map((key, i) => (
              <li key={key} className="flex items-baseline gap-5">
                <span aria-hidden="true" className="hand w-8 shrink-0 text-[42px]">
                  {i + 1}
                </span>
                <div>
                  <h3 className="display text-[30px]">{tLanding(`gatherings.${key}.title`)}</h3>
                  <p className="mt-2 leading-relaxed text-[var(--muted)]">
                    {tLanding(`gatherings.${key}.body`)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Campus prayer over a dark halftone photo */}
      <div className="bleed">
        <HalftoneBackdrop spot={PHOTOS.home.prayer}>
          <section
            aria-labelledby="campus-prayer-heading"
            className="mx-auto flex max-w-6xl flex-wrap items-end gap-12"
          >
            <div className="min-w-0 flex-[999_1_560px]">
              <h2
                id="campus-prayer-heading"
                className="text-[15px] font-semibold text-[var(--film-muted)]"
              >
                {tLanding('prayerHeading')} <span className="text-[var(--red-on-film)]">{'//'}</span>{' '}
                {tLanding('prayerHeadingTail')}
              </h2>
              <blockquote className="slab reveal mt-6 text-[clamp(26px,3.4vw,48px)] leading-[1.15] text-pretty">
                &ldquo;{tLanding('prayerBody')}&rdquo;
              </blockquote>
              <p className="mt-6 text-[var(--film-muted)]">{tLanding('prayerClosing')}</p>
            </div>
            <div className="flex flex-[1_1_260px] flex-col items-start gap-4">
              <p className="display text-[38px] leading-none">{tLanding('prayerAsk')}</p>
              <a
                href="https://prayerbank.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-light"
              >
                {tLanding('openPrayerBank')}
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </section>
        </HalftoneBackdrop>
      </div>

      <div className="bleed">
        <ContactSheet
          spots={PHOTOS.home.frames}
          title={
            <>
              {tLanding('framesTitle')}
              <span className="text-[var(--red-on-film)]">,</span> {tLanding('framesTitleTail')}
            </>
          }
          note={tLanding('framesNote')}
        />
      </div>

      <section className="py-16 sm:py-24">
        <Link
          href="/mass"
          className="flex flex-wrap items-center justify-between gap-5 border-y border-[var(--ink)] px-3 py-6 transition-colors hover:bg-[var(--surface-muted)]"
        >
          <span className="display text-[clamp(30px,4vw,56px)] leading-none">{tLanding('massLink')}</span>
          <span className="flex items-center gap-3 font-bold">
            {tLanding('massLinkTail')} <span aria-hidden="true">→</span>
          </span>
        </Link>
      </section>
    </div>
  );
}
