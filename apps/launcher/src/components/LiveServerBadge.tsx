import { describeApiServer } from "../lib/apiBase";

type Props = {
  compact?: boolean;
  showUrl?: boolean;
};

/** Shows which API server the app uses. */
export function LiveServerBadge({ compact = false, showUrl = false }: Props): JSX.Element | null {
  const info = describeApiServer();
  const size = compact
    ? "h-8 text-[10px] px-2.5"
    : "text-xs px-2.5 py-0.5";
  const pill = `inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${size}`;

  if (info.preset === "local") {
    return (
      <span
        className={`${pill} bg-violet-100 text-violet-800 ring-1 ring-violet-600/25 dark:bg-violet-500/15 dark:text-violet-200 dark:ring-violet-500/30`}
        title={info.url}
      >
        Local API
      </span>
    );
  }

  const liveBadge = (
    <span
      className={`${pill} bg-teal-100 text-teal-900 ring-1 ring-teal-600/30 dark:bg-teal-500/15 dark:text-teal-200 dark:ring-teal-500/40`}
      title={info.url}
    >
      Live API
    </span>
  );

  if (!showUrl) return liveBadge;

  return (
    <div className="flex flex-col items-end gap-0.5">
      {liveBadge}
      <span className="max-w-[14rem] truncate text-[10px] text-slate-500 dark:text-slate-400" title={info.url}>
        {info.url}
      </span>
    </div>
  );
}
