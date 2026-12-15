'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import type { DemoRole } from '@/lib/types';

export function SignInButton() {
  const tMe = useTranslations('me');
  const tErrors = useTranslations('errors');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogleSignIn() {
    setError(null);
    setLoading(true);
    try {
      const { createSupabaseBrowserClient } = await import('@/lib/supabase/client');
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setError('Authentication is not configured in this environment.');
        setLoading(false);
        return;
      }

      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });

      if (authError) {
        setError(authError.message || tErrors('generic'));
        setLoading(false);
      }
    } catch {
      setError(tErrors('networkError'));
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={loading}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-3 rounded-full bg-[var(--accent)] px-6 py-3 text-sm font-medium text-[var(--accent-ink)] shadow-xs transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.27 14.29A7.12 7.12 0 0 1 4.9 12c0-.79.14-1.56.37-2.29V6.62H1.29A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l3.98-3.09Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
          />
        </svg>
        <span>{loading ? '...' : tMe('signInWithGoogle')}</span>
      </button>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export function DemoRoleQuickPicker({ currentRole }: { currentRole: DemoRole }) {
  const router = useRouter();
  const tMe = useTranslations('me');
  const [isPending, startTransition] = useTransition();

  async function selectRole(role: DemoRole) {
    await fetch('/api/demo-role', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    });
    startTransition(() => {
      router.refresh();
    });
  }

  const options: { role: DemoRole; label: string; desc: string }[] = [
    {
      role: 'core_team',
      label: tMe('demoRoleCoreTeam'),
      desc: tMe('coreTeamMeetingsTitle'),
    },
    {
      role: 'coordinator',
      label: tMe('demoRoleCoordinator'),
      desc: tMe('coordinatorPortalDesc'),
    },
    {
      role: 'admin',
      label: tMe('demoRoleAdmin'),
      desc: tMe('adminDashboardDesc'),
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {options.map((opt) => {
        const active = currentRole === opt.role;
        return (
          <button
            key={opt.role}
            type="button"
            disabled={isPending}
            onClick={() => selectRole(opt.role)}
            className={`flex min-h-[72px] flex-col items-start justify-center rounded-xl border p-4 text-left transition-colors ${
              active
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)]'
            }`}
          >
            <span className="text-sm font-semibold tracking-tight">{opt.label}</span>
            <span
              className={`mt-1 text-xs line-clamp-2 ${
                active ? 'opacity-80' : 'text-[var(--muted)]'
              }`}
            >
              {opt.desc}
            </span>
          </button>
        );
      })}
    </div>
  );
}
