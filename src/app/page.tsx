// Home: hero collage, ticker, the rip, quote, a preview of the next stops, gatherings, campus prayer, contact sheet.
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { loadPublicFeed } from '@/lib/public-feed';
import { PHOTOS } from '@/lib/photos';
import { LockIcon } from '@/components/Icons';
import { ContactSheet } from '@/components/photo/ContactSheet';
import { HalftoneBackdrop, PhotoStrip } from '@/components/photo/Pieces';
import { RipBand } from '@/components/photo/RipBand';
import { Stamp } from '@/components/photo/Stamp';
import { TornPhoto } from '@/components/photo/TornPhoto';
import { SplitWords, afterWords } from '@/components/motion/SplitWords';
import { EventTicker } from '@/components/public/EventTicker';
import { MyCampusPin } from '@/components/public/MyCampusPin';
import { UpcomingPreview } from '@/components/public/UpcomingPreview';

export const dynamic = 'force-dynamic';

const GATHERING_STEPS = ['praise', 'worship', 'scripture', 'fellowship'] as const;
const STEP_ACCENTS = [
  'text-[var(--red)]',
  'text-[var(--gold)]',
  'text-[var(--teal)]',
  'text-[var(--red)]',
] as const;

export default async function HomePage() {
  const [tLanding, feed] = await Promise.all([
    getTranslations('landing'),
    loadPublicFeed(),
  ]);
  const { isTeamMember, campuses, upcoming: upcomingPublic } = feed;
  const countLabel = String(upcomingPublic.length).padStart(2, '0');
  const ripText = 'display text-[clamp(36px,9vw,128px)] sm:text-[clamp(56px,8vw,128px)]';
  // Load sequence: words rise, then the copy, while the print drops, the stamp lands and the note is written.
  const headline = tLanding('headline');
  const wordsDone = afterWords(headline, 80);
  const at = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

  return (
    <div className="space-y-0">
      {/* Hero: headline beside a torn-out photo and a spinning stamp, on a subtle warm atmospheric glow */}
      <div className="bleed -mt-4 sm:-mt-6" style={{ backgroundImage: 'var(--hero-glow)' }}>
        <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-8 sm:pt-6 lg:px-10">
          <header className="grid items-center gap-6 pt-3 pb-8 sm:pt-12 lg:grid-cols-[1.1fr_1fr] lg:gap-10 lg:pb-20">
            <div className="min-w-0">
              <p
                className="in flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-semibold tracking-[0.01em] text-[var(--muted)] sm:text-[15px]"
                style={at(0)}
              >
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[var(--red)]" />
                <span className="text-[var(--ink)]">{tLanding('kicker')}</span>
                <span aria-hidden="true" className="text-[var(--red)]">
                  {'//'}
                </span>
                <span>{tLanding('campusCount', { count: campuses.length })}</span>
              </p>
              <h1 className="display mt-5 text-[clamp(44px,11vw,128px)] leading-[0.94] sm:mt-7 sm:text-[clamp(56px,8.4vw,128px)]">
                <SplitWords text={headline} start={80} />
                <span className="in inline-block text-[var(--red)]" style={at(wordsDone + 200)}>.</span>
              </h1>
              <p className="in mt-4 max-w-[40ch] text-base leading-relaxed text-[var(--muted)] sm:mt-8 sm:text-lg" style={at(wordsDone)}>
                {tLanding('intro')}
              </p>
              <div className="in mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 sm:mt-7 sm:gap-x-7" style={at(wordsDone + 90)}>
                <a href="#events" className="btn-brand">
                  {tLanding('ctaEvents')}
                  <span className="opacity-85">({countLabel})</span>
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
            <div className="relative h-[270px] min-w-0 sm:h-[520px] lg:h-[560px]">
              <div className="hero-drop absolute inset-0" style={at(150)}>
                <TornPhoto
                  spot={PHOTOS.home.hero}
                  seed={7}
                  rotate={2.5}
                  priority
                  style={{ top: 18, right: 0, width: '92%', aspectRatio: '16 / 10' }}
                />
              </div>
              <div
                className="hero-slap pointer-events-none absolute inset-0 max-sm:origin-bottom-left max-sm:scale-[0.65]"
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
                className="hand hero-write absolute right-2 bottom-2 m-0 -rotate-6 text-[24px] sm:bottom-4 sm:text-[34px]"
                style={at(1250)}
              >
                {tLanding('heroNote')}
              </p>
            </div>
          </header>
        </div>
      </div>

      <EventTicker events={upcomingPublic} />

      <div className="bleed">
        <RipBand
          spot={PHOTOS.home.rip}
          label={`${tLanding('ripTop')}. ${tLanding('ripBottom')}.`}
          height={790}
          topHeight={260}
          bottomHeight={250}
          mobileHeight={320}
          mobileTopHeight={68}
          mobileBottomHeight={68}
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

      <section className="flex flex-wrap items-end gap-4 py-10 sm:gap-8 sm:py-28">
        <p className="slab reveal m-0 flex-[999_1_560px] text-[clamp(28px,6.2vw,80px)] leading-[1.04] text-balance">
          {tLanding('quote')}
        </p>
        <p className="m-0 flex-[1_1_240px] leading-relaxed text-[var(--muted)]">
          {tLanding('quoteNote')}
        </p>
      </section>

      {/* Pin My Campus (zero-login localStorage) + Next stops preview */}
      <MyCampusPin campuses={campuses} upcoming={upcomingPublic} />
      <UpcomingPreview upcoming={upcomingPublic} />

      {/* What happens at a gathering, beside a photo-booth strip */}
      <section className="flex flex-wrap items-center gap-8 pb-12 sm:gap-14 sm:pb-32">
        <PhotoStrip spots={PHOTOS.home.strip} caption={tLanding('stripCaption')} className="drift" />
        <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-5 sm:gap-8">
          <h2 className="display reveal text-[clamp(36px,5vw,72px)]">{tLanding('gatheringsTitle')}</h2>
          <ol className="m-0 list-none space-y-4 p-0 sm:space-y-7">
            {GATHERING_STEPS.map((key, i) => (
              <li key={key} className="flex items-baseline gap-4 sm:gap-5">
                <span
                  aria-hidden="true"
                  className={`hand w-7 shrink-0 text-[34px] sm:w-8 sm:text-[42px] ${STEP_ACCENTS[i]}`}
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="display text-[26px] sm:text-[30px]">{tLanding(`gatherings.${key}.title`)}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--muted)] sm:mt-2 sm:text-base">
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
            className="mx-auto flex max-w-6xl flex-wrap items-end gap-6 sm:gap-12"
          >
            <div className="min-w-0 flex-[999_1_560px]">
              <h2
                id="campus-prayer-heading"
                className="text-[15px] font-semibold text-[var(--film-muted)]"
              >
                {tLanding('prayerHeading')} <span className="text-[var(--red-on-film)]">{'//'}</span>{' '}
                {tLanding('prayerHeadingTail')}
              </h2>
              <blockquote className="slab reveal mt-4 text-[clamp(22px,3.4vw,48px)] leading-[1.15] text-pretty sm:mt-6">
                &ldquo;{tLanding('prayerBody')}&rdquo;
              </blockquote>
              <p className="mt-4 text-[var(--film-muted)] sm:mt-6">{tLanding('prayerClosing')}</p>
            </div>
            <div className="flex flex-[1_1_260px] flex-col items-start gap-3 sm:gap-4">
              <p className="display text-[30px] leading-none sm:text-[38px]">{tLanding('prayerAsk')}</p>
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
          labels={{
            tapHint: tLanding('tapPhotoHint'),
            close: tLanding('closePhoto'),
            prev: tLanding('prevPhoto'),
            next: tLanding('nextPhoto'),
          }}
        />
      </div>

      <section className="py-8 sm:py-20">
        <Link
          href="/mass"
          className="group flex flex-wrap items-center justify-between gap-5 border-y border-[var(--ink)] px-3 py-6 transition-colors hover:bg-[var(--gold-soft)]/60"
        >
          <span className="display text-[clamp(30px,4vw,56px)] leading-none">{tLanding('massLink')}</span>
          <span className="flex items-center gap-3 font-bold transition-colors group-hover:text-[var(--red)]">
            {tLanding('massLinkTail')}{' '}
            <span
              aria-hidden="true"
              className="text-[var(--gold)] transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[var(--red)]"
            >
              →
            </span>
          </span>
        </Link>
      </section>
    </div>
  );
}
