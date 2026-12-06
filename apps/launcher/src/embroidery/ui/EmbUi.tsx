import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { Link } from "react-router-dom";

export const embInputClass =
  "w-full rounded-md border border-[color:var(--line)] bg-[var(--card,#fff)] px-2.5 py-1.5 text-sm text-[color:var(--ink)] placeholder:text-[color:var(--muted)] outline-none transition focus:border-teal-500 focus:ring-1 focus:ring-teal-500/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

export const embSelectClass = embInputClass;

export const embBtnPrimaryClass =
  "inline-flex items-center justify-center gap-1.5 rounded-md bg-teal-600 px-3 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-50";

export const embBtnSecondaryClass =
  "inline-flex items-center justify-center gap-1.5 rounded-md border border-[color:var(--line)] bg-[var(--card,#fff)] px-3 py-1.5 text-sm font-medium text-[color:var(--ink)] transition hover:border-teal-500 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800";

export function EmbButton({
  variant = "primary",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" }): JSX.Element {
  const base = variant === "primary" ? embBtnPrimaryClass : embBtnSecondaryClass;
  return <button type={type} className={[base, className].filter(Boolean).join(" ")} {...props} />;
}

export function EmbInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>): JSX.Element {
  return <input className={[embInputClass, className].filter(Boolean).join(" ")} {...props} />;
}

export function EmbSelect({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>): JSX.Element {
  return <select className={[embSelectClass, className].filter(Boolean).join(" ")} {...props} />;
}

export function EmbField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

export function EmbStatusBadge({ status }: { status?: string | null }): JSX.Element {
  const label = String(status ?? "—");
  const tone = /(pass|delivered|ready|running|active|complete)/i.test(label)
    ? "success"
    : /(fail|cancel|offline|maintenance)/i.test(label)
      ? "danger"
      : /(draft|pending|qc|stitching|digitizing|framing|finishing|packing|idle|rework)/i.test(label)
        ? "warning"
        : "neutral";
  const cls =
    tone === "success"
      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
      : tone === "danger"
        ? "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300"
        : tone === "warning"
          ? "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  return (
    <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${cls}`}>
      {label.replace(/_/g, " ")}
    </span>
  );
}

export function EmbKpiCard({
  label,
  value,
  hint,
  to,
}: {
  label: string;
  value: string | number;
  hint?: string;
  to?: string;
}): JSX.Element {
  const inner = (
    <>
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{value}</div>
      {hint ? <div className="mt-1 text-xs text-slate-500">{hint}</div> : null}
    </>
  );
  const cls =
    "rounded-lg border border-slate-200 bg-white p-4 transition hover:border-teal-500 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-teal-600";
  if (to) return <Link to={to} className={`block ${cls}`}>{inner}</Link>;
  return <div className={cls}>{inner}</div>;
}

export type EmbColumn<T> = {
  key: string;
  header: ReactNode;
  className?: string;
  render?: (row: T) => ReactNode;
};

export function EmbDataTable<T extends object>({
  columns,
  rows,
  rowKey,
  empty = "No rows",
  loading,
}: {
  columns: EmbColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: string;
  loading?: boolean;
}): JSX.Element {
  return (
    <div className="-mx-1 overflow-x-auto rounded-lg border border-slate-200 bg-white sm:mx-0 dark:border-slate-800 dark:bg-slate-950/30">
      <table className="w-full min-w-0 border-collapse text-left text-sm sm:min-w-[32rem]">
        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-900/90">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={`px-3 py-2.5 ${c.className ?? ""}`}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {loading ? (
            <tr>
              <td colSpan={columns.length} className="px-3 py-8 text-center text-slate-500">
                Loading…
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-3 py-8 text-center text-slate-500">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={rowKey(row)} className="hover:bg-slate-50/80 dark:hover:bg-slate-900/40">
                {columns.map((c) => (
                  <td key={c.key} className={`px-3 py-2.5 text-slate-800 dark:text-slate-200 ${c.className ?? ""}`}>
                    {c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? "—")}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function EmbPageShell({
  title,
  subtitle,
  actions,
  error,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  error?: string | null;
  children: ReactNode;
}): JSX.Element {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-3 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h1>
          {subtitle ? <p className="mt-1 max-w-2xl text-sm text-slate-500">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {error ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
        >
          {error}
        </div>
      ) : null}
      {children}
    </div>
  );
}

export function EmbPanel({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}): JSX.Element {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/40">
      <div className="mb-3 flex items-start justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
