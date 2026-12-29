// The header every portal screen shares: back to Me, a kicker, a big title, a short intro, one main action and live counts.
import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { LockIcon } from '@/components/Icons';
import { SplitWords, afterWords } from '@/components/motion/SplitWords';

export interface PortalStat {
  label: string;
  value: number;
  /** Draws the number in red: something here waits on this person. */
  attention?: boolean;
  href?: string;
}

interface PortalHeaderProps {
  back: { href: string; label: string };
  kicker?: ReactNode;
  title: string;
  intro?: string;
  action?: { href: string; label: string };
  stats?: PortalStat[];
  /** Shows a lock and "team only" line for screens the public never sees. */
  privateNote?: string;
}

const START = 60;
const STEP = 70;

export function PortalHeader({ back, kicker, title, intro, action, stats, privateNote }: PortalHeaderProps) {
  const afterTitle = afterWords(title, START, STEP);
  const at = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

  return (
    <header className="border-b border-[var(--ink)] pt-4 pb-10 sm:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link href={back.href} className="link">
          <span aria-hidden="true">←</span> {back.label}
        </Link>
        {privateNote && (
          <p className="flex items-center gap-2 text-[15px] font-semibold">
            <LockIcon className="h-3.5 w-3.5 text-[var(--red)]" />
            {privateNote}
          </p>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div className="min-w-0 flex-[1_1_520px]">
          {kicker && (
            <p className="in text-[15px] font-semibold text-[var(--muted)]" style={at(0)}>
              {kicker}
            </p>
          )}
          <h1 className="display mt-2 text-[clamp(56px,9vw,128px)]">
            <SplitWords text={title} start={START} step={STEP} tail={<span className="text-[var(--red)]">.</span>} />
          </h1>
        </div>
        {(intro || action) && (
          <div className="in flex max-w-[36ch] flex-col items-start gap-5" style={at(afterTitle + 80)}>
            {intro && <p className="text-[17px] leading-relaxed text-[var(--muted)]">{intro}</p>}
            {action && (
              <Link href={action.href} className="btn">
                <span aria-hidden="true">+</span> {action.label}
              </Link>
            )}
          </div>
        )}
      </div>

      {stats && stats.length > 0 && (
        <dl
          className="in mt-10 grid grid-cols-2 border-t border-[var(--ink)] sm:grid-cols-4"
          style={at(afterTitle + 160)}
        >
          {stats.map((s, i) => {
            const body = (
              <>
                <dt className="text-sm font-semibold text-[var(--muted)]">{s.label}</dt>
                <dd
                  className={`display mt-1 text-[clamp(44px,5vw,64px)] leading-none tabular-nums ${
                    s.attention ? 'text-[var(--red)]' : ''
                  }`}
                >
                  {String(s.value).padStart(2, '0')}
                </dd>
              </>
            );
            const cell = `flex flex-col-reverse justify-end gap-0 py-4 pr-4 ${
              i % 2 === 1 ? 'pl-4 border-l border-[var(--border)]' : ''
            } ${i > 0 ? 'sm:pl-4 sm:border-l sm:border-[var(--border)]' : ''} ${
              i > 1 ? 'border-t border-[var(--border)] sm:border-t-0' : ''
            }`;
            return s.href ? (
              <Link key={s.label} href={s.href} className={`${cell} group transition-colors hover:bg-[var(--surface-muted)]`}>
                {body}
              </Link>
            ) : (
              <div key={s.label} className={cell}>
                {body}
              </div>
            );
          })}
        </dl>
      )}
    </header>
  );
}
