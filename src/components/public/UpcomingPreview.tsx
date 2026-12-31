// Home's events preview: the next stop on a taped print, the few after it as short rows, then a way to every event.
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { formatTimeRange } from '@/lib/dates';
import { getLocalizedTitle, type EventWithCampus } from '@/lib/types';
import { Tape } from '@/components/photo/Photo';
import { getDateParts } from './EventCard';

const AFTER_COUNT = 3;

export async function UpcomingPreview({ upcoming }: { upcoming: EventWithCampus[] }) {
  const [tEvents, tLanding] = await Promise.all([getTranslations('events'), getTranslations('landing')]);
  const [next, ...rest] = upcoming;
  const after = rest.slice(0, AFTER_COUNT);
  const count = String(upcoming.length).padStart(2, '0');

  const typeLabel = (e: EventWithCampus) =>
    e.event_type === 'celebration' ? tEvents('typeCelebration') : tEvents('typeGathering');

  return (
    <section id="events" className="scroll-mt-24 pb-12 sm:pb-32">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--ink)] pb-4 sm:pb-5">
        <h2 className="display reveal text-[clamp(38px,6vw,88px)]">{tEvents('title')}</h2>
        <p className="text-[15px] font-semibold text-[var(--muted)]">
          <span className="text-[var(--red)]">{'//'}</span> {count} {tEvents('upcoming')}
        </p>
      </div>

      {!next ? (
        <div className="py-10 sm:py-14">
          <p className="slab text-3xl sm:text-4xl">{tEvents('noEventsTitle')}</p>
          <Link href="/events" className="btn mt-6">
            {tLanding('allEvents')}
          </Link>
        </div>
      ) : (
        <div className="grid gap-8 pt-6 sm:pt-12 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
          <NextStop event={next} kicker={tLanding('nextStop')} type={typeLabel(next)} cta={tEvents('viewDetails')} />

          <div className="flex min-w-0 flex-col">
            {after.length > 0 && (
              <>
                <p className="text-[15px] font-semibold text-[var(--muted)]">
                  <span className="text-[var(--red)]">{'//'}</span> {tLanding('thenAfter')}
                </p>
                <ul className="m-0 mt-3 list-none border-t border-[var(--ink)] p-0">
                  {after.map((e) => (
                    <li key={e.id}>
                      <ShortRow event={e} />
                    </li>
                  ))}
                </ul>
              </>
            )}
            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
              <Link href="/events" className="btn">
                {tLanding('allEvents')}
                <span className="opacity-70">({count})</span>
              </Link>
              <Link href="/events?view=calendar" className="link">
                {tLanding('seeCalendar')}
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/** The next event, printed big on a white slip taped to the page. */
function NextStop({ event, kicker, type, cta }: { event: EventWithCampus; kicker: string; type: string; cta: string }) {
  const date = getDateParts(event.event_date);
  const isCelebration = event.event_type === 'celebration';
  const meta = [formatTimeRange(event.start_time, event.end_time, 'en'), event.venue, event.campus?.short_name].filter(
    Boolean,
  );
  return (
    <Link
      href={`/events/${event.id}`}
      className={`group relative block -rotate-1 border-t-4 bg-[var(--print)] p-5 text-[var(--film)] shadow-[0_18px_40px_rgba(0,0,0,0.18)] transition-[rotate,translate] duration-300 ease-[var(--ease-editorial)] hover:-translate-y-1 hover:rotate-0 sm:p-10 ${
        isCelebration ? 'border-t-[var(--gold)]' : 'border-t-[var(--red)]'
      }`}
    >
      <Tape style={{ top: -16, left: '40%', transform: 'rotate(-3deg)' }} />
      <div className="flex flex-wrap items-center gap-2 text-[14px] font-semibold sm:text-[15px]">
        <span>
          <span className="text-[var(--red)]">{'//'}</span> {kicker}
        </span>
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${
            isCelebration
              ? 'border-[var(--gold)]/35 bg-[var(--gold-soft)] text-[var(--gold)]'
              : 'border-[var(--teal)]/35 bg-[var(--teal-soft)] text-[var(--teal)]'
          }`}
        >
          {type}
        </span>
      </div>
      <div className="mt-3 flex items-end gap-4 sm:mt-4">
        <span className="display text-[clamp(76px,18vw,176px)] leading-[0.8] sm:text-[clamp(110px,13vw,176px)]">{date.day}</span>
        <span className="pb-1 text-base leading-tight font-bold text-[var(--red)] sm:pb-2 sm:text-lg">
          {date.weekday}
          <br />
          {date.month}
        </span>
      </div>
      <h3 className="display mt-4 text-[clamp(30px,6vw,56px)] leading-[0.95] text-balance sm:mt-6 sm:text-[clamp(34px,3.8vw,56px)]">
        {getLocalizedTitle(event, 'en')}
      </h3>
      <p className="mt-3 text-[15px] sm:mt-4 sm:text-[17px]">
        {meta.map((part, i) => (
          <span key={i}>
            {i > 0 && (
              <span aria-hidden="true" className="px-1.5 text-[var(--red)]">
                /
              </span>
            )}
            <span className={i === 0 ? 'font-semibold' : 'opacity-70'}>{part}</span>
          </span>
        ))}
      </p>
      <span className="mt-5 inline-flex items-center gap-3 text-[15px] font-bold sm:mt-8">
        {cta}
        <span
          aria-hidden="true"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--film)] text-[var(--print)] transition-[translate,background-color] duration-200 ease-[var(--ease-editorial)] group-hover:translate-x-1 group-hover:bg-[var(--red)]"
        >
          →
        </span>
      </span>
    </Link>
  );
}

/** A following event as one short line: date, title, time and campus. */
function ShortRow({ event }: { event: EventWithCampus }) {
  const date = getDateParts(event.event_date);
  const accentColor =
    event.event_type === 'celebration' ? 'text-[var(--gold)]' : 'text-[var(--teal)]';
  return (
    <Link
      href={`/events/${event.id}`}
      className="group grid grid-cols-[52px_1fr_auto] items-center gap-4 border-b border-[var(--border)] py-3 transition-colors hover:bg-[var(--surface-muted)]/60 sm:py-4"
    >
      <span className="flex flex-col">
        <span className="display text-[38px] leading-[0.9]">{date.day}</span>
        <span className={`text-xs font-bold ${accentColor}`}>{date.weekday}</span>
      </span>
      <span className="min-w-0">
        <span className="display block truncate text-[24px] leading-[1] transition-transform duration-200 ease-[var(--ease-editorial)] group-hover:translate-x-1">
          {getLocalizedTitle(event, 'en')}
        </span>
        <span className="mt-1 block truncate text-sm text-[var(--muted)]">
          {formatTimeRange(event.start_time, event.end_time, 'en')}
          {event.campus?.short_name ? (
            <>
              <span aria-hidden="true" className="px-1.5 text-[var(--red)]">
                /
              </span>
              {event.campus.short_name}
            </>
          ) : null}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="text-xl transition-[translate,color] duration-200 ease-[var(--ease-editorial)] group-hover:translate-x-1 group-hover:text-[var(--red)]"
      >
        →
      </span>
    </Link>
  );
}
