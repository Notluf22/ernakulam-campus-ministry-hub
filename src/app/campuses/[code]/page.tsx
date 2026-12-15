import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import {
  getCampusByCodeOrId,
  getCurrentSession,
  listCoreTeamEvents,
  listPublicEvents,
} from '@/lib/data';
import { formatEventTime, formatWeekdayName } from '@/lib/dates';
import {
  getLocalizedCampusName,
  isActiveTeamRole,
  type EventWithCampus,
} from '@/lib/types';
import { LockIcon, MapPinIcon, PhoneIcon } from '@/components/Icons';
import { buildPhoneLinks } from '@/components/public/CampusCard';
import { EventCard, type EventCardLabels } from '@/components/public/EventCard';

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
  ] = await Promise.all([
    getCampusByCodeOrId(decodedCode),
    getCurrentSession(),
    getTranslations('campuses'),
    getTranslations('events'),
    getTranslations('common'),
    listPublicEvents({ campusCode: decodedCode, dateRange: 'upcoming' }),
    listCoreTeamEvents({ campusCode: decodedCode, dateRange: 'upcoming' }),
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
          className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]"
        >
          <span aria-hidden="true">←</span>
          <span>{tCampuses('title')}</span>
        </Link>

        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-[10px] font-semibold tracking-[0.12em] uppercase ${
            isCoreTeamCampus
              ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
              : 'border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]'
          }`}
        >
          {tierLabel}
        </span>
      </div>

      {/* Campus Hero */}
      <section className="editorial-in border-b border-[var(--border)] pb-8 sm:pb-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
          <div className="space-y-3 lg:col-span-7">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
              {campus.short_name} · {campus.area}
            </p>
            <h1 className="text-3xl leading-[1.06] font-semibold tracking-[-0.035em] text-[var(--ink)] sm:text-5xl">
              {primaryName}
            </h1>
          </div>

          <div className="space-y-5 lg:col-span-5">
            <dl className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
              <div className="flex items-baseline justify-between gap-4 py-3.5">
                <dt className="text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
                  {tCampuses('area')}
                </dt>
                <dd className="text-sm font-medium text-[var(--ink)]">{campus.area}</dd>
              </div>

              <div className="flex items-baseline justify-between gap-4 py-3.5">
                <dt className="text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
                  {tCampuses('weeklyGathering')}
                </dt>
                <dd className="text-right text-sm font-medium text-[var(--ink)]">
                  {gatheringSchedule ?? tCampuses('scheduleTbd')}
                </dd>
              </div>

              {campus.contact_person && (
                <div className="flex items-baseline justify-between gap-4 py-3.5">
                  <dt className="text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
                    {tCampuses('contactPerson')}
                  </dt>
                  <dd className="text-right text-sm font-medium text-[var(--ink)]">
                    {campus.contact_person}
                  </dd>
                </div>
              )}

              {coreSchedule && (
                <div className="flex items-baseline justify-between gap-4 py-3.5 text-indigo-700 dark:text-indigo-300">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase">
                    <LockIcon className="h-3 w-3" />
                    <span>{tCampuses('coreMeetingSchedule')}</span>
                  </dt>
                  <dd className="text-right text-sm font-semibold">{coreSchedule}</dd>
                </div>
              )}

              {cctResponsible && (
                <div className="flex items-baseline justify-between gap-4 py-3.5 text-indigo-700 dark:text-indigo-300">
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase">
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
                  <dt className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.14em] uppercase">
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
              {campus.maps_url && (
                <a
                  href={campus.maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex min-h-[50px] w-full items-center justify-between gap-3 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-[var(--accent-ink)] transition-opacity hover:opacity-90"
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
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]"
                  >
                    <PhoneIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>{tCampuses('callContact')}</span>
                  </a>
                  <a
                    href={phoneLinks.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--surface-muted)]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" />
                    <span>{tCampuses('whatsappContact')}</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Upcoming Events at This Campus */}
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
            {tCampuses('upcomingEvents')}
          </h2>
          <span className="text-xs font-semibold text-[var(--ink)]">
            {String(upcomingEvents.length).padStart(2, '0')}
          </span>
        </div>

        {upcomingEvents.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] px-6 py-14 text-center">
            <p className="text-xs font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
              00
            </p>
            <p className="mt-2 text-[15px] text-[var(--muted)]">
              {tCampuses('noUpcomingEvents')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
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
