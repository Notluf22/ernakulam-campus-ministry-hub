export default function AdminLoading() {
  return (
    <div className="space-y-8" role="status" aria-busy="true">
      <div className="animate-pulse border-b border-[var(--border)] pt-6 pb-8 sm:pt-10 sm:pb-10">
        <div className="space-y-3">
          <div className="h-3 w-32 rounded bg-[var(--surface-muted)]" />
          <div className="h-11 w-44 rounded-lg bg-[var(--surface-muted)] sm:h-14" />
        </div>
      </div>

      <div className="grid animate-pulse grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
            aria-hidden="true"
          >
            <div className="h-3 w-20 rounded bg-[var(--surface-muted)]/70" />
            <div className="mt-3 h-8 w-12 rounded bg-[var(--surface-muted)]" />
          </div>
        ))}
      </div>

      <div className="flex animate-pulse gap-2 overflow-hidden border-b border-[var(--border)] pb-4">
        <div className="h-10 w-28 shrink-0 rounded-full bg-[var(--surface-muted)]" />
        <div className="h-10 w-24 shrink-0 rounded-full bg-[var(--surface-muted)]/70" />
        <div className="h-10 w-32 shrink-0 rounded-full bg-[var(--surface-muted)]/70" />
        <div className="h-10 w-28 shrink-0 rounded-full bg-[var(--surface-muted)]/70" />
      </div>

      <div className="animate-pulse divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 p-5">
            <div className="space-y-2">
              <div className="h-4 w-52 rounded bg-[var(--surface-muted)]" />
              <div className="h-3.5 w-36 rounded bg-[var(--surface-muted)]/70" />
            </div>
            <div className="h-9 w-24 rounded-full bg-[var(--surface-muted)]/70" />
          </div>
        ))}
      </div>
    </div>
  );
}
