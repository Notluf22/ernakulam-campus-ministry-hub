import { ImageResponse } from 'next/og';
import { getEventById } from '@/lib/data';
import { formatEventDate, formatTimeRange } from '@/lib/dates';

export const alt = 'Jesus Youth Ernakulam Campus Ministry';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default async function EventOpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const event = await getEventById(id);

  // Privacy guard: NEVER render private Core Team or unapproved event details in OG images
  const isSafePublic =
    Boolean(event) &&
    event?.visibility === 'public' &&
    (event.status === 'approved' || event.status === 'cancelled');

  if (!isSafePublic || !event) {
    return new ImageResponse(
      (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '64px',
            background: '#eceae6',
            color: '#1F1E1B',
            fontFamily: 'sans-serif',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '2px solid #E5DFD5',
              paddingBottom: '24px',
            }}
          >
            <span
              style={{
                fontSize: '20px',
                fontWeight: 700,
                letterSpacing: '0.14em',
                color: '#111111',
              }}
            >
              JESUS YOUTH · ERNAKULAM
            </span>
            <span style={{ fontSize: '18px', color: '#5E5A53' }}>
              CAMPUS MINISTRY
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div
              style={{
                fontSize: '64px',
                fontWeight: 700,
                lineHeight: 1.04,
                letterSpacing: '-0.035em',
                color: '#1F1E1B',
              }}
            >
              Jesus Youth Ernakulam Campus Ministry
            </div>
            <div style={{ fontSize: '26px', color: '#5E5A53' }}>
              Gatherings, celebrations, and fellowship across Ernakulam campuses.
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              borderTop: '2px solid #E5DFD5',
              paddingTop: '24px',
              fontSize: '18px',
              color: '#5E5A53',
              letterSpacing: '0.1em',
            }}
          >
            <span>EVENTS · MASS & PRAYER · CAMPUSES</span>
            <span style={{ color: '#d7261e', fontWeight: 700 }}>↗</span>
          </div>
        </div>
      ),
      { ...size },
    );
  }

  const title = (
    event.title_en?.trim() ||
    event.campus?.name_en ||
    'Campus Ministry Event'
  ).slice(0, 92);
  const dateLabel = formatEventDate(event.event_date, 'en', {
    weekday: 'long',
    includeYear: true,
  });
  const timeLabel = formatTimeRange(event.start_time, event.end_time, 'en');
  const campusLabel = event.campus
    ? `${event.campus.short_name} — ${event.campus.name_en}`
    : 'Jesus Youth Ernakulam Campus Ministry';
  const isCancelled = event.status === 'cancelled';

  const badgeText = isCancelled
    ? 'CANCELLED'
    : event.event_type === 'celebration'
      ? 'CELEBRATION'
      : 'PRAYER GATHERING';

  const badgeBg = isCancelled ? '#BE123C' : '#111111';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '56px 64px',
          background: '#eceae6',
          color: '#1F1E1B',
          fontFamily: 'sans-serif',
        }}
      >
        {/* Top Row: Brand + Deep Pine-Slate Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            borderBottom: '2px solid #E5DFD5',
            paddingBottom: '24px',
          }}
        >
          <span
            style={{
              fontSize: '20px',
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: '#111111',
            }}
          >
            JESUS YOUTH ERNAKULAM CAMPUS MINISTRY
          </span>

          <div
            style={{
              display: 'flex',
              padding: '10px 24px',
              borderRadius: '999px',
              background: badgeBg,
              color: '#eceae6',
              fontSize: '18px',
              fontWeight: 700,
              letterSpacing: '0.1em',
            }}
          >
            {badgeText}
          </div>
        </div>

        {/* Center: Event Title & Campus */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div
            style={{
              fontSize: '58px',
              fontWeight: 700,
              lineHeight: 1.06,
              letterSpacing: '-0.035em',
              color: '#1F1E1B',
              textDecoration: isCancelled ? 'line-through' : 'none',
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: '26px', fontWeight: 500, color: '#5E5A53' }}>
            {campusLabel}
          </div>
        </div>

        {/* Bottom Hairline Metadata Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            borderTop: '2px solid #E5DFD5',
            paddingTop: '24px',
            fontSize: '22px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontWeight: 700, color: '#1F1E1B' }}>{dateLabel}</span>
            <span style={{ color: '#5E5A53' }}>{timeLabel}</span>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: '6px',
              maxWidth: '520px',
            }}
          >
            <span style={{ fontWeight: 700, color: '#1F1E1B' }}>
              {event.venue.slice(0, 48)}
            </span>
            <span
              style={{
                color: '#111111',
                fontSize: '18px',
                fontWeight: 600,
                letterSpacing: '0.08em',
              }}
            >
              JESUS YOUTH · ERNAKULAM
            </span>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
