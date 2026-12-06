/** Lightweight content-only fallback — never replace the ERP shell. */
export function RouteFallback(): JSX.Element {
  return (
    <div className="flex min-h-[12rem] flex-1 flex-col gap-3 p-1" aria-busy="true" aria-label="Loading page">
      <div className="h-3 w-28 animate-pulse rounded bg-[color-mix(in_srgb,var(--muted)_25%,transparent)] dark:bg-slate-800" />
      <div className="h-8 w-full max-w-md animate-pulse rounded-lg bg-[color-mix(in_srgb,var(--muted)_18%,transparent)] dark:bg-slate-800/80" />
      <div className="grid flex-1 gap-2 sm:grid-cols-2">
        <div className="min-h-[6rem] animate-pulse rounded-xl bg-[color-mix(in_srgb,var(--muted)_12%,transparent)] dark:bg-slate-900/60" />
        <div className="min-h-[6rem] animate-pulse rounded-xl bg-[color-mix(in_srgb,var(--muted)_12%,transparent)] dark:bg-slate-900/60" />
      </div>
    </div>
  );
}
