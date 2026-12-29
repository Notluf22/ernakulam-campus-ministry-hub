'use client';
// Divine Blizz: opens the app on Android, otherwise the right store listing.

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
    <article className="flex min-w-0 flex-col gap-4 py-10 lg:pr-12">
      <p className="text-[15px] font-bold">
        <span className="text-[var(--red)]">{'//'}</span> Divine Blizz
      </p>
      <h2 className="display text-[clamp(44px,4.8vw,72px)]">{tMass('heroTitle')}</h2>
      <p className="max-w-[46ch] text-[17px] leading-relaxed text-[var(--muted)]">
        {tMass('heroSubtitle')}
      </p>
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
        {(platform === 'desktop' || platform === 'android') && (
          <a href={links.playStoreUrl} target="_blank" rel="noopener noreferrer" className="link">
            {tMass('getOnPlayStore')}
          </a>
        )}
        {links.appStoreUrl && (platform === 'desktop' || platform === 'ios') && (
          <a href={links.appStoreUrl} target="_blank" rel="noopener noreferrer" className="link">
            {tMass('getOnAppStore')}
          </a>
        )}
      </div>
    </article>
  );
}
