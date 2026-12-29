// What a portal screen shows to someone who may not open it: why, and the way back (or in).
import type { ReactNode } from 'react';
import Link from 'next/link';
import { LockIcon } from '@/components/Icons';

interface PortalGateProps {
  title: string;
  message: string;
  note?: string;
  back: { href: string; label: string };
  /** Replaces the default "go to my home" button, e.g. with a sign-in button. */
  action?: ReactNode;
}

export function PortalGate({ title, message, note, back, action }: PortalGateProps) {
  return (
    <div className="pb-24">
      <Link href={back.href} className="link mt-4 sm:mt-8">
        <span aria-hidden="true">←</span> {back.label}
      </Link>
      <section className="mt-10 grid gap-10 border-t border-[var(--ink)] pt-10 lg:grid-cols-[1.2fr_1fr]">
        <h1 className="display rise flex items-start gap-4 text-[clamp(52px,8vw,112px)]">
          <LockIcon className="mt-[0.15em] h-[0.45em] w-[0.45em] shrink-0 text-[var(--red)]" />
          <span>{title}</span>
        </h1>
        <div className="self-end">
          <p className="slab text-2xl leading-snug sm:text-3xl">{message}</p>
          {note && <p className="mt-3 text-[15px] font-semibold text-[var(--red)]">{note}</p>}
          <div className="mt-6">
            {action ?? (
              <Link href="/me" className="btn">
                {back.label}
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
