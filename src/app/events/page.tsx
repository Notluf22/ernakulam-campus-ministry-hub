// Events: every public stop with search, campus, type and date filters, as a list or a month calendar.
import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { loadPublicFeed } from '@/lib/public-feed';
import { SplitWords, afterWords } from '@/components/motion/SplitWords';
import { EventsFeedClient, type ViewMode } from '@/components/public/EventsFeedClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const tEvents = await getTranslations('events');
  return { title: tEvents('pageTitle'), description: tEvents('pageIntro') };
}

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const [tEvents, feed, params] = await Promise.all([getTranslations('events'), loadPublicFeed(), searchParams]);
  const initialView: ViewMode = params.view === 'calendar' ? 'calendar' : 'list';
  const title = tEvents('pageTitle');
  const at = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;
  const titleDone = afterWords(title, 60, 70);

  return (
    <div className="pb-24">
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6 pt-6 pb-10 sm:pt-12 sm:pb-14">
        <h1 className="display text-[clamp(64px,11vw,168px)]">
          <SplitWords text={title} start={60} step={70} />
          <span className="in inline-block text-[var(--red)]" style={at(titleDone + 150)}>
            .
          </span>
        </h1>
        <div className="in max-w-[30ch] pb-3" style={at(titleDone)}>
          <p className="display text-[56px] leading-none text-[var(--red)]">
            {String(feed.upcoming.length).padStart(2, '0')}
          </p>
          <p className="mt-2 text-[17px] leading-relaxed text-[var(--muted)]">{tEvents('pageIntro')}</p>
        </div>
      </header>

      <EventsFeedClient
        events={feed.events}
        campuses={feed.campuses}
        todayIst={feed.todayIst}
        isTeamMember={feed.isTeamMember}
        coreTeamCount={feed.coreTeamCount}
        initialView={initialView}
      />
    </div>
  );
}
