import { NextResponse } from 'next/server';
import { isDemoMode, isSupabaseConfigured } from '@/lib/supabase/client';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const startedAt = Date.now();
  const timestamp = new Date().toISOString();

  if (isDemoMode()) {
    return NextResponse.json(
      {
        ok: true,
        mode: 'demo',
        database: 'in-memory-demo',
        timestamp,
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        mode: 'supabase',
        error: 'Supabase environment variables are missing.',
        timestamp,
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json(
        {
          ok: false,
          mode: 'supabase',
          error: 'Supabase client unavailable',
          timestamp,
        },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    // Lightweight keep-alive ping against public.campuses to keep Supabase free tier active
    const { count, error } = await supabase
      .from('campuses')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true);

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          mode: 'supabase',
          error: error.message,
          latencyMs: Date.now() - startedAt,
          timestamp,
        },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        mode: 'supabase',
        database: 'connected',
        activeCampuses: count ?? 0,
        latencyMs: Date.now() - startedAt,
        timestamp,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        mode: 'supabase',
        error: err instanceof Error ? err.message : 'Health check failed',
        latencyMs: Date.now() - startedAt,
        timestamp,
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
