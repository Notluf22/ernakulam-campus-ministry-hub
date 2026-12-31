'use client';
// Mass timings: opens Divine Blizz on Android, Catholic Mass Times on iOS, and shows both clearly on desktop.

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { getDivineBlissLinks, resolveDivineBlissUrl } from '@/lib/share';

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

  // Safe SSR default (desktop view showing both stores); upgraded on client for Android/iOS
  const [platform, setPlatform] = useState<Platform>('desktop');
  const [primaryUrl, setPrimaryUrl] = useState<string>(links.playStoreUrl);

  useEffect(() => {
    const ua = navigator.userAgent || '';
    setPlatform(detectPlatform(ua));
    setPrimaryUrl(resolveDivineBlissUrl(ua));
  }, []);

  const isAndroidIntent = primaryUrl.startsWith('intent://');

  return (
    <article className="flex min-w-0 flex-col gap-4 border-t-4 border-t-[var(--gold)] py-8 sm:py-10">
      <div>
        <p className="inline-flex items-center gap-1.5 rounded-full border border-[var(--gold)]/30 bg-[var(--gold-soft)] px-3 py-1 text-xs font-bold text-[var(--gold)] sm:text-sm">
          <span>{'//'}</span>
          <span>{tMass('massAppsKicker')}</span>
        </p>
      </div>
      <h2 className="display text-[clamp(44px,4.8vw,72px)]">{tMass('heroTitle')}</h2>
      <p className="max-w-[58ch] text-[17px] leading-relaxed text-[var(--muted)]">
        {tMass('heroSubtitle')}
      </p>

      {platform === 'android' ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
          <a
            href={primaryUrl}
            target={isAndroidIntent ? undefined : '_blank'}
            rel={isAndroidIntent ? undefined : 'noopener noreferrer'}
            className="btn"
          >
            {tMass('openDivineBliss')}
            <span aria-hidden="true">↗</span>
          </a>
          <a href={links.playStoreUrl} target="_blank" rel="noopener noreferrer" className="link">
            {tMass('getOnPlayStore')}
          </a>
          <a href={links.appStoreUrl} target="_blank" rel="noopener noreferrer" className="link">
            {tMass('catholicMassTimesIosShort')}
          </a>
        </div>
      ) : platform === 'ios' ? (
        <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
          <a
            href={links.appStoreUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
          >
            {tMass('openCatholicMassTimes')}
            <span aria-hidden="true">↗</span>
          </a>
          <a href={links.playStoreUrl} target="_blank" rel="noopener noreferrer" className="link">
            {tMass('divineBlissAndroidShort')}
          </a>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <a
            href={links.playStoreUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
          >
            {tMass('divineBlissAndroid')}
            <span aria-hidden="true">↗</span>
          </a>
          <a
            href={links.appStoreUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost"
          >
            {tMass('catholicMassTimesIos')}
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      )}
    </article>
  );
}
