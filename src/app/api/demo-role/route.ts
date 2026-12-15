import { NextResponse, type NextRequest } from 'next/server';
import { isValidDemoRole } from '@/lib/demo-data';
import { DEMO_ROLE_COOKIE_NAME, isDemoMode } from '@/lib/supabase/client';

export async function POST(request: NextRequest) {
  if (!isDemoMode()) {
    return NextResponse.json(
      { error: 'Demo role switching is disabled outside Demo Mode.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const body = (await request.json()) as { role?: string };
    if (!isValidDemoRole(body?.role)) {
      return NextResponse.json(
        { error: 'Invalid role. Expected public, core_team, coordinator, or admin.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const response = NextResponse.json(
      { ok: true, role: body.role },
      { headers: { 'Cache-Control': 'no-store' } },
    );
    response.cookies.set(DEMO_ROLE_COOKIE_NAME, body.role, {
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
      sameSite: 'lax',
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
