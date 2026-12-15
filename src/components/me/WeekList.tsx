// A short list of events in the coming week for one heading, e.g. core team meetings or your campuses.
import Link from 'next/link';
import { formatTimeRange } from '@/lib/dates';
import { getLocalizedTitle, type EventWithCampus } from '@/lib/types';
import { LockIcon } from '@/components/Icons';
import { getDateParts } from '@/components/public/EventCard';

export function WeekList({ label, events, empty }: { label: string; events: EventWithCampus[]; empty: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[15px] font-semibold text-[var(--muted)]">
        <span className="text-[var(--red)]">{'//'}</span> {label}
      </p>
      {events.length === 0 ? (
        <p className="mt-3 border-t border-[var(--border)] pt-4 text-[15px] text-[var(--muted)]">{empty}</p>
      ) : (
        <ul className="m-0 mt-3 list-none border-t border-[var(--ink)] p-0">
          {events.map((e) => {
            const d = getDateParts(e.event_date);
            const isPrivate = e.visibility === 'core_team' || e.event_type === 'core_team_meeting';
            return (
              <li key={e.id}>
                <Link
                  href={`/events/${e.id}`}
                  className="group grid grid-cols-[52px_1fr_auto] items-center gap-4 border-b border-[var(--border)] py-4"
                >
                  <span className="flex flex-col">
                    <span className="display text-[36px] leading-[0.9]">{d.day}</span>
                    <span className="text-xs font-semibold text-[var(--muted)]">{d.weekday}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="display flex items-center gap-2 text-[22px] leading-none">
                      {isPrivate && <LockIcon className="h-3.5 w-3.5 shrink-0" />}
                      <span className="truncate">{getLocalizedTitle(e, 'en')}</span>
                    </span>
                    <span className="mt-1 block truncate text-sm text-[var(--muted)]">
                      {formatTimeRange(e.start_time, e.end_time, 'en')}
                      {e.campus?.short_name ? ` / ${e.campus.short_name}` : ''}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-xl transition-[translate,color] duration-200 group-hover:translate-x-1 group-hover:text-[var(--red)]"
                  >
                    →
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
