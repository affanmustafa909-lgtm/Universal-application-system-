import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useAdaptiveRefetchInterval } from "../../lib/useAdaptiveRefetchInterval";
import { useSessionStore } from "../../stores/sessionStore";
import { usePopsStore } from "../../stores/popsStore";
import { fetchAccountingDashboard } from "../api/accounting";
import { fetchCompletedOrders } from "../api/billing";
import { fetchKitchenTickets } from "../api/kitchen";
import { fetchDashboard, SessionExpiredError, isSessionExpiredError } from "../api/operations";
import { AiInsightsPanel } from "../components/dashboard/AiInsightsPanel";
import { DashboardChartsGrid } from "../components/dashboard/DashboardChartsGrid";
import { summarizePendingOrders } from "../lib/pendingOrdersMetrics";
import {
  loadBusinessDaySettings,
  formatBusinessDayRange,
  BUSINESS_DAY_CHANGED_EVENT,
  type BusinessDaySettings,
} from "../lib/businessDay";
import {
  businessDateKey,
  currentBusinessDateKey,
  karachiTime,
  payableCompletedOrders,
  salesMetricsFromOrders,
  timeToMinutes,
} from "../lib/orderSales";
import { PageHeader } from "../ui/PageHeader";
import { erpEntryPathForRole, sessionCanManageUsers } from "../lib/roleAccess";
import { format12Hour, TimeAmPmInput } from "../components/TimeAmPmInput";
import { prettyNameFromEmail, resolveSessionPrintName } from "../lib/printTicket";
import { useCurrency } from "../hooks/useCurrency";

function slaLabel(status: "green" | "yellow" | "red"): string {
  if (status === "green") return "SLA green";
  if (status === "yellow") return "SLA yellow";
  return "SLA red";
}

type TopProduct = { label: string; qty: number; revenue: number };

function topProductsAlphabetical(orders: ReturnType<typeof payableCompletedOrders>): TopProduct[] {
  const map = new Map<string, TopProduct>();
  for (const order of orders) {
    for (const line of order.lines) {
      const existing = map.get(line.label) ?? { label: line.label, qty: 0, revenue: 0 };
      existing.qty += line.qty;
      existing.revenue += line.unitPrice * line.qty;
      map.set(line.label, existing);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
}

const ZOOM_LEVELS = [0.6, 0.75, 0.85, 1, 1.15, 1.3, 1.5] as const;

export function PopsDashboardPage(): JSX.Element {
  const navigate = useNavigate();
  const claims = useSessionStore((s) => s.claims);
  const sessionEmail = useSessionStore((s) => s.email);
  const accessToken = useSessionStore((s) => s.accessToken);
  const branch = usePopsStore((s) => s.branch);
  const { format: formatPkr } = useCurrency();
  const displayRole = usePopsStore((s) => s.displayRole);
  const signedInAs =
    resolveSessionPrintName(claims?.sub) ||
    (sessionEmail ? prettyNameFromEmail(sessionEmail) : "") ||
    sessionEmail?.trim() ||
    "User";
  const canViewDashboard = sessionCanManageUsers(claims);
  const ordersPollMs = useAdaptiveRefetchInterval(10_000);
  const dashboardPollMs = useAdaptiveRefetchInterval(30_000);
  const pendingPollMs = useAdaptiveRefetchInterval(5_000);
  const accountingPollMs = useAdaptiveRefetchInterval(60_000);

  useEffect(() => {
    if (!canViewDashboard) {
      navigate(erpEntryPathForRole("restaurant", displayRole), { replace: true });
    }
  }, [canViewDashboard, displayRole, navigate]);

  const [businessDay, setBusinessDay] = useState<BusinessDaySettings>(() =>
    loadBusinessDaySettings(branch?.code),
  );
  const todayKey = useMemo(() => currentBusinessDateKey(businessDay), [businessDay]);
  const [fromDate, setFromDate] = useState(todayKey);
  const [toDate, setToDate] = useState(todayKey);
  const [fromTime, setFromTime] = useState("");
  const [toTime, setToTime] = useState("");
  const [zoomIndex, setZoomIndex] = useState(3);
  const [dateFilterOpen, setDateFilterOpen] = useState(false);

  useEffect(() => {
    setBusinessDay(loadBusinessDaySettings(branch?.code));
    const key = currentBusinessDateKey(loadBusinessDaySettings(branch?.code));
    setFromDate(key);
    setToDate(key);
    setFromTime("");
    setToTime("");
  }, [branch?.code]);

  useEffect(() => {
    function onBusinessDayChanged(event: Event): void {
      const detail = (event as CustomEvent<{ branchCode?: string }>).detail;
      if (!branch?.code || detail?.branchCode === branch.code) {
        setBusinessDay(loadBusinessDaySettings(branch?.code));
      }
    }
    window.addEventListener(BUSINESS_DAY_CHANGED_EVENT, onBusinessDayChanged);
    return () => window.removeEventListener(BUSINESS_DAY_CHANGED_EVENT, onBusinessDayChanged);
  }, [branch?.code]);

  const ordersQuery = useQuery({
    queryKey: ["orders", branch?.code],
    enabled: Boolean(branch?.code),
    refetchInterval: ordersPollMs,
    queryFn: () => fetchCompletedOrders(branch!.code),
  });

  const dashboardQuery = useQuery({
    queryKey: ["operations", "dashboard", accessToken, branch?.code],
    enabled: Boolean(accessToken && branch?.code),
    refetchInterval: dashboardPollMs,
    queryFn: () => fetchDashboard(branch!.code),
  });

  const pendingQuery = useQuery({
    queryKey: ["kitchen", branch?.code],
    enabled: Boolean(branch?.code),
    refetchInterval: pendingPollMs,
    queryFn: () => fetchKitchenTickets(branch!.code),
  });

  const accountingQuery = useQuery({
    queryKey: ["accounting", "dashboard", branch?.code],
    enabled: Boolean(branch?.code),
    refetchInterval: accountingPollMs,
    queryFn: () => fetchAccountingDashboard(branch!.code),
  });

  const completedOrdersForSales = useMemo(
    () => payableCompletedOrders(ordersQuery.data ?? []),
    [ordersQuery.data],
  );

  const dateFilteredOrders = useMemo(() => {
    if (!fromDate && !toDate && !fromTime && !toTime) return completedOrdersForSales;
    return completedOrdersForSales.filter((order) => {
      const key = businessDateKey(order.createdAt, businessDay);
      if (fromDate && key < fromDate) return false;
      if (toDate && key > toDate) return false;
      if (fromTime || toTime) {
        const mins = timeToMinutes(karachiTime(order.createdAt));
        if (fromTime && mins < timeToMinutes(fromTime)) return false;
        if (toTime && mins > timeToMinutes(toTime)) return false;
      }
      return true;
    });
  }, [completedOrdersForSales, fromDate, toDate, fromTime, toTime, businessDay]);

  const topProducts = useMemo(
    () => topProductsAlphabetical(dateFilteredOrders),
    [dateFilteredOrders],
  );

  const pendingSummary = useMemo(
    () => summarizePendingOrders(pendingQuery.data ?? []),
    [pendingQuery.data],
  );

  const orderSales = useMemo(
    () => salesMetricsFromOrders(dateFilteredOrders, businessDay),
    [dateFilteredOrders, businessDay],
  );

  /** Calendar week/month sales from live bills — keeps Financial overview filled when journals lag. */
  const orderPeriodSales = useMemo(() => {
    const now = new Date();
    const todayKey = currentBusinessDateKey(businessDay);
    const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
    const weekStartKey = weekAgo.toISOString().slice(0, 10);
    const monthStartKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    let week = 0;
    let month = 0;
    for (const order of completedOrdersForSales) {
      const key = businessDateKey(order.createdAt, businessDay);
      if (key >= weekStartKey && key <= todayKey) week += order.total;
      if (key >= monthStartKey && key <= todayKey) month += order.total;
    }
    return { week, month };
  }, [completedOrdersForSales, businessDay]);

  useEffect(() => {
    const expired =
      isSessionExpiredError(dashboardQuery.error) || isSessionExpiredError(ordersQuery.error);
    if (expired) {
      navigate("/role", { replace: true });
      return;
    }
    const message = dashboardQuery.error instanceof Error ? dashboardQuery.error.message : "";
    if (message.startsWith("Branch not found")) {
      usePopsStore.getState().clearBranch();
      navigate("/pops/branches", { replace: true });
    }
  }, [dashboardQuery.error, ordersQuery.error, navigate]);

  const metrics = dashboardQuery.data?.metrics;
  const zoom = ZOOM_LEVELS[zoomIndex];

  const salesHint =
    orderSales.todayAmountPkr > 0
      ? `${orderSales.changePercent >= 0 ? "+" : ""}${orderSales.changePercent}% vs yesterday · ${orderSales.orderCount} orders in range`
      : orderSales.orderCount > 0
        ? `${orderSales.orderCount} orders in selected range`
        : "Pay or complete orders — totals match POS → Orders";

  const statCards = [
    {
      label: fromDate === toDate && fromDate === todayKey ? "Sales (today)" : "Sales (range)",
      value: ordersQuery.isLoading ? "…" : formatPkr(orderSales.allCompletedAmountPkr),
      hint: `${fromDate} → ${toDate} · ${salesHint}`,
    },
    {
      label: "Active orders",
      value: pendingQuery.isLoading ? "…" : String(pendingSummary.total),
      hint: `${pendingSummary.newCount} new · ${pendingSummary.cookingCount} cooking · ${pendingSummary.readyCount} ready`,
    },
    {
      label: "Pending orders",
      value: pendingQuery.isLoading ? "…" : String(pendingSummary.total),
      hint: `${pendingSummary.priorityCount} priority · ${slaLabel(pendingSummary.slaStatus)}`,
    },
    {
      label: "Low stock SKUs",
      value: dashboardQuery.isLoading ? "…" : String(metrics?.lowStock.skuCount ?? 0),
      hint: dashboardQuery.isError
        ? "Inventory metrics unavailable — other dashboard data still works"
        : metrics
          ? `${metrics.lowStock.criticalCount} critical reorder`
          : "Loading inventory…",
    },
  ];

  const showInsights = !ordersQuery.isLoading && !ordersQuery.isError;
  const showPulse = Boolean(branch?.code);

  const financeCards = useMemo(() => {
    const a = accountingQuery.data;
    const loading = accountingQuery.isLoading && !a;
    const todaySales = a && a.todaySales > 0 ? a.todaySales : orderSales.todayAmountPkr;
    const weeklySales = a && a.weeklySales > 0 ? a.weeklySales : orderPeriodSales.week;
    const monthlyRevenue = a && a.monthlyRevenue > 0 ? a.monthlyRevenue : orderPeriodSales.month;
    const expenses = a?.totalExpenses ?? 0;
    const profitLoss =
      a && (a.monthlyRevenue > 0 || a.totalExpenses > 0)
        ? a.profitLoss
        : monthlyRevenue - expenses;
    const cashBank = (a?.cashInHand ?? 0) + (a?.bankBalance ?? 0);
    // When journals are empty, treat collected POS sales as cash-in-hand for the overview.
    const cashDisplay = cashBank > 0 ? cashBank : monthlyRevenue;
    return [
      { label: "Today's sales", value: loading ? "…" : formatPkr(todaySales) },
      { label: "Weekly sales", value: loading ? "…" : formatPkr(weeklySales) },
      { label: "Monthly revenue", value: loading ? "…" : formatPkr(monthlyRevenue) },
      { label: "Month expenses", value: loading ? "…" : formatPkr(expenses) },
      { label: "Profit / loss", value: loading ? "…" : formatPkr(profitLoss) },
      { label: "Receivable", value: loading ? "…" : formatPkr(a?.outstandingReceivable ?? 0) },
      { label: "Payable", value: loading ? "…" : formatPkr(a?.outstandingPayable ?? 0) },
      { label: "Cash + bank", value: loading ? "…" : formatPkr(cashDisplay) },
    ];
  }, [
    accountingQuery.data,
    accountingQuery.isLoading,
    orderSales.todayAmountPkr,
    orderPeriodSales.week,
    orderPeriodSales.month,
    formatPkr,
  ]);

  if (!canViewDashboard) {
    return <p className="text-sm text-slate-400">Redirecting…</p>;
  }

  return (
    <div className="erp-page-stack">
      <PageHeader
        title="Operations dashboard"
        subtitle={`Signed in as ${signedInAs} · Branch ${branch?.name ?? "—"}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1.5 text-xs font-semibold text-[color:var(--ink)] hover:bg-[var(--brand-cream)]"
              onClick={() => setZoomIndex((i) => Math.max(0, i - 1))}
              disabled={zoomIndex === 0}
            >
              Zoom out
            </button>
            <span className="text-xs text-slate-500">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className="rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1.5 text-xs font-semibold text-[color:var(--ink)] hover:bg-[var(--brand-cream)]"
              onClick={() => setZoomIndex((i) => Math.min(ZOOM_LEVELS.length - 1, i + 1))}
              disabled={zoomIndex === ZOOM_LEVELS.length - 1}
            >
              Zoom in
            </button>
            <Link
              to="/pops/closing"
              className="rounded-lg bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-[color:var(--brand-fg,var(--ink))] hover:bg-[var(--brand-dark)]"
            >
              End of day
            </Link>
          </div>
        }
      />

      <div className="rounded-xl border border-[var(--line)] bg-white p-2.5 shadow-card sm:p-3 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink)] sm:text-xs dark:text-slate-300">
              Date &amp; time filter
            </h2>
            <p className="mt-0.5 hidden text-[10px] text-slate-500 sm:block">
              Filters live pulse, sales, charts, and items sold (business day · PKT).
            </p>
            <p className="mt-0.5 truncate text-[10px] text-slate-500 sm:hidden">
              {fromDate === toDate ? fromDate : `${fromDate} → ${toDate}`}
              {fromTime || toTime
                ? ` · ${format12Hour(fromTime) || "12:00 AM"}–${format12Hour(toTime) || "11:59 PM"}`
                : ""}
              {" · "}
              {dateFilteredOrders.length} orders
            </p>
          </div>
          <button
            type="button"
            className="shrink-0 rounded-md border border-[var(--line)] px-2 py-1 text-[10px] font-semibold text-[color:var(--ink)] sm:hidden dark:border-slate-700"
            onClick={() => setDateFilterOpen((o) => !o)}
            aria-expanded={dateFilterOpen}
          >
            {dateFilterOpen ? "Hide" : "Edit"}
          </button>
        </div>

        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            className={`shrink-0 rounded-md border px-2.5 py-1 text-[10px] font-semibold ${
              fromDate === todayKey && toDate === todayKey && !fromTime && !toTime
                ? "border-[color:var(--brand)]/40 bg-[color:var(--brand)]/10 text-[color:var(--brand)] dark:text-[color:var(--brand-yellow)]"
                : "border-[var(--line)] text-[color:var(--muted)] hover:bg-[var(--brand-cream)] dark:border-slate-600 dark:text-slate-300"
            }`}
            onClick={() => {
              setFromDate(todayKey);
              setToDate(todayKey);
              setFromTime("");
              setToTime("");
            }}
          >
            Today
          </button>
          <button
            type="button"
            className="shrink-0 rounded-md border border-[var(--line)] px-2.5 py-1 text-[10px] text-[color:var(--muted)] hover:bg-[var(--brand-cream)] dark:border-slate-600 dark:text-slate-300"
            onClick={() => {
              const d = new Date(`${todayKey}T12:00:00`);
              d.setDate(d.getDate() - 1);
              const y = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
              setFromDate(y);
              setToDate(y);
              setFromTime("");
              setToTime("");
            }}
          >
            Yesterday
          </button>
          <button
            type="button"
            className="shrink-0 rounded-md border border-[var(--line)] px-2.5 py-1 text-[10px] text-[color:var(--muted)] hover:bg-[var(--brand-cream)] dark:border-slate-600 dark:text-slate-300"
            onClick={() => {
              const end = new Date(`${todayKey}T12:00:00`);
              const start = new Date(end);
              start.setDate(start.getDate() - 6);
              const fmt = (d: Date) =>
                `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
              setFromDate(fmt(start));
              setToDate(fmt(end));
              setFromTime("");
              setToTime("");
            }}
          >
            Last 7 days
          </button>
        </div>

        <div
          className={`${
            dateFilterOpen ? "mt-2 grid" : "hidden"
          } grid-cols-2 gap-2 sm:mt-3 sm:grid sm:grid-cols-2 sm:gap-3 md:grid-cols-4`}
        >
          <label className="min-w-0 text-[10px] text-slate-500 sm:text-xs">
            From date
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="mt-1 block w-full min-w-0 rounded border border-[var(--line)] bg-white px-2 py-1.5 text-xs text-[color:var(--ink)] sm:text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </label>
          <label className="min-w-0 text-[10px] text-slate-500 sm:text-xs">
            To date
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="mt-1 block w-full min-w-0 rounded border border-[var(--line)] bg-white px-2 py-1.5 text-xs text-[color:var(--ink)] sm:text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </label>
          <div className="min-w-0 text-[10px] text-slate-500 sm:text-xs">
            From time
            <TimeAmPmInput className="mt-1 w-full" value={fromTime} onChange={setFromTime} aria-label="From time" />
          </div>
          <div className="min-w-0 text-[10px] text-slate-500 sm:text-xs">
            To time
            <TimeAmPmInput className="mt-1 w-full" value={toTime} onChange={setToTime} aria-label="To time" />
          </div>
          {(fromTime || toTime) && (
            <button
              type="button"
              className="col-span-2 rounded-md border border-[var(--line)] px-3 py-1.5 text-xs text-[color:var(--muted)] hover:bg-[var(--brand-cream)] md:col-span-4 dark:border-slate-600"
              onClick={() => {
                setFromTime("");
                setToTime("");
              }}
            >
              Clear time
            </button>
          )}
        </div>

        <p className="mt-2 hidden text-xs text-slate-500 sm:block">
          {fromTime || toTime
            ? `${format12Hour(fromTime) || "12:00 AM"} – ${format12Hour(toTime) || "11:59 PM"} (PKT)`
            : formatBusinessDayRange(businessDay)}{" "}
          · {dateFilteredOrders.length} orders in range
        </p>
      </div>

      {dashboardQuery.isError && !isSessionExpiredError(dashboardQuery.error) ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          Dashboard metrics could not load ({(dashboardQuery.error as Error).message}). Sales and
          kitchen counts below still update from live orders.
        </div>
      ) : null}

      {ordersQuery.isError && !isSessionExpiredError(ordersQuery.error) ? (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          Could not load completed orders for sales: {(ordersQuery.error as Error).message}
        </p>
      ) : null}

      <div style={{ transform: `scale(${zoom})`, transformOrigin: "top left", width: `${100 / zoom}%` }}>
        {showPulse ? (
          <>
            <section>
              <h2 className="dashboard-section-title">Live pulse</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {statCards.map((c) => (
                  <div key={c.label} data-ui="dashboard-stat-card">
                    <div className="dashboard-stat-label">{c.label}</div>
                    <div className="dashboard-stat-value">{c.value}</div>
                    <div className="dashboard-stat-hint">{c.hint}</div>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="dashboard-section-title">Financial overview</h2>
                <Link to="/pops/accounting" className="dashboard-finance-link">
                  Open accounting →
                </Link>
              </div>
              {accountingQuery.isError ? (
                <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                  Accounting metrics unavailable
                  {accountingQuery.error instanceof Error ? `: ${accountingQuery.error.message}` : ""}.
                  Sales above still update from live orders.
                </p>
              ) : null}
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {financeCards.map((c) => (
                  <div key={c.label} className="dashboard-finance-card" data-ui="dashboard-stat-card">
                    <div className="dashboard-finance-label">{c.label}</div>
                    <div className="dashboard-stat-value text-xl">{c.value}</div>
                  </div>
                ))}
              </div>
            </section>

            {branch?.code ? (
              <AiInsightsPanel branchCode={branch.code} from={fromDate} to={toDate} />
            ) : null}

            {showInsights && metrics ? (
              <DashboardChartsGrid
                completedOrders={dateFilteredOrders}
                metrics={metrics}
                pendingTickets={pendingQuery.data ?? []}
                businessDay={businessDay}
              />
            ) : null}

            {topProducts.length > 0 ? (
              <section className="mt-6">
                <h2 className="dashboard-section-title">Items sold (A–Z)</h2>
                <div className="mt-3 overflow-x-auto rounded-xl border border-[var(--line)] bg-white shadow-card dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[var(--brand-cream)] text-[var(--muted)] dark:bg-slate-900/60">
                      <tr>
                        <th className="px-3 py-2">Item</th>
                        <th className="px-3 py-2 text-right">Qty</th>
                        <th className="px-3 py-2 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topProducts.map((p) => (
                        <tr
                          key={p.label}
                          className="border-t border-[var(--line)] dark:border-slate-800/60"
                        >
                          <td className="px-3 py-2 text-[color:var(--ink)] dark:text-slate-200">
                            {p.label}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[color:var(--muted)]">
                            {p.qty}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-[color:var(--ink)] dark:text-slate-300">
                            {formatPkr(p.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
