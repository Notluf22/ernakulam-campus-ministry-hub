'use client';

import { useTranslations } from 'next-intl';
import { formatTimestamp } from '@/lib/dates';
import type { AuditLog } from '@/lib/types';

export interface AdminAuditTabProps {
  logs: AuditLog[];
}

function actionBadgeClasses(action: string): { pill: string; dot: string } {
  if (action.includes('approved')) {
    return {
      pill: 'border-[var(--ink)] text-[var(--ink)]',
      dot: 'bg-[var(--ink)]',
    };
  }
  if (action.includes('rejected') || action.includes('deleted') || action.includes('revoked')) {
    return {
      pill: 'border-[var(--red)] text-[var(--red)]',
      dot: 'bg-[var(--red)]',
    };
  }
  if (action.includes('cancelled')) {
    return {
      pill: 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]',
      dot: 'bg-[var(--red)]',
    };
  }
  if (action.includes('settings') || action.includes('profile') || action.includes('invite')) {
    return {
      pill: 'border-[var(--ink)] text-[var(--ink)]',
      dot: 'bg-[var(--ink)]',
    };
  }
  return {
    pill: 'border-[var(--red)] text-[var(--red)]',
    dot: 'bg-[var(--red)]',
  };
}

function formatMetadataSummary(metadata: Record<string, unknown>): string | null {
  const entries = Object.entries(metadata || {}).filter(
    ([, v]) => v !== null && v !== undefined && v !== '',
  );
  if (entries.length === 0) return null;
  return entries
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
    .join(' · ');
}

export function AdminAuditTab({ logs }: AdminAuditTabProps) {
  const tAdmin = useTranslations('admin');

  return (
    <div className="space-y-5">
      <h2 className="display text-[clamp(36px,4.4vw,56px)]">
        {tAdmin('auditTitle')}{' '}<span className="text-[var(--red)]">{String(logs.length).padStart(2, '0')}</span>
      </h2>

      {logs.length === 0 ? (
        <div className="bg-[var(--surface-muted)] p-8 text-center text-sm text-[var(--muted)]">
          {tAdmin('auditEmpty')}
        </div>
      ) : (
        <div className="divide-y divide-[var(--border)] border-y border-[var(--ink)]">
          {logs.map((log) => {
            const metaSummary = formatMetadataSummary(log.metadata);
            const badge = actionBadgeClasses(log.action);
            return (
              <article key={log.id} className="py-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--muted)] ${badge.pill}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                    {log.action}
                  </span>
                  <span className="text-[13px] text-[var(--muted)] tabular-nums">
                    {formatTimestamp(log.created_at, 'en')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm text-[var(--muted)]">
                  <span>
                    <strong className="font-medium text-[var(--ink)]">
                      {tAdmin('auditActor')}:
                    </strong>{' '}
                    {log.actor_email || 'System'}
                  </span>
                  <span>
                    <strong className="font-medium text-[var(--ink)]">
                      {tAdmin('auditEntity')}:
                    </strong>{' '}
                    {log.entity_type} ({log.entity_id.slice(0, 10)})
                  </span>
                </div>

                {metaSummary && (
                  <p className="rounded-lg bg-[var(--surface-muted)] px-3 py-1.5 font-mono text-[13px] text-[var(--muted)] break-words">
                    {metaSummary}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
