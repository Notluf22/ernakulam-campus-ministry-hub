// Edit profile: your own photo, name, phone and bio; role, campus and email shown read-only.
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getCurrentSession, listCampuses, resolveProfilePhotoUrl } from '@/lib/data';
import { getLocalizedCampusName } from '@/lib/types';
import { ProfileForm } from '@/components/me/ProfileForm';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('profile');
  return { title: t('title') };
}

export default async function EditProfilePage() {
  const session = await getCurrentSession();
  if (!session || !session.profile.is_active) redirect('/me');

  const [t, tMe, campuses, photoUrl] = await Promise.all([
    getTranslations('profile'),
    getTranslations('me'),
    listCampuses(),
    resolveProfilePhotoUrl(session.profile),
  ]);
  const { profile } = session;
  const campus = campuses.find((c) => c.id === profile.campus_id) ?? null;
  const roleLabel: Record<string, string> = {
    unassigned: tMe('roleUnassigned'),
    core_team: tMe('roleCoreTeam'),
    coordinator: tMe('roleCoordinator'),
    admin: tMe('roleAdmin'),
  };

  return (
    <div className="pb-24">
      <Link href="/me" className="link mt-4">
        <span aria-hidden="true">←</span> {t('back')}
      </Link>
      <h1 className="display rise mt-4 text-[clamp(56px,9vw,128px)]">
        {t('title')}
        <span className="text-[var(--red)]">.</span>
      </h1>

      <div className="mt-10 grid gap-14 lg:grid-cols-[1.6fr_1fr]">
        <ProfileForm
          initial={{
            full_name: profile.full_name,
            phone: profile.phone,
            phone_is_whatsapp: profile.phone_is_whatsapp,
            bio: profile.bio,
            photoUrl,
          }}
        />

        <aside className="self-start border-t border-[var(--ink)] pt-5">
          <h2 className="display text-[32px]">{t('fixedTitle')}</h2>
          <dl className="mt-4 divide-y divide-[var(--border)]">
            {[
              [t('email'), profile.email],
              [t('role'), roleLabel[profile.role] ?? profile.role],
              [t('homeCampus'), campus ? `${campus.short_name} — ${getLocalizedCampusName(campus, 'en')}` : '—'],
            ].map(([k, v]) => (
              <div key={k} className="py-3">
                <dt className="text-sm text-[var(--muted)]">{k}</dt>
                <dd className="mt-0.5 font-semibold break-words">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">{t('fixedNote')}</p>
          <p className="mt-6 text-sm leading-relaxed text-[var(--muted)]">{t('privacyNote')}</p>
        </aside>
      </div>
    </div>
  );
}
