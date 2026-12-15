export function EventCardSkeleton() {
  return (
    <div
      className="animate-pulse overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm"
      aria-hidden="true"
    >
      <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
        <div className="space-y-1.5">
          <div className="h-4 w-20 rounded bg-[var(--surface-muted)]" />
          <div className="h-3 w-28 rounded bg-[var(--surface-muted)]/70" />
        </div>
        <div className="h-6 w-16 rounded-full bg-[var(--surface-muted)]" />
      </div>
      <div className="space-y-3 p-5">
        <div className="h-3 w-24 rounded bg-[var(--surface-muted)]/70" />
        <div className="h-6 w-4/5 rounded bg-[var(--surface-muted)]" />
        <div className="h-4 w-full rounded bg-[var(--surface-muted)]/70" />
        <div className="h-4 w-2/3 rounded bg-[var(--surface-muted)]/70" />
      </div>
      <div className="flex items-center justify-between border-t border-[var(--border)] px-5 py-3.5">
        <div className="h-4 w-36 rounded bg-[var(--surface-muted)]/70" />
        <div className="h-9 w-9 rounded-full bg-[var(--surface-muted)]" />
      </div>
    </div>
  );
}

export function EventsFeedSkeleton() {
  return (
    <div className="space-y-8" role="status" aria-busy="true">
      <div className="animate-pulse space-y-4 border-b border-[var(--border)] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <div className="h-10 w-28 rounded-full bg-[var(--surface-muted)]" />
            <div className="h-10 w-28 rounded-full bg-[var(--surface-muted)]/70" />
          </div>
          <div className="h-10 w-60 max-w-full rounded-full bg-[var(--surface-muted)]/70" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-24 rounded-full bg-[var(--surface-muted)]/70" />
          <div className="h-9 w-28 rounded-full bg-[var(--surface-muted)]/70" />
          <div className="h-9 w-24 rounded-full bg-[var(--surface-muted)]/70" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <EventCardSkeleton />
        <EventCardSkeleton />
        <EventCardSkeleton />
        <EventCardSkeleton />
      </div>
    </div>
  );
}
