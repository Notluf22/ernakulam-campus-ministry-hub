'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { getDivineBlissLinks, resolveDivineBlissUrl } from '@/lib/share';
import { SparkPrayerIcon } from '@/components/Icons';

type Platform = 'android' | 'ios' | 'desktop';

function detectPlatform(ua: string): Platform {
  const lower = ua.toLowerCase();
  if (lower.includes('android')) return 'android';
  if (lower.includes('iphone') || lower.includes('ipad') || lower.includes('ipod')) {
    return 'ios';
  }
  return 'desktop';
}

export function DivineBlissCard() {
  const tMass = useTranslations('mass');
  const links = getDivineBlissLinks();

  // Safe SSR default (Play Store URL); upgraded on client to Android intent:// or iOS App Store URL
  const [platform, setPlatform] = useState<Platform>('desktop');
  const [primaryUrl, setPrimaryUrl] = useState<string>(links.playStoreUrl);

  useEffect(() => {
    const ua = navigator.userAgent || '';
    setPlatform(detectPlatform(ua));
    setPrimaryUrl(resolveDivineBlissUrl(ua));
  }, []);

  const isAndroidIntent = primaryUrl.startsWith('intent://');

  return (
    <section className="editorial-in rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-10">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.14em] text-[var(--ink)] uppercase">
            <SparkPrayerIcon className="h-3.5 w-3.5" />
            <span>Divine Blizz</span>
          </div>

          <h2 className="text-2xl leading-tight font-semibold tracking-[-0.025em] text-[var(--ink)] sm:text-4xl">
            {tMass('heroTitle')}
          </h2>

          <p className="text-[15px] leading-relaxed text-[var(--muted)] sm:text-base">
            {tMass('heroSubtitle')}
          </p>
        </div>

        {/* Soothing High-Contrast Smart CTA Pill + Store Fallbacks */}
        <div className="flex w-full flex-col gap-2.5 lg:w-auto lg:min-w-[290px]">
          <a
            href={primaryUrl}
            target={isAndroidIntent ? undefined : '_blank'}
            rel={isAndroidIntent ? undefined : 'noopener noreferrer'}
            className="group inline-flex min-h-[54px] w-full items-center justify-between gap-4 rounded-full bg-[var(--accent)] px-6 py-3.5 text-sm font-semibold text-[var(--accent-ink)] transition-opacity hover:opacity-90"
          >
            <span>{tMass('openDivineBliss')}</span>
            <span
              className="text-base transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            >
              ↗
            </span>
          </a>

          <div className="flex flex-wrap items-center gap-2">
            {(platform === 'desktop' || platform === 'android') && (
              <a
                href={links.playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-xs font-medium text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
              >
                <span>{tMass('getOnPlayStore')}</span>
                <span aria-hidden="true">↗</span>
              </a>
            )}

            {links.appStoreUrl && (platform === 'desktop' || platform === 'ios') && (
              <a
                href={links.appStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-xs font-medium text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
              >
                <span>{tMass('getOnAppStore')}</span>
                <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
