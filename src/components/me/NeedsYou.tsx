// "Needs you": the few things waiting on this person, each with a big count and a link to act on it.
import Link from 'next/link';

export interface NeedItem {
  key: string;
  count: number | null;
  title: string;
  body: string;
  href: string;
  /** action = waiting on this person; info = good to know, nothing to do. */
  tone: 'action' | 'info';
}

export function NeedsYou({ title, items, allClear }: { title: string; items: NeedItem[]; allClear: string }) {
  return (
    <section aria-labelledby="needs-title">
      <h2 id="needs-title" className="display text-[clamp(36px,4.4vw,60px)]">
        {title}
      </h2>
      {items.length === 0 ? (
        <p className="slab mt-4 border-t border-[var(--ink)] pt-5 text-2xl leading-snug">{allClear}</p>
      ) : (
        <ul className="m-0 mt-4 list-none border-t border-[var(--ink)] p-0">
          {items.map((item) => (
            <li key={item.key}>
              <Link
                href={item.href}
                className="group grid grid-cols-[72px_1fr_auto] items-center gap-4 border-b border-[var(--border)] py-5 sm:grid-cols-[96px_1fr_auto]"
              >
                <span
                  aria-hidden="true"
                  className={`display text-[52px] leading-none sm:text-[64px] ${
                    item.tone === 'action' ? 'text-[var(--red)]' : 'text-[var(--muted)]'
                  }`}
                >
                  {item.count === null ? '!' : String(item.count).padStart(2, '0')}
                </span>
                <span className="min-w-0">
                  <span className="block text-lg leading-snug font-bold">{item.title}</span>
                  <span className="mt-1 block text-[15px] leading-relaxed text-[var(--muted)]">{item.body}</span>
                </span>
                <span
                  aria-hidden="true"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--ink)] text-[var(--bg)] transition-[translate,background-color] duration-200 ease-[var(--ease-editorial)] group-hover:translate-x-1 group-hover:bg-[var(--red)]"
                >
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
