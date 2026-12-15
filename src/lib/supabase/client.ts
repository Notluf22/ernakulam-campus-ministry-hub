import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';

export const DEMO_ROLE_COOKIE_NAME = 'ekm_demo_role';

/**
 * Resolves the Supabase project URL.
 * Supports both NEXT_PUBLIC_SUPABASE_URL and server-only SUPABASE_URL
 * (provisioned automatically by the Vercel Marketplace Supabase integration).
 */
export function getSupabaseUrl(): string | null {
  const publicUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (publicUrl) return publicUrl;

  if (typeof window === 'undefined') {
    const serverUrl = process.env.SUPABASE_URL?.trim();
    if (serverUrl) return serverUrl;
  }

  return null;
}

/**
 * Resolves the public/publishable Supabase API key.
 * Supports BOTH legacy NEXT_PUBLIC_SUPABASE_ANON_KEY and the newer
 * NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (plus server-side equivalents).
 */
export function getSupabaseAnonKey(): string | null {
  const publicKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (publicKey) return publicKey;

  if (typeof window === 'undefined') {
    const serverKey =
      process.env.SUPABASE_ANON_KEY?.trim() ||
      process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
    if (serverKey) return serverKey;
  }

  return null;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseAnonKey());
}

/**
 * Demo Mode is STRICTLY disabled whenever:
 *  - NEXT_PUBLIC_DEMO_MODE is explicitly set to "false", OR
 *  - Supabase environment variables are configured.
 *
 * This guarantees Demo Mode & the Demo Role switcher can never appear in
 * production once Supabase is connected.
 */
export function isDemoMode(): boolean {
  if (process.env.NEXT_PUBLIC_DEMO_MODE?.trim().toLowerCase() === 'false') {
    return false;
  }
  if (isSupabaseConfigured()) {
    return false;
  }
  return true;
}

let browserClient: SupabaseClient | null = null;

export function createSupabaseBrowserClient(): SupabaseClient | null {
  if (isDemoMode()) {
    return null;
  }
  const url = getSupabaseUrl();
  const key = getSupabaseAnonKey();
  if (!url || !key) {
    return null;
  }
  if (!browserClient) {
    browserClient = createBrowserClient(url, key);
  }
  return browserClient;
}
