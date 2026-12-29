// Me for someone signed in but not yet given a role: what happens next, and a nudge to fill in their profile.
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { SignOutButton } from '@/components/portal/SignOutButton';
import { resolveProfilePhotoUrl } from '@/lib/data';
import type { SessionUser } from '@/lib/types';
import { Avatar } from './Avatar';
import { InstallApp } from './InstallApp';

export async function PendingAccess({ session, demo }: { session: SessionUser; demo: boolean }) {
  const [t, tMe, photoUrl] = await Promise.all([
    getTranslations('home'),
    getTranslations('me'),
    resolveProfilePhotoUrl(session.profile),
  ]);
  const inactive = !session.profile.is_active;

  return (
    <div className="pb-24">
      <header className="flex flex-wrap items-end gap-x-8 gap-y-6 border-b border-[var(--ink)] pt-4 pb-10 sm:pt-10">
        <Avatar name={session.profile.full_name || session.email} src={photoUrl} size={112} />
        <div className="min-w-0 flex-[1_1_420px]">
          <p className="text-[15px] font-semibold text-[var(--muted)]">{session.email}</p>
          <h1 className="display rise mt-2 text-[clamp(56px,9vw,128px)]">
            {t('pendingTitle')}
            <span className="text-[var(--red)]">.</span>
          </h1>
        </div>
        <SignOutButton isDemo={demo} />
      </header>

      <section className="grid gap-10 pt-12 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <h2 className="slab text-3xl leading-snug sm:text-4xl">{tMe('unassignedTitle')}</h2>
          <p className="mt-4 max-w-[56ch] text-lg leading-relaxed text-[var(--muted)]">{tMe('unassignedBody')}</p>
        </div>
        {!inactive && (
          <div className="self-start border-t border-[var(--ink)] pt-5">
            <p className="text-[15px] font-semibold">
              <span className="text-[var(--red)]">{'//'}</span> {t('pendingWhileYouWait')}
            </p>
            <Link href="/me/profile" className="btn mt-5">
              {t('editProfile')}
            </Link>
            <Link href="/events" className="link mt-3 block w-fit">
              {t('actEvents')} <span aria-hidden="true">→</span>
            </Link>
          </div>
        )}
      </section>

      <InstallApp />
    </div>
  );
}
