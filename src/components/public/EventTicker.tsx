// Slow marquee of upcoming campus events split by red "//" with college names and clickable event links.
import Link from 'next/link';
import { formatEventDate } from '@/lib/dates';
import { getLocalizedTitle, type EventWithCampus } from '@/lib/types';

interface TickerItem {
  id: string;
  label: string;
}

function formatTickerLabel(event: EventWithCampus): string {
  const title = getLocalizedTitle(event, 'en').trim();
  const dateStr = formatEventDate(event.event_date, 'en', { weekday: 'short' });
  const campusLabel = (event.campus?.short_name || event.campus?.code || '').trim();
  const campusCode = (event.campus?.code || '').trim();

  const lowerTitle = title.toLowerCase();
  const alreadyPrefixed =
    (campusLabel.length > 0 && lowerTitle.startsWith(campusLabel.toLowerCase())) ||
    (campusCode.length > 0 && lowerTitle.startsWith(campusCode.toLowerCase()));

  if (campusLabel && !alreadyPrefixed) {
    return `${campusLabel} · ${title} · ${dateStr}`;
  }
  return `${title} · ${dateStr}`;
}

export function EventTicker({ events }: { events: EventWithCampus[] }) {
  const upcoming = events.slice(0, 8);
  if (upcoming.length === 0) return null;

  const items: TickerItem[] = upcoming.map((ev) => ({
    id: ev.id,
    label: formatTickerLabel(ev),
  }));

  // Repeat short lists so a single track comfortably spans wide viewports
  const loop: TickerItem[] = [];
  const minTrackItems = Math.max(items.length, 6);
  while (loop.length < minTrackItems) {
    loop.push(...items);
  }

  const durationSeconds = Math.max(32, loop.length * 6);

  return (
    <div
      role="region"
      aria-label="Upcoming campus events"
      className="bleed overflow-hidden border-y border-[var(--ink)] bg-[var(--surface-muted)] py-4"
    >
      <div
        style={{ animationDuration: `${durationSeconds}s` }}
        className="display flex w-max animate-[ticker_48s_linear_infinite] text-[clamp(30px,3.6vw,52px)] whitespace-nowrap hover:[animation-play-state:paused] focus-within:[animation-play-state:paused] motion-reduce:animate-none"
      >
        {/* Primary accessible track */}
        <div className="flex shrink-0 items-center gap-7 pr-7">
          {loop.map((item, i) => (
            <span key={`${item.id}-${i}`} className="inline-flex items-center gap-7">
              <Link
                href={`/events/${item.id}`}
                className="transition-colors hover:text-[var(--red)] hover:underline hover:decoration-2 hover:underline-offset-4 focus-visible:text-[var(--red)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--red)]"
              >
                {item.label}
              </Link>
              <span aria-hidden="true" className="text-[var(--red)]">
                {'//'}
              </span>
            </span>
          ))}
        </div>

        {/* Seamless visual loop duplicate (hidden from screen readers & Tab order) */}
        <div aria-hidden="true" className="flex shrink-0 items-center gap-7 pr-7">
          {loop.map((item, i) => (
            <span key={`dup-${item.id}-${i}`} className="inline-flex items-center gap-7">
              <Link
                href={`/events/${item.id}`}
                tabIndex={-1}
                className="transition-colors hover:text-[var(--red)] hover:underline hover:decoration-2 hover:underline-offset-4"
              >
                {item.label}
              </Link>
              <span className="text-[var(--red)]">{'//'}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
