import { NextResponse, type NextRequest } from 'next/server';
import { getEventById } from '@/lib/data';
import { generateEventIcs } from '@/lib/ics';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getSiteUrl } from '@/lib/site-url';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`api:ics:${ip}`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.resetAfterSeconds) },
      },
    );
  }

  const { id } = await context.params;
  if (!id || id.length > 100) {
    return NextResponse.json({ error: 'Invalid event ID' }, { status: 400 });
  }

  const event = await getEventById(id);
  if (!event) {
    return NextResponse.json({ error: 'Event not found' }, { status: 404 });
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || request.nextUrl.origin || getSiteUrl();
  const icsBody = generateEventIcs(event, siteUrl);
  const safeSlug = (event.title_en || event.campus?.code || 'event')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

  const isPrivate = event.visibility === 'core_team';

  return new NextResponse(icsBody, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${safeSlug || 'campus-event'}.ics"`,
      'Cache-Control': isPrivate ? 'private, no-store' : 'public, max-age=300',
    },
  });
}
