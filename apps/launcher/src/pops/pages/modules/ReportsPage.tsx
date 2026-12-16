import { Button } from "@platform/ui";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { instructionsRows, isoDateStamp, writeWorkbookDownload } from "../../../lib/excelTransfer";
import { usePopsStore } from "../../../stores/popsStore";
import { fetchRestaurantReport, RESTAURANT_REPORTS } from "../../api/reports";
import { fetchRestaurantAiInsights, fetchRestaurantAiStatus } from "../../api/restaurantAi";
import { TimeAmPmInput } from "../../components/TimeAmPmInput";
import { formatPkr } from "../../hooks/useInventory";
import { useActiveSystemId } from "../../../hooks/useActiveSystemId";
import {
  fieldInputClass,
  mutedClass,
  panelClass,
  panelTitleClass,
} from "../../lib/themeClasses";
import { PageHeader } from "../../ui/PageHeader";
import { SimpleTable } from "../../ui/SimpleTable";
import { ModuleFilterBar } from "../../ui/ModuleToolbar";
import { CashReportPanel } from "./CashReportPanel";
import { InOutReportPanel } from "./InOutReportPanel";
import { UniversalLedgerPanel } from "./UniversalLedgerPanel";
import { IconSparkles } from "../../components/restaurantAiIcons";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function monthStartIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

const RELATED_HUBS = [
  { to: "/pops/accounting/reports", label: "Accounting reports", hint: "P&L / trial balance" },
  { to: "/pops/inventory/reports", label: "Inventory reports", hint: "Stock & usage" },
  { to: "/pops/multi-branch/reports", label: "Multi-branch", hint: "Consolidated" },
  { to: "/pops/closing", label: "End of day", hint: "Closing report" },
  { to: "/pops/assistant", label: "Ask Azra AI", hint: "Natural language" },
  { to: "/pops/dashboard", label: "Ops dashboard", hint: "Live KPIs" },
];

const QUICK_REPORTS = [
  { id: "cash-report", label: "Cash Report", primary: true },
  { id: "sales-by-item", label: "Sales by item" },
  { id: "profit-loss", label: "Profit & loss" },
  { id: "day-book", label: "Day Book" },
  { id: "in-out", label: "In-Out" },
];

function ReportTile({
  to,
  label,
  hint,
}: {
  to: string;
  label: string;
  hint?: string;
}): JSX.Element {
  return (
    <Link
      to={to}
      className="group rounded-xl border border-[color:var(--line)] bg-[var(--brand-cream)] px-3 py-2.5 transition hover:border-[color:var(--brand)]/50 hover:bg-white dark:border-slate-700/80 dark:bg-slate-800/50 dark:hover:border-emerald-500/40 dark:hover:bg-slate-800"
    >
      <div className="text-sm font-semibold text-[color:var(--ink)] group-hover:text-[color:var(--brand-dark)] dark:text-slate-100 dark:group-hover:text-emerald-200">
        {label}
      </div>
      {hint ? <div className={`mt-0.5 text-[11px] ${mutedClass}`}>{hint}</div> : null}
    </Link>
  );
}

function ReportsHub(): JSX.Element {
  const branch = usePopsStore((s) => s.branch);
  const systemId = useActiveSystemId();
  const isRestaurantFamily = systemId === "restaurant" || systemId === "ice-cream-bar";
  const from = monthStartIso();
  const to = todayIso();

  const byCategory = useMemo(() => {
    const map = new Map<string, typeof RESTAURANT_REPORTS>();
    for (const r of RESTAURANT_REPORTS) {
      const list = map.get(r.category) ?? [];
      list.push(r);
      map.set(r.category, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, []);

  const aiStatusQuery = useQuery({
    queryKey: ["restaurant-ai-status"],
    enabled: isRestaurantFamily,
    staleTime: 60_000,
    queryFn: fetchRestaurantAiStatus,
  });

  const aiInsightsQuery = useQuery({
    queryKey: ["restaurant-ai-insights", branch?.code, from, to],
    enabled: Boolean(branch?.code && isRestaurantFamily && aiStatusQuery.data?.openaiConfigured),
    staleTime: 60_000,
    queryFn: () =>
      fetchRestaurantAiInsights({
        branchCode: branch!.code,
        from,
        to,
      }),
  });

  const snapshotReports = ["sales-by-item", "profit-loss", "expense", "cash-report"] as const;
  const snapshotQuery = useQuery({
    queryKey: ["reports", "ai-hub-snapshot", branch?.code, from, to],
    enabled: Boolean(branch?.code),
    staleTime: 60_000,
    queryFn: async () => {
      const results = await Promise.all(
        snapshotReports.map(async (id) => {
          try {
            const report = await fetchRestaurantReport(branch!.code, id, { from, to });
            return { id, report };
          } catch {
            return { id, report: null };
          }
        }),
      );
      return results;
    },
  });

  const insightCards = (aiInsightsQuery.data?.cards ?? [])
    .filter((c) => c.category === "sales" || c.category === "profit" || c.category === "forecast")
    .slice(0, 3);

  function snapshotTotal(
    id: (typeof snapshotReports)[number],
    preferredKeys: string[],
  ): number | null {
    const hit = snapshotQuery.data?.find((x) => x.id === id)?.report;
    if (!hit?.totals) return null;
    for (const key of preferredKeys) {
      if (typeof hit.totals[key] === "number") return hit.totals[key]!;
    }
    const values = Object.values(hit.totals);
    return values.length ? Number(values[0]) : null;
  }

  const salesAmt = snapshotTotal("sales-by-item", ["amount", "sales", "value"]);
  const pnlAmt = snapshotTotal("profit-loss", ["net", "amount", "profit"]);
  const expenseAmt = snapshotTotal("expense", ["amount", "value"]);
  const cashAmt = snapshotTotal("cash-report", ["cashReceived", "remainingCash", "amount", "net"]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="AI reports & analytics"
        subtitle="Complete reporting hub — sales, cash, kitchen, ledgers, inventory, and Azra insights."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_REPORTS.map((r) => (
              <Link
                key={r.id}
                to={`/pops/reports/${r.id}`}
                className={
                  r.primary
                    ? "inline-flex items-center rounded-md bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-[color:var(--brand-fg,var(--ink))] dark:bg-emerald-600 dark:text-white"
                    : "inline-flex items-center rounded-md border border-[color:var(--line)] bg-white px-3 py-2 text-xs font-medium text-[color:var(--ink)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                }
              >
                {r.label}
              </Link>
            ))}
            <Link
              to="/pops/assistant"
              className="inline-flex items-center rounded-md border border-[color:var(--line)] bg-white px-3 py-2 text-xs font-medium text-[color:var(--ink)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Ask Azra AI
            </Link>
          </div>
        }
      />

      <div className="rounded-xl border border-[color:var(--brand)]/25 bg-[color:var(--brand)]/8 px-4 py-3 dark:border-emerald-500/25 dark:bg-emerald-500/10">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[color:var(--brand-dark)] dark:text-emerald-300/90">
          AI · Integrated reporting flow
        </div>
        <p className="mt-1.5 text-sm font-medium text-[color:var(--ink)] dark:text-slate-200">
          POS → Inventory → Accounting → Reports → Azra insights
        </p>
        <p className={`mt-1 text-xs ${mutedClass}`}>
          {branch ? `${branch.name} (${branch.code})` : "Select a branch"} · period {from} → {to}
        </p>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Sales (period)", value: salesAmt, to: "/pops/reports/sales-by-item" },
          { label: "Profit / loss", value: pnlAmt, to: "/pops/reports/profit-loss" },
          { label: "Expenses", value: expenseAmt, to: "/pops/reports/expense" },
          { label: "Cash pulse", value: cashAmt, to: "/pops/reports/cash-report" },
        ].map((card) => (
          <Link key={card.label} to={card.to} className={`${panelClass} p-4 transition hover:border-[color:var(--brand)]/40`}>
            <div className={`text-xs font-medium uppercase tracking-wider ${mutedClass}`}>{card.label}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-[color:var(--ink)] dark:text-white">
              {snapshotQuery.isLoading
                ? "…"
                : card.value != null
                  ? formatPkr(card.value)
                  : "—"}
            </div>
            <div className={`mt-1 text-xs ${mutedClass}`}>Open report →</div>
          </Link>
        ))}
      </section>

      <section className={`${panelClass} p-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <IconSparkles className="h-4 w-4 text-[color:var(--brand-dark)] dark:text-emerald-300" />
              <h2 className={panelTitleClass}>Azra AI · report insights</h2>
            </div>
            <p className={`mt-1 text-xs ${mutedClass}`}>
              Sales, profit, and forecast signals for this branch — ask Azra to explain any report.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/pops/assistant?q=${encodeURIComponent("Summarize this month sales, profit, and cash for my branch")}`}
              className="rounded-md bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[color:var(--brand-fg,var(--ink))] dark:bg-emerald-600 dark:text-white"
            >
              Ask about numbers
            </Link>
            <Link
              to="/pops/dashboard"
              className="rounded-md border border-[color:var(--line)] px-3 py-1.5 text-xs font-medium text-[color:var(--ink)] dark:border-slate-700 dark:text-slate-200"
            >
              Ops insights
            </Link>
          </div>
        </div>

        {!isRestaurantFamily ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>
            Live AI report insights are available on restaurant / ice-cream editions.
          </p>
        ) : aiStatusQuery.isLoading || aiInsightsQuery.isLoading ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>Loading AI report signals…</p>
        ) : !aiStatusQuery.data?.openaiConfigured ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>
            Connect an LLM provider in Super Admin to unlock live report insights here.
          </p>
        ) : insightCards.length === 0 ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>
            No insights yet for this period — keep posting sales and expenses.
          </p>
        ) : (
          <div className="mt-3 grid gap-2 md:grid-cols-3">
            {insightCards.map((card) => (
              <div
                key={`${card.category}-${card.title}`}
                className="rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] p-3 dark:border-slate-700 dark:bg-slate-950/50"
              >
                <div className={`text-[10px] font-semibold uppercase tracking-wide ${mutedClass}`}>
                  {card.category}
                </div>
                <div className="mt-1 text-sm font-semibold text-[color:var(--ink)] dark:text-white">
                  {card.title}
                </div>
                <p className={`mt-1 text-xs leading-relaxed ${mutedClass}`}>{card.summary}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className={`${panelClass} p-4`}>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className={panelTitleClass}>All report modules</h2>
            <p className={`mt-1 text-xs ${mutedClass}`}>
              {RESTAURANT_REPORTS.length} restaurant reports grouped by category.
            </p>
          </div>
          <Link
            to="/pops/reports/cash-report"
            className="text-xs font-semibold text-[color:var(--brand-dark)] hover:underline dark:text-emerald-300"
          >
            Open Cash Report →
          </Link>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {byCategory.map(([category, reports]) => (
            <div key={category}>
              <div className={`mb-2 text-[11px] font-semibold uppercase tracking-wide ${mutedClass}`}>
                {category}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {reports.map((r) => (
                  <ReportTile
                    key={r.id}
                    to={`/pops/reports/${r.id}`}
                    label={r.name}
                    hint={r.category}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 border-t border-[color:var(--line)] pt-3 dark:border-slate-800">
          <Link
            to="/pops/reports/kitchen-cancellations"
            className="text-xs font-semibold text-[color:var(--brand-dark)] hover:underline dark:text-emerald-300"
          >
            Kitchen cancellations (detail) →
          </Link>
        </div>
      </section>

      <section className={`${panelClass} p-4`}>
        <h2 className={panelTitleClass}>Related analytics</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {RELATED_HUBS.map((h) => (
            <ReportTile key={h.to} to={h.to} label={h.label} hint={h.hint} />
          ))}
        </div>
      </section>
    </div>
  );
}

function ReportDetail({ reportId }: { reportId: string }): JSX.Element {
  const branch = usePopsStore((s) => s.branch);
  const activeId = reportId;
  const [from, setFrom] = useState(monthStartIso);
  const [to, setTo] = useState(todayIso);
  const [fromTime, setFromTime] = useState("00:00");
  const [toTime, setToTime] = useState("23:59");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");

  const categories = useMemo(
    () => ["All", ...new Set(RESTAURANT_REPORTS.map((r) => r.category))],
    [],
  );

  const visibleReports = useMemo(
    () =>
      categoryFilter === "All"
        ? RESTAURANT_REPORTS
        : RESTAURANT_REPORTS.filter((r) => r.category === categoryFilter),
    [categoryFilter],
  );

  const activeMeta = RESTAURANT_REPORTS.find((r) => r.id === activeId) ?? RESTAURANT_REPORTS[0];

  const reportQuery = useQuery({
    queryKey: ["reports", branch?.code, activeId, from, to, fromTime, toTime],
    enabled: Boolean(branch?.code && activeId && activeId !== "universal-ledger"),
    queryFn: () =>
      fetchRestaurantReport(branch!.code, activeId, { from, to, fromTime, toTime }),
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  function exportActive(): void {
    const data = reportQuery.data;
    if (!data) return;
    writeWorkbookDownload(
      [
        {
          name: "Instructions",
          rows: instructionsRows([
            `${data.title} exported from POPS restaurant reports.`,
            `Range: ${data.from ?? ""} ${fromTime} → ${data.to ?? ""} ${toTime}`,
          ]),
        },
        {
          name: "Report",
          rows: data.rows.map((r) => ({
            Label: r.label,
            Qty: r.qty ?? "",
            Amount: r.amount ?? "",
            Debit: r.debit ?? "",
            Credit: r.credit ?? "",
            Balance: r.balance ?? "",
            Meta: r.meta ?? "",
          })),
        },
      ],
      `${data.reportId}-${isoDateStamp()}.xlsx`,
    );
  }

  function exportIndex(): void {
    writeWorkbookDownload(
      [
        {
          name: "Reports",
          rows: RESTAURANT_REPORTS.map((r) => ({
            Report: r.name,
            Category: r.category,
            Path: `/pops/reports/${r.id}`,
          })),
        },
      ],
      `restaurant-reports-index-${isoDateStamp()}.xlsx`,
    );
  }

  const rows = reportQuery.data?.rows ?? [];
  const isCashReport = activeId === "cash-report";
  const isInOutReport = activeId === "in-out";
  const isUniversalLedger = activeId === "universal-ledger";

  const moneyTotalKeys = new Set([
    "amount",
    "value",
    "discount",
    "variance",
    "counted",
    "outstanding",
    "payments",
    "delivery",
    "serviceCharges",
    "deliveryCharges",
    "tax16",
    "tax8",
    "taxOther",
    "canceledOrders",
    "cashReceived",
    "remainingCash",
    "cardReceived",
    "walletReceived",
    "bankReceived",
    "salary",
    "advances",
    "remaining",
    "sales",
    "debit",
    "credit",
    "balance",
    "moneyIn",
    "moneyOut",
    "net",
    "saleTotal",
    "purchaseTotal",
    "receivable",
    "payable",
  ]);

  function exportActivePdf(): void {
    const data = reportQuery.data;
    if (!data || rows.length === 0) return;
    const escape = (v: unknown) =>
      String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    const head =
      "<th>Label</th><th>Qty</th><th>Amount</th><th>Debit</th><th>Credit</th><th>Balance</th><th>Meta</th>";
    const body = rows
      .map(
        (r) =>
          `<tr><td>${escape(r.label)}</td><td>${escape(r.qty ?? "")}</td><td>${escape(r.amount ?? "")}</td><td>${escape(r.debit ?? "")}</td><td>${escape(r.credit ?? "")}</td><td>${escape(r.balance ?? "")}</td><td>${escape(r.meta ?? "")}</td></tr>`,
      )
      .join("");
    const html = `<!doctype html><html><head><title>${escape(data.title)}</title>
      <style>
        body{font-family:Segoe UI,Arial,sans-serif;padding:16px;color:#111}
        h1{font-size:18px;margin:0 0 8px}
        p{font-size:12px;color:#555;margin:0 0 12px}
        table{border-collapse:collapse;width:100%;font-size:11px}
        th,td{border:1px solid #ccc;padding:4px 6px;text-align:left}
        th{background:#f3f4f6}
      </style></head><body>
      <h1>${escape(data.title)}</h1>
      <p>${escape(branch?.name ?? "")} · ${escape(from)} ${escape(fromTime)} → ${escape(to)} ${escape(toTime)}</p>
      <table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
      <script>window.onload=function(){window.print()}<\/script>
      </body></html>`;
    const w = window.open("", "_blank", "noopener,noreferrer,width=900,height=700");
    if (!w) return;
    w.document.open();
    w.document.write(html);
    w.document.close();
  }

  const askAzraQ = encodeURIComponent(
    `Explain the ${activeMeta?.name ?? activeId} report for ${branch?.name ?? "my branch"} from ${from} to ${to}`,
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title={activeMeta?.name ?? "Report"}
        subtitle="AI reporting — filter by date/time, export, or ask Azra to explain the numbers."
        actions={
          <>
            <Link
              to="/pops/reports"
              className="inline-flex items-center rounded-md border border-[color:var(--line)] bg-white px-3 py-2 text-xs font-medium text-[color:var(--ink)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              AI reports hub
            </Link>
            <Link
              to={`/pops/assistant?q=${askAzraQ}`}
              className="inline-flex items-center rounded-md border border-[color:var(--line)] bg-white px-3 py-2 text-xs font-medium text-[color:var(--ink)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Ask Azra
            </Link>
            <Button variant="ghost" className="text-xs" onClick={exportIndex}>
              Export index
            </Button>
            <Button
              variant="ghost"
              className="text-xs"
              disabled={!reportQuery.data || rows.length === 0}
              onClick={exportActivePdf}
            >
              Export PDF
            </Button>
            <Button
              className="text-xs"
              disabled={!reportQuery.data || rows.length === 0}
              onClick={exportActive}
            >
              Export Excel
            </Button>
          </>
        }
      />

      <ModuleFilterBar>
        <label className="flex min-w-[10rem] flex-col gap-1">
          <span className={`text-[10px] font-semibold uppercase tracking-wider ${mutedClass}`}>From</span>
          <input className={fieldInputClass} type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <div className="flex min-w-[8rem] flex-col gap-1">
          <span className={`text-[10px] font-semibold uppercase tracking-wider ${mutedClass}`}>From time</span>
          <TimeAmPmInput value={fromTime} onChange={setFromTime} aria-label="From time" />
        </div>
        <label className="flex min-w-[10rem] flex-col gap-1">
          <span className={`text-[10px] font-semibold uppercase tracking-wider ${mutedClass}`}>To</span>
          <input className={fieldInputClass} type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <div className="flex min-w-[8rem] flex-col gap-1">
          <span className={`text-[10px] font-semibold uppercase tracking-wider ${mutedClass}`}>To time</span>
          <TimeAmPmInput value={toTime} onChange={setToTime} aria-label="To time" />
        </div>
        <label className="flex min-w-[10rem] flex-col gap-1">
          <span className={`text-[10px] font-semibold uppercase tracking-wider ${mutedClass}`}>Category</span>
          <select
            className={fieldInputClass}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </ModuleFilterBar>

      <div className="grid gap-4 lg:grid-cols-4">
        <div className={`${panelClass} p-3 lg:col-span-1`}>
          <div className={`text-xs font-semibold uppercase ${mutedClass}`}>Report</div>
          <ul className="mt-2 max-h-[28rem] space-y-0.5 overflow-y-auto">
            {visibleReports.map((r) => (
              <li key={r.id}>
                <Link
                  to={`/pops/reports/${r.id}`}
                  className={`block w-full rounded-md px-2 py-1.5 text-left text-sm transition ${
                    r.id === activeId
                      ? "bg-[color:var(--brand)]/15 font-semibold text-[color:var(--brand-dark)] dark:bg-emerald-600/20 dark:text-emerald-300"
                      : `text-[color:var(--ink)] hover:bg-[var(--brand-cream)] dark:text-slate-300 dark:hover:bg-slate-800`
                  }`}
                >
                  {r.name}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-[color:var(--line)] pt-2 dark:border-slate-800">
            <Link
              to="/pops/reports"
              className="text-xs font-semibold text-[color:var(--brand-dark)] hover:underline dark:text-emerald-400"
            >
              ← AI reports hub
            </Link>
          </div>
        </div>

        <div className={`${panelClass} p-4 lg:col-span-3`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className={panelTitleClass}>{reportQuery.data?.title ?? activeMeta?.name}</h2>
              <p className={`mt-0.5 text-xs ${mutedClass}`}>
                {branch ? `${branch.name} (${branch.code})` : "No branch"}
                {activeMeta?.category ? ` · ${activeMeta.category}` : null}
                {isUniversalLedger
                  ? ` · ${from} → ${to}`
                  : reportQuery.data?.from && reportQuery.data?.to
                    ? ` · ${reportQuery.data.from} ${fromTime} → ${reportQuery.data.to} ${toTime}`
                    : null}
              </p>
            </div>
            {reportQuery.data?.totals && !isCashReport && !isInOutReport ? (
              <div className="flex flex-wrap gap-2">
                {Object.entries(reportQuery.data.totals).map(([k, v]) => (
                  <div
                    key={k}
                    className="rounded-md border border-[color:var(--line)] px-2 py-1 text-[10px] dark:border-slate-700"
                  >
                    <span className={`uppercase ${mutedClass}`}>{k}</span>{" "}
                    <span className="font-semibold text-[color:var(--ink)] dark:text-slate-100">
                      {moneyTotalKeys.has(k) || k.includes("amount") || k.includes("value")
                        ? formatPkr(v)
                        : v.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {isUniversalLedger && branch?.code ? (
            <div className="mt-4">
              <UniversalLedgerPanel branchCode={branch.code} from={from} to={to} />
            </div>
          ) : reportQuery.isLoading ? (
            <p className={`mt-6 text-sm ${mutedClass}`}>Generating report…</p>
          ) : reportQuery.isError ? (
            <p className="mt-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
              {(reportQuery.error as Error).message}
            </p>
          ) : isCashReport && reportQuery.data && branch?.code ? (
            <div className="mt-4">
              <CashReportPanel
                report={reportQuery.data}
                branchCode={branch.code}
                from={from}
                to={to}
                fromTime={fromTime}
                toTime={toTime}
              />
            </div>
          ) : isInOutReport && reportQuery.data ? (
            <div className="mt-4">
              <InOutReportPanel report={reportQuery.data} />
            </div>
          ) : rows.length === 0 || reportQuery.data?.empty ? (
            <div className={`mt-6 space-y-2 rounded-lg border border-dashed border-[color:var(--line)] p-6 text-sm ${mutedClass} dark:border-slate-700`}>
              <p>
                No rows for <span className="font-medium text-[color:var(--ink)] dark:text-slate-300">this branch</span>
                {branch ? ` (${branch.name} · ${branch.code})` : ""} in the selected date/time range.
              </p>
              {activeId === "customer-ledger" ? (
                <p className="text-xs">
                  Customer ledger uses credit invoices from{" "}
                  <Link to="/pops/accounting/receivable" className="text-[color:var(--brand-dark)] hover:underline dark:text-emerald-400">
                    Accounting → Receivable
                  </Link>
                  .
                </p>
              ) : null}
              {activeId === "employee-ledger" ? (
                <p className="text-xs">
                  Employees ledger needs staff on this branch — add them under{" "}
                  <Link to="/pops/hr/employees" className="text-[color:var(--brand-dark)] hover:underline dark:text-emerald-400">
                    HR → Employees
                  </Link>
                  .
                </p>
              ) : null}
            </div>
          ) : (
            <div className="mt-4">
              <SimpleTable
                rowKey={(r) => `${String(r.label)}-${String(r.meta ?? "")}-${String(r.amount ?? "")}-${String(r.qty ?? "")}`}
                columns={[
                  { key: "label", header: "Item" },
                  {
                    key: "qty",
                    header: "Qty",
                    render: (r) => (r.qty != null ? Number(r.qty).toLocaleString() : "—"),
                  },
                  {
                    key: "amount",
                    header: "Amount",
                    render: (r) => (r.amount != null ? formatPkr(Number(r.amount)) : "—"),
                  },
                  {
                    key: "debit",
                    header: "Debit",
                    render: (r) => (r.debit != null ? formatPkr(Number(r.debit)) : "—"),
                  },
                  {
                    key: "credit",
                    header: "Credit",
                    render: (r) => (r.credit != null ? formatPkr(Number(r.credit)) : "—"),
                  },
                  {
                    key: "balance",
                    header: "Balance",
                    render: (r) => (r.balance != null ? formatPkr(Number(r.balance)) : "—"),
                  },
                  {
                    key: "meta",
                    header: "Details",
                    render: (r) => (r.meta ? String(r.meta) : "—"),
                  },
                ]}
                rows={rows as unknown as Record<string, unknown>[]}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ReportsPage(): JSX.Element {
  const params = useParams<{ reportId?: string }>();
  const reportId = params.reportId?.trim();

  if (!reportId || reportId === "overview") {
    return <ReportsHub />;
  }

  return <ReportDetail reportId={reportId} />;
}
