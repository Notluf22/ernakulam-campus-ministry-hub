import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { SparkPrayerIcon } from '@/components/Icons';
import { DivineBlissCard } from '@/components/public/DivineBlissCard';

export const metadata: Metadata = {
  title: 'Mass & Prayer',
  description:
    'Find nearby Catholic Holy Mass timings via Divine Blizz and share prayer intentions on PrayerBank across Ernakulam campuses.',
};

export default async function MassAndPrayerPage() {
  const [tMass, tNav] = await Promise.all([
    getTranslations('mass'),
    getTranslations('nav'),
  ]);

  const steps = [tMass('step1'), tMass('step2'), tMass('step3')];

  return (
    <div className="space-y-8 sm:space-y-12">
      {/* Serene Editorial Hero */}
      <header className="editorial-in border-b border-[var(--border)] pt-6 pb-8 sm:pt-12 sm:pb-12">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
              Divine Blizz · Ernakulam
            </p>
            <h1 className="text-4xl leading-[0.98] font-semibold tracking-[-0.035em] text-[var(--ink)] sm:text-6xl">
              {tMass('title')}
            </h1>
          </div>

          <p className="max-w-sm text-[15px] leading-relaxed text-[var(--muted)] sm:text-base lg:text-right">
            {tMass('subtitle')}
          </p>
        </div>
      </header>

      {/* Divine Blizz Smart Deep-Link Card (NO custom Mass timings directory!) */}
      <DivineBlissCard />

      {/* PrayerBank Intercession & Intentions Card */}
      <section className="editorial-in rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.14em] text-[var(--ink)] uppercase">
              <SparkPrayerIcon className="h-3.5 w-3.5" />
              <span>Intercession &amp; Intentions</span>
            </div>

            <h2 className="text-2xl leading-tight font-semibold tracking-[-0.025em] text-[var(--ink)] sm:text-4xl">
              PrayerBank
            </h2>

            <p className="text-[15px] leading-relaxed text-[var(--muted)] sm:text-base">
              Share prayer requests, intercede for fellow students, and lift up campus intentions together.
            </p>
          </div>

          <div className="w-full lg:w-auto lg:min-w-[290px]">
            <a
              href="https://prayerbank.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex min-h-[54px] w-full items-center justify-between gap-4 rounded-full bg-[var(--accent)] px-6 py-3.5 text-sm font-semibold text-[var(--accent-ink)] transition-all duration-200 hover:opacity-90 active:scale-[0.98]"
            >
              <span>Open PrayerBank</span>
              <span
                className="text-base transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              >
                ↗
              </span>
            </a>
          </div>
        </div>
      </section>

      {/* Info Band */}
      <div className="grid grid-cols-1 gap-10 border-t border-[var(--border)] pt-8 lg:grid-cols-12 lg:gap-12">
        {/* Quick Guide Steps */}
        <section className="space-y-5 lg:col-span-7">
          <h2 className="text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
            {tMass('howItWorksTitle')}
          </h2>

          <ol className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
            {steps.map((step, index) => (
              <li key={index} className="flex items-baseline gap-5 py-4">
                <span className="text-xs font-semibold tracking-[0.12em] text-[var(--muted)]">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="text-[15px] leading-relaxed text-[var(--ink)]">
                  {step}
                </span>
              </li>
            ))}
          </ol>

          <p className="text-sm leading-relaxed text-[var(--muted)]">
            {tMass('dailyReadingTip')}
          </p>
        </section>

        {/* Why Divine Blizz + Campus Prayer CTA */}
        <aside className="space-y-8 lg:col-span-5">
          <div className="space-y-2.5">
            <h2 className="text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
              {tMass('noteTitle')}
            </h2>
            <p className="text-[15px] leading-relaxed text-[var(--muted)]">
              {tMass('noteBody')}
            </p>
          </div>

          <div className="space-y-4 border-t border-[var(--border)] pt-6">
            <h2 className="text-lg font-semibold tracking-[-0.02em] text-[var(--ink)]">
              {tMass('prayerIntentionsTitle')}
            </h2>
            <p className="text-[15px] leading-relaxed text-[var(--muted)]">
              {tMass('prayerIntentionsBody')}
            </p>
            <div>
              <Link
                href="/"
                className="group inline-flex min-h-[46px] items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-xs font-semibold text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
              >
                <span>{tNav('events')}</span>
                <span
                  className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                >
                  ↗
                </span>
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
