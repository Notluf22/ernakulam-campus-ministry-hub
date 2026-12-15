import { NextResponse, type NextRequest } from 'next/server';
import { getCurrentSession, getVisitAssignmentById } from '@/lib/data';
import { generateVisitReminderIcs } from '@/lib/ics';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getSiteUrl } from '@/lib/site-url';
import { isActiveTeamRole } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`api:visits-ics:${ip}`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      {
        status: 429,
        headers: {
          'Retry-After': String(limit.resetAfterSeconds),
          'Cache-Control': 'private, no-store',
        },
      },
    );
  }

  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  if (!isActiveTeamRole(session.profile.role, session.profile.is_active)) {
    return NextResponse.json(
      { error: 'Forbidden' },
      { status: 403, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const { id } = await context.params;
  if (!id || id.length > 100) {
    return NextResponse.json(
      { error: 'Invalid visit assignment ID' },
      { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const assignment = await getVisitAssignmentById(id);
  if (!assignment || !assignment.event) {
    return NextResponse.json(
      { error: 'Visit assignment not found' },
      { status: 404, headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    request.nextUrl.origin ||
    getSiteUrl();

  const icsBody = generateVisitReminderIcs(assignment.event, assignment, siteUrl);
  const safeSlug = (
    assignment.event.campus?.code ||
    assignment.event.title_en ||
    'event'
  )
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

  return new NextResponse(icsBody, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="campus-visit-${safeSlug || 'reminder'}.ics"`,
      'Cache-Control': 'private, no-store',
      'X-Private-Data': 'true',
    },
  });
}
