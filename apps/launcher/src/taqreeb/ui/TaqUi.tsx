import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { Link } from "react-router-dom";
import "./taqreeb.css";

export function TaqPageShell({
  title,
  subtitle,
  eyebrow = "Taqreeb Hall",
  actions,
  error,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  actions?: ReactNode;
  error?: string | null;
  children: ReactNode;
  className?: string;
}): JSX.Element {
  return (
    <div className={["taq-root taq-page-shell taq-animate-fade shell-page-enter", className].filter(Boolean).join(" ")}>
      <header className="taq-page-header shell-page-toolbar !mb-0 !border-0 !pb-0">
        <div className="taq-page-title-block">
          {eyebrow ? <p className="taq-page-eyebrow">{eyebrow}</p> : null}
          <h1 className="taq-page-title">{title}</h1>
          <span className="taq-title-ornament" aria-hidden />
          {subtitle ? <p className="taq-page-subtitle">{subtitle}</p> : null}
        </div>
        {actions ? <div className="shell-page-actions taq-no-print">{actions}</div> : null}
      </header>
      {error ? (
        <TaqNotice variant="error" role="alert">
          {error}
        </TaqNotice>
      ) : null}
      {children}
    </div>
  );
}

export function TaqPanel({
  title,
  label,
  children,
  action,
  className,
  bodyClassName,
}: {
  title?: string;
  label?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
  bodyClassName?: string;
}): JSX.Element {
  return (
    <section className={["taq-panel taq-animate-fade", className].filter(Boolean).join(" ")}>
      {title ? (
        <div className="taq-panel-head">
          <div className="taq-panel-head-text">
            {label ? <span className="taq-panel-label">{label}</span> : null}
            <h2 className="taq-panel-title">{title}</h2>
          </div>
          {action}
        </div>
      ) : null}
      <div className={["taq-panel-body", bodyClassName].filter(Boolean).join(" ")}>{children}</div>
    </section>
  );
}

export function TaqButton({
  variant = "primary",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "gold";
}): JSX.Element {
  const v =
    variant === "primary"
      ? "taq-btn--primary"
      : variant === "secondary"
        ? "taq-btn--secondary"
        : variant === "gold"
          ? "taq-btn--gold"
          : "taq-btn--ghost";
  return <button type={type} className={["taq-btn", v, className].filter(Boolean).join(" ")} {...props} />;
}

export function TaqInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>): JSX.Element {
  return <input className={["taq-input", className].filter(Boolean).join(" ")} {...props} />;
}

export function TaqSelect({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>): JSX.Element {
  return <select className={["taq-select", className].filter(Boolean).join(" ")} {...props} />;
}

export function TaqField({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <label className="taq-field">
      {label}
      <span>{children}</span>
    </label>
  );
}

export function TaqKpi({
  label,
  value,
  hint,
  to,
  tone = "default",
  ordinal,
}: {
  label: string;
  value: string | number;
  hint?: string;
  to?: string;
  tone?: "default" | "gold" | "emerald";
  ordinal?: number;
}): JSX.Element {
  const toneClass =
    tone === "gold" ? "taq-kpi--gold" : tone === "emerald" ? "taq-kpi--emerald" : "";
  const inner = (
    <>
      {ordinal != null ? (
        <span className="taq-kpi-ordinal" aria-hidden>
          {String(ordinal).padStart(2, "0")}
        </span>
      ) : (
        <span className="taq-kpi-icon-dot" aria-hidden />
      )}
      <span className="taq-kpi-label">{label}</span>
      <span className="taq-kpi-value">{value}</span>
      {hint ? <span className="taq-kpi-hint">{hint}</span> : null}
    </>
  );
  const className = ["taq-kpi", toneClass].filter(Boolean).join(" ");
  if (to) return <Link to={to} className={className}>{inner}</Link>;
  return <div className={className}>{inner}</div>;
}

export function TaqBadge({
  status,
  tone,
}: {
  status?: string | null;
  tone?: "success" | "danger" | "warn" | "neutral" | "gold";
}): JSX.Element {
  const label = String(status ?? "—").replace(/_/g, " ");
  let t = tone;
  if (!t) {
    t = /(confirmed|paid|active|present|approved|complete)/i.test(label)
      ? "success"
      : /(cancel|fail|absent|rejected|inactive)/i.test(label)
        ? "danger"
        : /(pending|inquiry|draft|late|half)/i.test(label)
          ? "warn"
          : /(conflict|overlap)/i.test(label)
            ? "danger"
            : "neutral";
  }
  return <span className={`taq-badge taq-badge--${t}`}>{label}</span>;
}

export type TaqColumn<T> = {
  key: string;
  header: ReactNode;
  className?: string;
  render?: (row: T) => ReactNode;
};

export function TaqTable<T extends object>({
  columns,
  rows,
  rowKey,
  empty = "No rows",
  loading,
  expandedRowKey,
  renderExpanded,
}: {
  columns: TaqColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: string;
  loading?: boolean;
  expandedRowKey?: string | null;
  renderExpanded?: (row: T) => ReactNode;
}): JSX.Element {
  return (
    <div className="taq-table-wrap">
      <table className="taq-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.className}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td colSpan={columns.length} className="taq-empty">
                Loading…
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="taq-empty">
                {empty}
              </td>
            </tr>
          ) : (
            rows.flatMap((row) => {
              const k = rowKey(row);
              const expanded = expandedRowKey === k;
              const cells = (
                <tr key={k} className={expanded ? "taq-row-expanded" : undefined}>
                  {columns.map((c) => (
                    <td key={c.key} className={c.className}>
                      {c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? "—")}
                    </td>
                  ))}
                </tr>
              );
              if (expanded && renderExpanded) {
                return [
                  cells,
                  <tr key={`${k}-exp`}>
                    <td colSpan={columns.length} style={{ background: "var(--taq-ivory)" }}>
                      {renderExpanded(row)}
                    </td>
                  </tr>,
                ];
              }
              return [cells];
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export function TaqTabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: T; label: string }[];
  active: T;
  onChange: (id: T) => void;
}): JSX.Element {
  return (
    <div className="taq-tabs taq-no-print" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={active === t.id}
          className={["taq-tab", active === t.id ? "taq-tab--active" : ""].join(" ")}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function TaqEmpty({ children = "Nothing here yet" }: { children?: ReactNode }): JSX.Element {
  return <div className="taq-empty">{children}</div>;
}

export function TaqNotice({
  children,
  variant = "success",
  ...rest
}: {
  children: ReactNode;
  variant?: "success" | "error" | "info";
} & React.HTMLAttributes<HTMLDivElement>): JSX.Element {
  return (
    <div className={`taq-notice taq-notice--${variant}`} {...rest}>
      {children}
    </div>
  );
}

export function TaqChipRow({
  items,
  disabled,
}: {
  items: { label: string; onClick: () => void }[];
  disabled?: boolean;
}): JSX.Element {
  return (
    <div className="taq-chips">
      {items.map((item) => (
        <button key={item.label} type="button" className="taq-chip" disabled={disabled} onClick={item.onClick}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function TaqBarChart({
  title,
  items,
  labelKey,
  valueKey,
  formatValue,
}: {
  title?: string;
  items: Array<Record<string, unknown>>;
  labelKey: string;
  valueKey: string;
  formatValue?: (n: number) => string;
}): JSX.Element {
  const numVal = (v: unknown) => {
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const max = Math.max(1, ...items.map((i) => numVal(i[valueKey])));
  const fmt = formatValue ?? ((n: number) => String(n));

  return (
    <div className="taq-animate-slide">
      {title ? <h3 className="taq-kpi-label" style={{ marginBottom: "0.5rem" }}>{title}</h3> : null}
      {items.length === 0 ? (
        <TaqEmpty>No data in range</TaqEmpty>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "0.65rem" }}>
          {items.map((row, idx) => {
            const val = numVal(row[valueKey]);
            const pct = Math.round((val / max) * 100);
            const label = String(row[labelKey] ?? row.hallName ?? row.hallId ?? idx);
            const cap = row.capacity != null ? String(row.capacity) : null;
            return (
              <li key={`${label}-${idx}`} className="taq-bar-row">
                <div className="taq-bar-header">
                  <div>
                    <span className="taq-bar-name">{label}</span>
                    {cap ? <span className="taq-bar-caption">Capacity {cap} guests</span> : null}
                  </div>
                  <span className="taq-bar-value">{fmt(val)}</span>
                </div>
                <div className="taq-bar-track">
                  <div className="taq-bar-fill" style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}