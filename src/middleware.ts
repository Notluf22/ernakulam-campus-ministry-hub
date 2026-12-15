import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { DEFAULT_LOCALE, isValidLocale, LOCALE_COOKIE_NAME } from '@/i18n/locale';
import { getSupabaseAnonKey, getSupabaseUrl, isDemoMode } from '@/lib/supabase/client';

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  // English-only app: normalize any stale locale cookie to 'en'
  const existingLocale = request.cookies.get(LOCALE_COOKIE_NAME)?.value;
  if (existingLocale && !isValidLocale(existingLocale)) {
    response.cookies.set(LOCALE_COOKIE_NAME, DEFAULT_LOCALE, {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax',
    });
  }

  // Skip Supabase session refresh cleanly in demo mode or when unconfigured
  const supabaseUrl = getSupabaseUrl();
  const supabaseKey = getSupabaseAnonKey();
  if (isDemoMode() || !supabaseUrl || !supabaseKey) {
    return response;
  }

  // Zero-hop anonymous fast-path: skip Supabase auth round-trip if no session cookie exists
  const hasSupabaseSessionCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-'));
  if (!hasSupabaseSessionCookie) {
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: { name: string; value: string; options?: CookieOptions }[],
      ) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // Refresh session if expired — ignore network errors gracefully
  try {
    await supabase.auth.getUser();
  } catch {
    // Allow request to proceed cleanly if Supabase is unreachable
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|sw\\.js|manifest\\.webmanifest|offline\\.html|icons/|fonts/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2)$).*)',
  ],
};
