// One campus: big short name, details (team-only rows when allowed), maps/contact actions, upcoming events.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import {
  getCampusByCodeOrId,
  getCurrentSession,
  getPublicWelcomeWhatsappUrl,
  listCoreTeamEvents,
  listPublicEvents,
} from '@/lib/data';
import { formatEventTime, formatWeekdayName } from '@/lib/dates';
import { buildCampusWelcomeWhatsappUrl } from '@/lib/share';
import {
  getLocalizedCampusName,
  isActiveTeamRole,
  type EventWithCampus,
} from '@/lib/types';
import { LockIcon, MapPinIcon, PhoneIcon } from '@/components/Icons';
import { buildPhoneLinks } from '@/components/public/CampusCard';
import { EventCard, type EventCardLabels } from '@/components/public/EventCard';
import { PinCampusButton } from '@/components/public/PinCampusButton';

export const dynamic = 'force-dynamic';

interface CampusDetailPageProps {
  params: Promise<{ code: string }>;
}

export async function generateMetadata({
  params,
}: CampusDetailPageProps): Promise<Metadata> {
  const { code } = await params;
  const campus = await getCampusByCodeOrId(decodeURIComponent(code));
  if (!campus || !campus.is_active) {
    notFound();
  }
  const name = getLocalizedCampusName(campus, 'en');
  return {
    title: `${campus.short_name} — ${name}`,
    description: `Jesus Youth campus fellowship at ${campus.name_en} (${campus.area}), Ernakulam.`,
  };
}

export default async function CampusDetailPage({ params }: CampusDetailPageProps) {
  const { code } = await params;
  const decodedCode = decodeURIComponent(code);

  const [
    campus,
    session,
    tCampuses,
    tEvents,
    tCommon,
    publicByCode,
    coreByCode,
    defaultWelcomeWhatsappUrl,
  ] = await Promise.all([
    getCampusByCodeOrId(decodedCode),
    getCurrentSession(),
    getTranslations('campuses'),
    getTranslations('events'),
    getTranslations('common'),
    listPublicEvents({ campusCode: decodedCode, dateRange: 'upcoming' }),
    listCoreTeamEvents({ campusCode: decodedCode, dateRange: 'upcoming' }),
    getPublicWelcomeWhatsappUrl(),
  ]);

  if (!campus || !campus.is_active) {
    notFound();
  }

  const isTeamMember = Boolean(
    session && isActiveTeamRole(session.profile.role, session.profile.is_active),
  );

  const matchedByCode = decodedCode.trim().toLowerCase() === campus.code.toLowerCase();
  const [publicEvents, coreTeamEvents] = matchedByCode
    ? [publicByCode, isTeamMember ? coreByCode : ([] as EventWithCampus[])]
    : await Promise.all([
        listPublicEvents({ campusId: campus.id, dateRange: 'upcoming' }),
        isTeamMember
          ? listCoreTeamEvents({ campusId: campus.id, dateRange: 'upcoming' })
          : Promise.resolve([] as EventWithCampus[]),
      ]);

  const upcomingEvents = [...publicEvents, ...coreTeamEvents].sort((a, b) => {
    const dateCmp = a.event_date.localeCompare(b.event_date);
    if (dateCmp !== 0) return dateCmp;
    return a.start_time.localeCompare(b.start_time);
  });

  const primaryName = getLocalizedCampusName(campus, 'en');
  const isCoreTeamCampus = campus.category === 'core_team_campus';
  const tierLabel = isCoreTeamCampus
    ? tCampuses('tierCoreTeam')
    : tCampuses('tierJyPresence');

  const gatheringDay = formatWeekdayName(campus.gathering_day, 'en');
  const gatheringTime = formatEventTime(campus.gathering_time, 'en');
  const gatheringSchedule = gatheringDay
    ? gatheringTime
      ? `${gatheringDay} · ${gatheringTime}`
      : gatheringDay
    : null;

  // Strictly double-guard ALL private internal fields — NEVER render for non-team visitors!
  const coreDay = isTeamMember
    ? formatWeekdayName(campus.core_meeting_day, 'en')
    : '';
  const coreTime = isTeamMember
    ? formatEventTime(campus.core_meeting_time, 'en')
    : '';
  const coreSchedule = coreDay
    ? coreTime
      ? `${coreDay} · ${coreTime}`
      : coreDay
    : coreTime || null;

  const cctResponsible = isTeamMember ? campus.cct_responsible?.trim() || null : null;
  const privatePhone = isTeamMember ? campus.contact_phone?.trim() || null : null;
  const phoneLinks = isTeamMember ? buildPhoneLinks(privatePhone) : null;

  // Fresher welcome note (strictly public-safe: never includes private phone numbers)
  const welcomeBody = campus.welcome_note?.trim()
    ? campus.welcome_note.trim()
    : gatheringSchedule && campus.contact_person?.trim()
      ? tCampuses('firstTimeDefaultWithContact', { name: campus.contact_person.trim() })
      : gatheringSchedule
        ? tCampuses('firstTimeDefault')
        : tCampuses('firstTimeNoSchedule');
  const welcomeWhatsappHref = buildCampusWelcomeWhatsappUrl(
    campus.whatsapp_group_url || defaultWelcomeWhatsappUrl,
    campus.short_name,
  );

  const cardLabels: EventCardLabels = {
    typeGathering: tEvents('typeGathering'),
    typeCelebration: tEvents('typeCelebration'),
    typeCoreTeamMeeting: tEvents('typeCoreTeamMeeting'),
    cancelledBadge: tEvents('cancelledBadge'),
    privateBadge: tEvents('privateBadge'),
    recurrenceWeekly: tEvents('recurrenceWeekly'),
    recurrenceMonthly: tEvents('recurrenceMonthly'),
    posterAlt: tEvents('posterAlt'),
    viewDetails: tEvents('viewDetails'),
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Back to Campuses Pill */}
      <div className="flex items-center justify-between pt-2">
        <Link
          href="/campuses"
          className="link"
        >
          <span aria-hidden="true">←</span>
          <span>{tCampuses('title')}</span>
        </Link>

        <span
          className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold sm:text-sm ${
            isCoreTeamCampus
              ? 'border-[var(--red)]/25 bg-[var(--red-soft)] text-[var(--red)]'
              : 'border-[var(--teal)]/25 bg-[var(--teal-soft)] text-[var(--teal)]'
          }`}
        >
          {tierLabel}
        </span>
      </div>

      {/* Campus Hero */}
      <section className="border-b border-[var(--ink)] pb-8 sm:pb-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
          <div className="space-y-3 lg:col-span-7">
            <p className="display rise text-[clamp(80px,14vw,200px)]">
              {campus.short_name}
              <span className="text-[var(--red)]">.</span>
            </p>
            <h1 className="slab text-[clamp(24px,3vw,40px)] leading-[1.1]">{primaryName}</h1>
            <p className="text-[15px] font-semibold text-[var(--muted)]">{campus.area}</p>
          </div>

          <div className="space-y-5 lg:col-span-5">
            <dl className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
              <div className="flex items-baseline justify-between gap-4 py-3.5">
                <dt className="text-[13px] font-semibold text-[var(--muted)]">
                  {tCampuses('area')}
                </dt>
                <dd className="text-sm font-medium text-[var(--ink)]">{campus.area}</dd>
              </div>

              <div className="flex items-baseline justify-between gap-4 py-3.5">
                <dt className="text-[13px] font-semibold text-[var(--muted)]">
                  {tCampuses('weeklyGathering')}
                </dt>
                <dd className="text-right text-sm font-medium text-[var(--ink)]">
                  {gatheringSchedule ?? tCampuses('scheduleTbd')}
                </dd>
              </div>

              {campus.contact_person && (
                <div className="flex items-baseline justify-between gap-4 py-3.5">
                  <dt className="text-[13px] font-semibold text-[var(--muted)]">
                    {tCampuses('contactPerson')}
                  </dt>
                  <dd className="text-right text-sm font-medium text-[var(--ink)]">
                    {campus.contact_person}
                  </dd>
                </div>
              )}

              {coreSchedule && (
                <div className="flex items-baseline justify-between gap-4 py-3.5 text-indigo-700 dark:text-indigo-300">
                  <dt className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
                    <LockIcon className="h-3 w-3" />
                    <span>{tCampuses('coreMeetingSchedule')}</span>
                  </dt>
                  <dd className="text-right text-sm font-semibold">{coreSchedule}</dd>
                </div>
              )}

              {cctResponsible && (
                <div className="flex items-baseline justify-between gap-4 py-3.5 text-indigo-700 dark:text-indigo-300">
                  <dt className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
                    <LockIcon className="h-3 w-3" />
                    <span>{tCampuses('cctResponsible')}</span>
                  </dt>
                  <dd className="text-right text-sm font-semibold">
                    CCT · {cctResponsible}
                  </dd>
                </div>
              )}

              {privatePhone && (
                <div className="flex items-baseline justify-between gap-4 py-3.5 text-indigo-700 dark:text-indigo-300">
                  <dt className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
                    <LockIcon className="h-3 w-3" />
                    <span>{tCampuses('contactPhone')}</span>
                  </dt>
                  <dd className="text-right font-mono text-sm font-semibold">
                    {privatePhone}
                  </dd>
                </div>
              )}
            </dl>

            <div className="flex flex-col gap-2.5">
              <PinCampusButton campusCode={campus.code} />

              {campus.maps_url && (
                <a
                  href={campus.maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn w-full justify-between"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <MapPinIcon className="h-4 w-4 shrink-0" />
                    <span>{tCommon('openMaps')}</span>
                  </span>
                  <span
                    className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  >
                    ↗
                  </span>
                </a>
              )}

              {phoneLinks && (
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={phoneLinks.telHref}
                    className="btn btn-ghost"
                  >
                    <PhoneIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>{tCampuses('callContact')}</span>
                  </a>
                  <a
                    href={phoneLinks.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-ghost"
                  >
                    <span>{tCampuses('whatsappContact')}</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Fresher-Friendly "First time joining?" Welcome Card */}
      <section
        aria-labelledby="first-time-heading"
        className="border border-[var(--teal)]/35 border-t-4 border-t-[var(--teal)] bg-[var(--teal-soft)]/45 p-6 sm:p-8"
      >
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-end">
          <div className="space-y-3">
            <h2
              id="first-time-heading"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--teal)]/30 bg-[var(--teal-soft)] px-3 py-0.5 text-xs font-bold text-[var(--teal)] sm:text-sm"
            >
              <span>{'//'}</span>
              <span>{tCampuses('firstTimeHeading')}</span>
            </h2>
            <p className="max-w-[56ch] whitespace-pre-line text-[17px] leading-relaxed text-[var(--ink)]">
              {welcomeBody}
            </p>
          </div>

          {(welcomeWhatsappHref || campus.maps_url) && (
            <div className="flex flex-wrap items-center gap-3 lg:justify-end">
              {welcomeWhatsappHref && (
                <a
                  href={welcomeWhatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                >
                  <span>{tCampuses('joinWhatsappGroup')}</span>
                  <span aria-hidden="true">↗</span>
                </a>
              )}
              {campus.maps_url && (
                <a
                  href={campus.maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={welcomeWhatsappHref ? 'btn btn-ghost' : 'btn'}
                >
                  <MapPinIcon className="h-4 w-4 shrink-0" />
                  <span>{tCommon('openMaps')}</span>
                  <span aria-hidden="true">↗</span>
                </a>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Upcoming Events at This Campus */}
      <section className="space-y-5">
        <div className="flex items-end justify-between border-b border-[var(--ink)] pb-4">
          <h2 className="display text-[clamp(36px,5vw,64px)]">{tCampuses('upcomingEvents')}</h2>
          <span className="display text-[40px] text-[var(--red)]">
            {String(upcomingEvents.length).padStart(2, '0')}
          </span>
        </div>

        {upcomingEvents.length === 0 ? (
          <div className="py-10">
            <p className="max-w-md text-[17px] leading-relaxed text-[var(--muted)]">
              {tCampuses('noUpcomingEvents')}
            </p>
          </div>
        ) : (
          <div>
            {upcomingEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                labels={cardLabels}
                hideCampus
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
