export default function MeLoading() {
  return (
    <div className="space-y-8" role="status" aria-busy="true">
      <div className="animate-pulse border-b border-[var(--border)] pt-6 pb-8 sm:pt-10 sm:pb-10">
        <div className="space-y-3">
          <div className="h-3 w-28 rounded bg-[var(--surface-muted)]" />
          <div className="h-11 w-48 rounded-lg bg-[var(--surface-muted)] sm:h-14" />
        </div>
      </div>

      <div className="animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-[var(--surface-muted)]" />
            <div className="space-y-2">
              <div className="h-5 w-44 rounded bg-[var(--surface-muted)]" />
              <div className="h-3.5 w-56 rounded bg-[var(--surface-muted)]/70" />
            </div>
          </div>
          <div className="h-11 w-32 rounded-full bg-[var(--surface-muted)]" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {Array.from({ length: 2 }).map((_, idx) => (
          <div
            key={idx}
            className="animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm"
            aria-hidden="true"
          >
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <div className="h-5 w-40 rounded bg-[var(--surface-muted)]" />
                <div className="h-3.5 w-56 rounded bg-[var(--surface-muted)]/70" />
              </div>
              <div className="h-9 w-9 rounded-full bg-[var(--surface-muted)]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
