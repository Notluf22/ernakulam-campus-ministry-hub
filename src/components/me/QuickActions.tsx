// Shortcuts for this role, as big tappable tiles; the first is the main thing this role does.
import Link from 'next/link';

export interface QuickAction {
  href: string;
  label: string;
  note: string;
}

export function QuickActions({ title, actions }: { title: string; actions: QuickAction[] }) {
  return (
    <section aria-labelledby="shortcuts-title">
      <h2 id="shortcuts-title" className="display text-[clamp(36px,4.4vw,60px)]">
        {title}
      </h2>
      <ul className="m-0 mt-4 grid list-none grid-cols-2 gap-3 p-0 lg:grid-cols-3">
        {actions.map((a, i) => (
          <li key={a.href} className="min-w-0">
            <Link
              href={a.href}
              className={`group flex h-full min-h-[132px] flex-col justify-between gap-4 border p-4 transition-[translate,background-color] duration-200 ease-[var(--ease-editorial)] hover:-translate-y-0.5 sm:p-5 ${
                i === 0
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]'
                  : 'border-[var(--ink)] hover:bg-[var(--surface-muted)]'
              }`}
            >
              <span className="display text-[24px] leading-[0.95] sm:text-[30px]">{a.label}</span>
              <span className="flex items-end justify-between gap-2">
                <span className={`text-sm leading-snug ${i === 0 ? 'opacity-75' : 'text-[var(--muted)]'}`}>
                  {a.note}
                </span>
                <span
                  aria-hidden="true"
                  className={`text-xl transition-transform duration-200 group-hover:translate-x-1 ${
                    i === 0 ? 'text-[var(--red-on-film)]' : 'text-[var(--red)]'
                  }`}
                >
                  →
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
