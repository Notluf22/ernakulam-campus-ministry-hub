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
      <h2 className="display text-[clamp(36px,4.4vw,56px)]">
        {tAdmin('settingsTitle')}
      </h2>

      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-t border-[var(--ink)] ${
            feedback.type === 'ok'
              ? 'border-[var(--ink)] text-[var(--ink)]'
              : 'border-[var(--red)] text-[var(--red)]'
          }`}
        >
          {feedback.type === 'ok' && <CheckIcon className="h-4 w-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      <section className="py-6 space-y-5 border-t border-[var(--ink)]">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <LockIcon className="h-4 w-4 text-[var(--ink)]" />
              <h3 className="text-sm font-semibold text-[var(--ink)]">
                {tAdmin('requireApprovalCoreLabel')}
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-[var(--muted)]">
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

        <div className="bg-[var(--surface-muted)] px-4 py-3 text-sm text-[var(--ink)]">
          {requireApproval
            ? tCoord('coreMeetingRequiresApprovalNote')
            : tCoord('coreMeetingAutoApproveNote')}
        </div>

        {settings.updated_at && (
          <p className="text-[13px] text-[var(--muted)]">
            {tAdmin('auditTime')}: {formatTimestamp(settings.updated_at, 'en')}
          </p>
        )}
      </section>
    </div>
  );
}
