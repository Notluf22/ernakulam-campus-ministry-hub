// Me, signed out: the portal intro with the team strip, then sign-in (or the demo role picker).
import type { CSSProperties } from 'react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { SplitWords, afterWords } from '@/components/motion/SplitWords';
import { PhotoStrip } from '@/components/photo/Pieces';
import { DemoRoleQuickPicker, SignInButton } from '@/components/portal/SignInButton';
import { PHOTOS } from '@/lib/photos';
import type { DemoRole } from '@/lib/types';

export async function SignedOut({ demo, demoRole }: { demo: boolean; demoRole: DemoRole }) {
  const [tMe, tCommon] = await Promise.all([getTranslations('me'), getTranslations('common')]);
  return (
    <div className="pb-8">
      <header className="flex flex-wrap items-end justify-between gap-10 border-b border-[var(--ink)] pt-4 pb-12 sm:pt-10">
        <div className="min-w-0 flex-[1_1_480px]">
          <h1 className="display text-[clamp(64px,11vw,168px)]">
            <SplitWords text={tMe('title')} start={60} step={70} />
            <span
              className="in inline-block text-[var(--red)]"
              style={{ '--d': `${afterWords(tMe('title'), 60, 70) + 150}ms` } as CSSProperties}
            >
              .
            </span>
          </h1>
          <p className="mt-6 max-w-[42ch] text-lg leading-relaxed text-[var(--muted)]">
            {tMe('portalIntro')}
          </p>
          <Link href="/events" className="link mt-3">
            {tMe('browseEvents')} <span aria-hidden="true">→</span>
          </Link>
        </div>
        <PhotoStrip
          spots={PHOTOS.team}
          caption={tMe('stripCaption')}
          rotate={3}
          frameHeight={110}
          width={190}
          className="hero-drop"
          style={{ '--d': '300ms' } as CSSProperties}
        />
      </header>

      <section aria-labelledby="sign-in-heading" className="grid gap-8 pt-10 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/jy-logo.png" alt="" width={48} height={48} className="h-12 w-12 object-contain dark:invert" />
          <h2 id="sign-in-heading" className="display text-[clamp(32px,3.2vw,46px)]">
            {tMe('signInTitle')}
          </h2>
          <p className="max-w-[44ch] text-[17px] leading-relaxed text-[var(--muted)]">{tMe('signInBody')}</p>
        </div>

        {!demo ? (
          <div className="max-w-sm self-end">
            <SignInButton />
          </div>
        ) : (
          <div className="space-y-4 border-t border-[var(--ink)] pt-5">
            <div className="space-y-1">
              <p className="text-sm font-bold">
                <span className="text-[var(--red)]">{'//'}</span> {tCommon('demoMode')}
              </p>
              <p className="text-sm leading-relaxed text-[var(--muted)]">{tCommon('demoBanner')}</p>
            </div>
            <DemoRoleQuickPicker currentRole={demoRole} />
          </div>
        )}
      </section>
    </div>
  );
}
