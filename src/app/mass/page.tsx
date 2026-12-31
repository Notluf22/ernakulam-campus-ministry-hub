// Mass & Prayer: title torn open over a church photo, Mass-times apps (Divine Blizz + Catholic Mass Times), Converge, PrayerBank, three steps, why we link out.
import type { CSSProperties } from 'react';
import { SplitWords, afterWords } from '@/components/motion/SplitWords';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { HalftoneBackdrop } from '@/components/photo/Pieces';
import { RipBand } from '@/components/photo/RipBand';
import { ConvergeCard } from '@/components/public/ConvergeCard';
import { DivineBlissCard } from '@/components/public/DivineBlissCard';
import { PHOTOS } from '@/lib/photos';

export const metadata: Metadata = {
  title: 'Mass & Prayer',
  description:
    'Find nearby Catholic Holy Mass timings via Divine Blizz (Android) or Catholic Mass Times (iOS), track your spiritual journey on Jesus Youth Converge, and share prayer intentions on PrayerBank.',
};

export default async function MassAndPrayerPage() {
  const tMass = await getTranslations('mass');
  const steps = [tMass('step1'), tMass('step2'), tMass('step3')];

  return (
    <div>
      <div className="bleed -mt-6">
        <RipBand
          spot={PHOTOS.mass.church}
          label={tMass('title')}
          height={620}
          topHeight={320}
          bottomHeight={200}
          mobileHeight={430}
          mobileTopHeight={124}
          mobileBottomHeight={140}
          seed={11}
          top={
            <h1 className="display text-[clamp(48px,12vw,184px)] sm:text-[clamp(64px,11.5vw,184px)]">
              <SplitWords text={tMass('title')} start={60} step={70} />
              <span
                className="in inline-block text-[var(--red)]"
                style={{ '--d': `${afterWords(tMass('title'), 60, 70) + 150}ms` } as CSSProperties}
              >
                .
              </span>
            </h1>
          }
          bottom={
            <p className="ml-auto max-w-[44ch] text-[15px] leading-snug text-[var(--ink)] sm:text-lg sm:leading-relaxed">
              {tMass('intro')}
            </p>
          }
          note={
            <p
              aria-hidden="true"
              className="hand m-0 rounded-sm bg-black/45 px-2.5 py-0.5 text-[26px] !text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.92)] backdrop-blur-[2px] sm:text-[32px]"
            >
              {tMass('ripNote')}
            </p>
          }
        />
      </div>

      {/* Mass timings hero band: Divine Blizz (Android) + Catholic Mass Times (iOS) */}
      <section className="mt-10 sm:mt-12">
        <DivineBlissCard />
      </section>

      {/* Companion prayer & spiritual journey apps: Jesus Youth Converge + PrayerBank */}
      <section className="grid border-b border-[var(--border)] lg:grid-cols-2">
        <ConvergeCard />
        <article className="flex min-w-0 flex-col gap-4 border-t-4 border-t-[var(--teal)] py-8 sm:py-10 lg:border-l lg:border-l-[var(--border)] lg:pl-12">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-[var(--teal)]/30 bg-[var(--teal-soft)] px-3 py-1 text-xs font-bold text-[var(--teal)] sm:text-sm">
              <span>{'//'}</span>
              <span>{tMass('bankKicker')}</span>
            </p>
          </div>
          <h2 className="display text-[clamp(44px,4.8vw,72px)]">PrayerBank</h2>
          <p className="max-w-[46ch] text-[17px] leading-relaxed text-[var(--muted)]">
            {tMass('bankBody')}
          </p>
          <div className="mt-2">
            <a
              href="https://prayerbank.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost"
            >
              {tMass('openPrayerBank')}
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </article>
      </section>

      <section className="grid gap-12 py-20 sm:py-28 lg:grid-cols-[1fr_2fr]">
        <h2 className="display reveal text-[clamp(44px,5vw,76px)]">{tMass('howItWorksTitle')}</h2>
        <div>
          <ol className="m-0 list-none border-t border-[var(--ink)] p-0">
            {steps.map((step, i) => (
              <li key={i} className="flex items-baseline gap-7 border-b border-[var(--border)] py-6">
                <span aria-hidden="true" className="display w-12 shrink-0 text-[56px] text-[var(--red)]">
                  {i + 1}
                </span>
                <p className="m-0 text-lg leading-relaxed">{step}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-[15px] leading-relaxed text-[var(--muted)]">{tMass('dailyReadingTip')}</p>
        </div>
      </section>

      <div className="bleed">
        <HalftoneBackdrop spot={PHOTOS.mass.altar}>
          <div className="mx-auto flex max-w-6xl flex-wrap items-end gap-12">
            <div className="min-w-0 flex-[999_1_560px]">
              <h2 className="text-[15px] font-semibold text-[var(--film-muted)]">{tMass('noteTitle')}</h2>
              <p className="slab reveal mt-6 text-[clamp(28px,3.8vw,56px)] leading-[1.12]">
                &ldquo;{tMass('noteQuote')}&rdquo;
              </p>
            </div>
            <div className="flex flex-[1_1_280px] flex-col items-start gap-4">
              <h3 className="display text-[34px]">{tMass('prayerIntentionsTitle')}</h3>
              <p className="leading-relaxed text-[var(--film-muted)]">{tMass('prayerIntentionsBody')}</p>
              <Link href="/campuses" className="btn btn-light">
                {tMass('prayWithUs')}
              </Link>
            </div>
          </div>
        </HalftoneBackdrop>
      </div>
    </div>
  );
}
