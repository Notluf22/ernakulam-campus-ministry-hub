export default function MassLoading() {
  return (
    <div className="space-y-8 sm:space-y-12" role="status" aria-busy="true">
      <div className="animate-pulse border-b border-[var(--border)] pt-6 pb-8 sm:pt-12 sm:pb-12">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3">
            <div className="h-3 w-36 rounded bg-[var(--surface-muted)]" />
            <div className="h-12 w-64 rounded-lg bg-[var(--surface-muted)] sm:h-16 sm:w-80" />
          </div>
          <div className="h-4 w-72 max-w-full rounded bg-[var(--surface-muted)]/70" />
        </div>
      </div>

      <div className="animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm sm:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl flex-1 space-y-4">
            <div className="h-7 w-32 rounded-full bg-[var(--surface-muted)]" />
            <div className="h-9 w-3/4 rounded-lg bg-[var(--surface-muted)]" />
            <div className="h-4 w-full rounded bg-[var(--surface-muted)]/70" />
          </div>
          <div className="w-full space-y-2.5 lg:w-[290px]">
            <div className="h-[54px] w-full rounded-full bg-[var(--surface-muted)]" />
            <div className="h-11 w-full rounded-full bg-[var(--surface-muted)]/70" />
          </div>
        </div>
      </div>
    </div>
  );
}
