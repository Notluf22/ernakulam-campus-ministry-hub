import { NextResponse, type NextRequest } from 'next/server';
import { listPublicEvents } from '@/lib/data';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import type { EventFilters, EventType } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_TYPES = new Set<EventType>(['gathering', 'celebration']);
const VALID_RANGES = new Set<NonNullable<EventFilters['dateRange']>>([
  'today',
  'week',
  'month',
  'upcoming',
  'past',
  'all',
]);

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`api:events:${ip}`, 90, 60_000);

  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please slow down.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(limit.resetAfterSeconds),
        },
      },
    );
  }

  try {
    const params = request.nextUrl.searchParams;
    const campusId = params.get('campusId') || undefined;
    const campusCode = params.get('campus') || undefined;
    const rawType = params.get('type') as EventType | null;
    const rawRange = params.get('range') as EventFilters['dateRange'] | null;
    const search = params.get('q') || undefined;

    const filters: EventFilters = {
      campusId,
      campusCode,
      eventType: rawType && VALID_TYPES.has(rawType) ? rawType : undefined,
      dateRange: rawRange && VALID_RANGES.has(rawRange) ? rawRange : 'upcoming',
      search,
    };

    const events = await listPublicEvents(filters);

    return NextResponse.json(
      {
        events,
        count: events.length,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
          'X-RateLimit-Remaining': String(limit.remaining),
        },
      },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load events' },
      { status: 500 },
    );
  }
}
