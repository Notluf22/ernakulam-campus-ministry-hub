'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { updateAppSettingsAction } from '@/app/actions';
import { CheckIcon, LockIcon } from '@/components/Icons';
import { formatTimestamp } from '@/lib/dates';
import type { AppSettings } from '@/lib/types';

export interface AdminSettingsTabProps {
  settings: AppSettings;
}

export function AdminSettingsTab({ settings }: AdminSettingsTabProps) {
  const router = useRouter();
  const tAdmin = useTranslations('admin');
  const tCoord = useTranslations('coordinator');
  const tCommon = useTranslations('common');

  const [requireApproval, setRequireApproval] = useState(
    settings.require_approval_for_core_team_meetings,
  );
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  function handleToggle(nextValue: boolean) {
    setRequireApproval(nextValue);
    setFeedback(null);

    startTransition(async () => {
      const res = await updateAppSettingsAction({
        require_approval_for_core_team_meetings: nextValue,
      });
      if (!res.ok) {
        setRequireApproval(!nextValue);
        setFeedback({ type: 'err', text: res.error || 'Failed to update settings.' });
        return;
      }
      setFeedback({ type: 'ok', text: `${tCommon('save')} ✓` });
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
        {tAdmin('settingsTitle')}
      </h2>

      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.type === 'ok' && <CheckIcon className="h-4 w-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <LockIcon className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-sm font-semibold text-[var(--ink)]">
                {tAdmin('requireApprovalCoreLabel')}
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-[var(--muted)]">
              {tAdmin('requireApprovalCoreDesc')}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={requireApproval}
            disabled={isPending}
            onClick={() => handleToggle(!requireApproval)}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none disabled:opacity-50 ${
              requireApproval
                ? 'border-[var(--accent)] bg-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--surface-muted)]'
            }`}
          >
            <span className="sr-only">{tAdmin('requireApprovalCoreLabel')}</span>
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full transition-transform ${
                requireApproval
                  ? 'translate-x-5.5 bg-[var(--accent-ink)]'
                  : 'translate-x-0.5 bg-[var(--muted)]'
              }`}
            />
          </button>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-xs text-[var(--ink)]">
          {requireApproval
            ? tCoord('coreMeetingRequiresApprovalNote')
            : tCoord('coreMeetingAutoApproveNote')}
        </div>

        {settings.updated_at && (
          <p className="text-[11px] text-[var(--muted)]">
            {tAdmin('auditTime')}: {formatTimestamp(settings.updated_at, 'en')}
          </p>
        )}
      </section>
    </div>
  );
}
