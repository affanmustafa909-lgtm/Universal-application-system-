import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
  fetchTaqreebAnalyticsReport,
  fetchTaqreebCashflowReport,
  fetchTaqreebProfitReport,
  formatPkr,
} from "../api/client";
import { TaqBarChart, TaqButton, TaqField, TaqInput, TaqKpi, TaqNotice, TaqPageShell, TaqPanel } from "../ui/TaqUi";

function metricPkr(obj: Record<string, unknown> | undefined, key: string): string {
  const v = obj?.[key];
  if (v == null) return "—";
  if (typeof v === "number" || typeof v === "string") return formatPkr(v);
  return String(v);
}

export function TaqreebReportsPage(): JSX.Element {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const printRef = useRef<HTMLDivElement>(null);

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

  const momHint =
    typeof analytics?.momGrowthPct === "number"
      ? `Month-over-month bookings trend: ${analytics.momGrowthPct > 0 ? "+" : ""}${analytics.momGrowthPct}% vs prior period.`
      : byStatus.length > 0
        ? "Analytics loaded — compare status mix below for period-over-period insight."
        : null;

  function handlePrint(): void {
    window.print();
  }

  return (
    <TaqPageShell
      title="Reports"
      subtitle="Profit, cashflow, and booking analytics with export-friendly summary."
      error={
        (profitQuery.error instanceof Error ? profitQuery.error.message : null) ??
        (analyticsQuery.error instanceof Error ? analyticsQuery.error.message : null)
      }
      actions={
        <TaqButton variant="secondary" className="taq-no-print" onClick={handlePrint}>
          Export / print
        </TaqButton>
      }
    >
      <div className="taq-no-print flex flex-wrap gap-3" style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
        <TaqField label="From">
          <TaqInput type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </TaqField>
        <TaqField label="To">
          <TaqInput type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </TaqField>
      </div>

      {momHint ? <TaqNotice variant="info">{momHint}</TaqNotice> : null}

      <div ref={printRef} className="taq-print-summary">
        <div className="taq-grid-kpi" style={{ display: "grid", gap: "0.75rem" }}>
          <TaqKpi label="Revenue" value={metricPkr(profit, "revenuePkr")} />
          <TaqKpi label="Expenses" value={metricPkr(profit, "expensesPkr")} />
          <TaqKpi label="Profit" value={metricPkr(profit, "profitPkr")} />
          <TaqKpi label="Cash inflow" value={metricPkr(cashflow, "inflowPkr")} />
          <TaqKpi label="Cash outflow" value={metricPkr(cashflow, "outflowPkr")} />
          <TaqKpi label="Net cash" value={metricPkr(cashflow, "netPkr")} />
        </div>

        <div className="taq-grid-2" style={{ marginTop: "1rem" }}>
          <TaqPanel title="Bookings by status">
            <TaqBarChart title="Count per status" items={byStatus} labelKey="status" valueKey="count" />
          </TaqPanel>
          <TaqPanel title="Bookings by hall">
            <TaqBarChart
              title="Revenue per hall"
              items={byHall}
              labelKey="hallName"
              valueKey="revenuePkr"
              formatValue={(n) => formatPkr(n)}
            />
          </TaqPanel>
        </div>

        <TaqPanel title="Print summary" className="taq-print-only">
          <p style={{ fontSize: "0.9rem" }}>
            Taqreeb Hall report {from || "all time"} {to ? `→ ${to}` : ""}. Revenue {metricPkr(profit, "revenuePkr")}, profit{" "}
            {metricPkr(profit, "profitPkr")}, net cash {metricPkr(cashflow, "netPkr")}.
          </p>
        </TaqPanel>
      </div>
    </TaqPageShell>
  );
}