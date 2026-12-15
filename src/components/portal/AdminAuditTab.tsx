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
      pill: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      dot: 'bg-emerald-500',
    };
  }
  if (action.includes('rejected') || action.includes('deleted') || action.includes('revoked')) {
    return {
      pill: 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300',
      dot: 'bg-rose-500',
    };
  }
  if (action.includes('cancelled')) {
    return {
      pill: 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]',
      dot: 'bg-rose-500',
    };
  }
  if (action.includes('settings') || action.includes('profile') || action.includes('invite')) {
    return {
      pill: 'border-indigo-500/25 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
      dot: 'bg-indigo-500',
    };
  }
  return {
    pill: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    dot: 'bg-amber-500',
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
      <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
        {tAdmin('auditTitle')} · {String(logs.length).padStart(2, '0')}
      </h2>

      {logs.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-8 text-center text-sm text-[var(--muted)]">
          {tAdmin('auditEmpty')}
        </div>
      ) : (
        <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
          {logs.map((log) => {
            const metaSummary = formatMetadataSummary(log.metadata);
            const badge = actionBadgeClasses(log.action);
            return (
              <article key={log.id} className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${badge.pill}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                    {log.action}
                  </span>
                  <span className="text-[11px] text-[var(--muted)] tabular-nums">
                    {formatTimestamp(log.created_at, 'en')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-[var(--muted)]">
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
                  <p className="rounded-lg bg-[var(--surface-muted)] px-3 py-1.5 font-mono text-[11px] text-[var(--muted)] break-words">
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
