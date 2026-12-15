import Link from 'next/link';
import type { Locale } from '@/i18n/locale';
import { formatEventTime, formatWeekdayName } from '@/lib/dates';
import { getLocalizedCampusName, type Campus } from '@/lib/types';
import { ClockIcon, LockIcon, MapPinIcon, PhoneIcon, UserIcon } from '@/components/Icons';

export interface CampusCardLabels {
  weeklyGathering: string;
  coreMeetingSchedule: string;
  scheduleTbd: string;
  viewOnMaps: string;
  upcomingEventsLabel: string;
  tierCoreTeam: string;
  tierJyPresence: string;
  contactPerson: string;
  cctResponsible: string;
  callContact: string;
  whatsappContact: string;
}

export function buildPhoneLinks(rawPhone: string | null | undefined): {
  telHref: string;
  whatsappHref: string;
} | null {
  if (!rawPhone) return null;
  const firstSegment = rawPhone.split(/[/,]/)[0]?.trim() ?? '';
  const digits = firstSegment.replace(/\D/g, '');
  if (digits.length < 7) return null;
  const waDigits = digits.length === 10 ? `91${digits}` : digits;
  const telValue = digits.length === 10 ? `+91${digits}` : `+${digits}`;
  return {
    telHref: `tel:${telValue}`,
    whatsappHref: `https://wa.me/${waDigits}`,
  };
}

export function CampusCard({
  campus,
  upcomingCount,
  showTeamDetails,
  labels,
}: {
  campus: Campus;
  locale?: Locale;
  upcomingCount: number;
  showTeamDetails: boolean;
  labels: CampusCardLabels;
}) {
  const campusName = getLocalizedCampusName(campus, 'en');
  const gatheringDay = formatWeekdayName(campus.gathering_day, 'en');
  const gatheringTime = formatEventTime(campus.gathering_time, 'en');
  const gatheringSchedule = gatheringDay
    ? gatheringTime
      ? `${gatheringDay} · ${gatheringTime}`
      : gatheringDay
    : null;

  const coreDay = showTeamDetails
    ? formatWeekdayName(campus.core_meeting_day, 'en')
    : '';
  const coreTime = showTeamDetails
    ? formatEventTime(campus.core_meeting_time, 'en')
    : '';
  const coreSchedule = coreDay
    ? coreTime
      ? `${coreDay} · ${coreTime}`
      : coreDay
    : coreTime || null;

  const cctName = showTeamDetails ? campus.cct_responsible?.trim() || null : null;
  const privatePhone = showTeamDetails ? campus.contact_phone?.trim() || null : null;
  const phoneLinks = showTeamDetails ? buildPhoneLinks(privatePhone) : null;

  const isCoreTeamCampus = campus.category === 'core_team_campus';
  const tierLabel = isCoreTeamCampus ? labels.tierCoreTeam : labels.tierJyPresence;
  const detailHref = `/campuses/${encodeURIComponent(campus.code.toLowerCase())}`;

  return (
    <article className="cv-card editorial-in group flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--accent)] active:scale-[0.985]">
      <Link href={detailHref} className="block flex-1 p-5 sm:p-6">
        {/* Top Row: Bold Campus Code + Tier Pill + Area + Circular Arrow */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-2xl font-semibold tracking-[-0.03em] text-[var(--ink)]">
                {campus.short_name}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.1em] uppercase ${
                  isCoreTeamCampus
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]'
                }`}
              >
                {tierLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
              <span>{campus.area}</span>
              {cctName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300">
                    <LockIcon className="h-3 w-3 shrink-0" />
                    <span>CCT · {cctName}</span>
                  </span>
                </>
              )}
            </div>
          </div>

          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-muted)]/60 text-sm text-[var(--ink)] transition-all duration-300 group-hover:border-[var(--accent)] group-hover:bg-[var(--accent)] group-hover:text-[var(--accent-ink)]"
            aria-hidden="true"
          >
            <span className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
              ↗
            </span>
          </span>
        </div>

        {/* Full Campus Name */}
        <h2 className="mt-4 text-base leading-snug font-medium text-[var(--ink)]">
          {campusName}
        </h2>

        {/* Schedule & Contact Details */}
        <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-3.5 text-[13px]">
          {(gatheringSchedule || isCoreTeamCampus) && (
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[var(--muted)]">
                <ClockIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{labels.weeklyGathering}</span>
              </span>
              <span className="text-right font-medium text-[var(--ink)]">
                {gatheringSchedule ?? labels.scheduleTbd}
              </span>
            </div>
          )}

          {/* Public Contact Person Name (NO phone for non-team visitors!) */}
          {campus.contact_person && (
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[var(--muted)]">
                <UserIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{labels.contactPerson}</span>
              </span>
              <span className="text-right font-medium text-[var(--ink)]">
                {campus.contact_person}
              </span>
            </div>
          )}

          {/* Core Team Meeting Schedule — strictly ONLY for active team members */}
          {coreSchedule && (
            <div className="flex items-center justify-between gap-2 text-indigo-700 dark:text-indigo-300">
              <span className="inline-flex items-center gap-1.5">
                <LockIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{labels.coreMeetingSchedule}</span>
              </span>
              <span className="text-right font-semibold">{coreSchedule}</span>
            </div>
          )}

          {/* Private Phone Number display — strictly ONLY for active team members */}
          {privatePhone && (
            <div className="flex items-center justify-between gap-2 text-indigo-700 dark:text-indigo-300">
              <span className="inline-flex items-center gap-1.5">
                <PhoneIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{labels.callContact}</span>
              </span>
              <span className="text-right font-mono text-xs font-semibold">
                {privatePhone}
              </span>
            </div>
          )}
        </div>
      </Link>

      {/* Bottom Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] px-5 py-3 sm:px-6">
        <Link
          href={detailHref}
          className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              upcomingCount > 0 ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-[var(--border)]'
            }`}
            aria-hidden="true"
          />
          <span>
            {String(upcomingCount).padStart(2, '0')} {labels.upcomingEventsLabel}
          </span>
        </Link>

        <div className="flex flex-wrap items-center gap-1.5">
          {phoneLinks && (
            <>
              <a
                href={phoneLinks.telHref}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
              >
                <PhoneIcon className="h-3 w-3 shrink-0" />
                <span>{labels.callContact}</span>
              </a>
              <a
                href={phoneLinks.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" />
                <span>{labels.whatsappContact}</span>
              </a>
            </>
          )}

          {campus.maps_url && (
            <a
              href={campus.maps_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--ink)] transition-all duration-200 hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
            >
              <MapPinIcon className="h-3 w-3 shrink-0" />
              <span>{labels.viewOnMaps}</span>
              <span aria-hidden="true">↗</span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
