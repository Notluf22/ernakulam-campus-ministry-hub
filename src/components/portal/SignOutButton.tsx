'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { clearPrivateSwCache } from '@/components/PwaRegister';

export interface SignOutButtonProps {
  isDemo: boolean;
  className?: string;
}

export function SignOutButton({ isDemo, className = '' }: SignOutButtonProps) {
  const router = useRouter();
  const tMe = useTranslations('me');
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  async function handleSignOut() {
    setLoading(true);
    try {
      clearPrivateSwCache();

      if (isDemo) {
        await fetch('/api/demo-role', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'public' }),
        });
      } else {
        const { createSupabaseBrowserClient } = await import('@/lib/supabase/client');
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          await supabase.auth.signOut();
        }
      }

      startTransition(() => {
        router.push('/me');
        router.refresh();
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading || isPending}
      className={`inline-flex min-h-[44px] items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 py-2 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] disabled:opacity-50 ${className}`}
    >
      {loading || isPending ? '...' : tMe('signOut')}
    </button>
  );
}
