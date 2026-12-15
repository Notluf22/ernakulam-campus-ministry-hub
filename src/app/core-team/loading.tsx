export default function CoreTeamLoading() {
  return (
    <div className="space-y-8" role="status" aria-busy="true">
      <div className="animate-pulse border-b border-[var(--border)] pt-6 pb-8 sm:pt-10 sm:pb-10">
        <div className="space-y-3">
          <div className="h-5 w-36 rounded-full bg-[var(--surface-muted)]" />
          <div className="h-11 w-56 rounded-lg bg-[var(--surface-muted)] sm:h-14" />
          <div className="h-4 w-80 max-w-full rounded bg-[var(--surface-muted)]/70" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm"
            aria-hidden="true"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="h-4 w-24 rounded bg-[var(--surface-muted)]" />
                <div className="h-5 w-16 rounded-full bg-[var(--surface-muted)]/70" />
              </div>
              <div className="h-5 w-3/4 rounded bg-[var(--surface-muted)]" />
              <div className="h-3.5 w-1/2 rounded bg-[var(--surface-muted)]/70" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
