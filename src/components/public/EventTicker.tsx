// Slow marquee of upcoming event titles split by red "//". Decorative: the events list below is the real content.
import { formatEventDate } from '@/lib/dates';
import { getLocalizedTitle, type EventWithCampus } from '@/lib/types';

export function EventTicker({ events }: { events: EventWithCampus[] }) {
  if (events.length === 0) return null;
  const items = events.map(
    (e) => `${getLocalizedTitle(e, 'en')} ${formatEventDate(e.event_date, 'en', { weekday: 'short' })}`,
  );
  const loop = [...items, ...items, ...items, ...items].slice(0, Math.max(items.length * 2, 8));
  return (
    <div
      aria-hidden="true"
      className="bleed overflow-hidden border-y border-[var(--ink)] bg-[var(--surface-muted)] py-4"
    >
      <div className="display flex w-max animate-[ticker_70s_linear_infinite] motion-reduce:animate-none gap-7 text-[clamp(30px,3.6vw,52px)] whitespace-nowrap">
        {[...loop, ...loop].map((t, i) => (
          <span key={i} className="flex gap-7">
            {t}
            <span className="text-[var(--red)]">{'//'}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
