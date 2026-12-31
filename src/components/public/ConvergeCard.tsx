'use client';
// Jesus Youth Converge: opens the app on Android, App Store on iOS, or jyconverge.com on desktop.

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { getConvergeLinks, resolveConvergeUrl } from '@/lib/share';

type Platform = 'android' | 'ios' | 'desktop';

function detectPlatform(ua: string): Platform {
  const lower = ua.toLowerCase();
  if (lower.includes('android')) return 'android';
  if (lower.includes('iphone') || lower.includes('ipad') || lower.includes('ipod')) {
    return 'ios';
  }
  return 'desktop';
}

export function ConvergeCard() {
  const tMass = useTranslations('mass');
  const links = getConvergeLinks();

  const [platform, setPlatform] = useState<Platform>('desktop');
  const [primaryUrl, setPrimaryUrl] = useState<string>(links.webUrl);

  useEffect(() => {
    const ua = navigator.userAgent || '';
    setPlatform(detectPlatform(ua));
    setPrimaryUrl(resolveConvergeUrl(ua));
  }, []);

  const isAndroidIntent = primaryUrl.startsWith('intent://');

  return (
    <article className="flex min-w-0 flex-col gap-4 border-t-4 border-t-[var(--red)] py-8 sm:py-10 lg:pr-12">
      <div>
        <p className="inline-flex items-center gap-1.5 rounded-full border border-[var(--red)]/25 bg-[var(--red-soft)] px-3 py-1 text-xs font-bold text-[var(--red)] sm:text-sm">
          <span>{'//'}</span>
          <span>{tMass('convergeKicker')}</span>
        </p>
      </div>
      <h2 className="display text-[clamp(44px,4.8vw,72px)]">Converge</h2>
      <p className="max-w-[46ch] text-[17px] leading-relaxed text-[var(--muted)]">
        {tMass('convergeBody')}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
        <a
          href={primaryUrl}
          target={isAndroidIntent ? undefined : '_blank'}
          rel={isAndroidIntent ? undefined : 'noopener noreferrer'}
          className="btn-brand"
        >
          {tMass('openConverge')}
          <span aria-hidden="true">↗</span>
        </a>
        {(platform === 'desktop' || platform === 'android') && (
          <a href={links.playStoreUrl} target="_blank" rel="noopener noreferrer" className="link">
            {tMass('getOnPlayStore')}
          </a>
        )}
        {(platform === 'desktop' || platform === 'ios') && (
          <a href={links.appStoreUrl} target="_blank" rel="noopener noreferrer" className="link">
            {tMass('getOnAppStore')}
          </a>
        )}
        <a href={links.webUrl} target="_blank" rel="noopener noreferrer" className="link">
          {tMass('visitConvergeWeb')}
        </a>
      </div>
    </article>
  );
}
