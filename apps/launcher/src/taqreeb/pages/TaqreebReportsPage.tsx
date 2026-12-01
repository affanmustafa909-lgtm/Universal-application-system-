import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  fetchTaqreebAnalyticsReport,
  fetchTaqreebCashflowReport,
  fetchTaqreebProfitReport,
  formatPkr,
} from "../api/client";
import { EmbField, EmbInput, EmbKpiCard, EmbPageShell, EmbPanel } from "../../embroidery/ui/EmbUi";

function metricPkr(obj: Record<string, unknown> | undefined, key: string): string {
  const v = obj?.[key];
  if (v == null) return "—";
  if (typeof v === "number" || typeof v === "string") return formatPkr(v);
  return String(v);
}

function numVal(v: unknown): number {
  if (v == null) return 0;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

function CssBarChart({
  title,
  items,
  labelKey,
  valueKey,
  formatValue,
}: {
  title: string;
  items: Array<Record<string, unknown>>;
  labelKey: string;
  valueKey: string;
  formatValue?: (n: number) => string;
}): JSX.Element {
  const max = Math.max(1, ...items.map((i) => numVal(i[valueKey])));
  const fmt = formatValue ?? ((n: number) => String(n));

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-slate-500">No data</p>
      ) : (
        <ul className="space-y-2">
          {items.map((row, idx) => {
            const val = numVal(row[valueKey]);
            const pct = Math.round((val / max) * 100);
            const label = String(row[labelKey] ?? row.hallId ?? idx);
            return (
              <li key={`${label}-${idx}`}>
                <div className="mb-0.5 flex justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span className="truncate pr-2 font-medium text-slate-800 dark:text-slate-200">{label}</span>
                  <span className="tabular-nums">{fmt(val)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
                  <div className="h-full rounded bg-teal-600 transition-all" style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function TaqreebReportsPage(): JSX.Element {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const profitQuery = useQuery({
    queryKey: ["taqreeb", "reports", "profit", from, to],
    queryFn: () => fetchTaqreebProfitReport(from || undefined, to || undefined),
  });
  const cashflowQuery = useQuery({
    queryKey: ["taqreeb", "reports", "cashflow", from, to],
    queryFn: () => fetchTaqreebCashflowReport(from || undefined, to || undefined),
  });
  const analyticsQuery = useQuery({
    queryKey: ["taqreeb", "reports", "analytics"],
    queryFn: () => fetchTaqreebAnalyticsReport(),
  });

  const profit = profitQuery.data;
  const cashflow = cashflowQuery.data;
  const analytics = analyticsQuery.data;

  const byStatus = Array.isArray(analytics?.bookingsByStatus)
    ? (analytics.bookingsByStatus as Array<Record<string, unknown>>)
    : [];
  const byHall = Array.isArray(analytics?.bookingsByHall)
    ? (analytics.bookingsByHall as Array<Record<string, unknown>>)
    : [];

  return (
    <EmbPageShell
      title="Reports"
      subtitle="Profit, cashflow, and booking analytics."
      error={
        (profitQuery.error instanceof Error ? profitQuery.error.message : null) ??
        (analyticsQuery.error instanceof Error ? analyticsQuery.error.message : null)
      }
    >
      <div className="flex flex-wrap gap-3">
        <EmbField label="From">
          <EmbInput type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </EmbField>
        <EmbField label="To">
          <EmbInput type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </EmbField>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <EmbKpiCard label="Revenue" value={metricPkr(profit, "revenuePkr")} />
        <EmbKpiCard label="Expenses" value={metricPkr(profit, "expensesPkr")} />
        <EmbKpiCard label="Profit" value={metricPkr(profit, "profitPkr")} />
        <EmbKpiCard label="Cash inflow" value={metricPkr(cashflow, "inflowPkr")} />
        <EmbKpiCard label="Cash outflow" value={metricPkr(cashflow, "outflowPkr")} />
        <EmbKpiCard label="Net cash" value={metricPkr(cashflow, "netPkr")} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <EmbPanel title="Bookings by status">
          <CssBarChart title="Count per status" items={byStatus} labelKey="status" valueKey="count" />
        </EmbPanel>
        <EmbPanel title="Revenue by hall">
          <CssBarChart
            title="Package revenue"
            items={byHall}
            labelKey="hallId"
            valueKey="revenuePkr"
            formatValue={(n) => formatPkr(n)}
          />
        </EmbPanel>
      </div>
    </EmbPageShell>
  );
}