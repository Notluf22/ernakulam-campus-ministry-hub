import { NextResponse, type NextRequest } from 'next/server';
import { isDemoMode } from '@/lib/supabase/client';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Strictly validates the post-login `next` redirect path against open redirects.
 * Only relative internal paths starting with a single `/` are permitted.
 */
function sanitizeNextPath(raw: string | null): string {
  if (!raw) return '/me';
  const trimmed = raw.trim();

  // Must start with a single slash; reject protocol-relative (//), backslashes,
  // control characters, or scheme-like payloads
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(trimmed)
  ) {
    return '/me';
  }

  try {
    const sentinelOrigin = 'https://ekm-jy-hub.invalid';
    const parsed = new URL(trimmed, sentinelOrigin);
    if (parsed.origin !== sentinelOrigin) {
      return '/me';
    }
    if (!parsed.pathname.startsWith('/') || parsed.pathname.startsWith('//')) {
      return '/me';
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return '/me';
  }
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const oauthError = searchParams.get('error');
  const nextPath = sanitizeNextPath(searchParams.get('next'));

  if (isDemoMode()) {
    return NextResponse.redirect(new URL(nextPath, origin));
  }

  if (oauthError) {
    return NextResponse.redirect(new URL('/me?authError=1', origin));
  }

  if (code) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(new URL(nextPath, origin));
      }
    }
  }

  return NextResponse.redirect(new URL('/me?authError=1', origin));
}
