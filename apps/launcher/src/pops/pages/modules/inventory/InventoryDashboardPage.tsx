import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { fetchInventoryDashboard } from "../../../api/inventory";
import { fetchRestaurantAiInsights, fetchRestaurantAiStatus } from "../../../api/restaurantAi";
import { useInventoryAccess } from "../../../hooks/useInventory";
import { useCurrency } from "../../../hooks/useCurrency";
import { useActiveSystemId } from "../../../../hooks/useActiveSystemId";
import {
  loadStockAlertSettings,
  saveStockAlertSettings,
  STOCK_ALERT_SETTINGS_CHANGED_EVENT,
  type StockAlertSettings,
} from "../../../lib/stockAlertSettings";
import { Badge } from "../../../ui/Badge";
import { PageHeader } from "../../../ui/PageHeader";
import { InventoryError, InventoryLoading } from "./InventoryUi";
import { InventoryFlowBanner } from "./InventoryFlowBanner";
import { fieldInputClass, mutedClass, panelClass, panelTitleClass } from "../../../lib/themeClasses";
import { IconSparkles } from "../../../components/restaurantAiIcons";

type ModuleLink = {
  to: string;
  label: string;
  hint: string;
};

const MODULE_GROUPS: { title: string; items: ModuleLink[] }[] = [
  {
    title: "Catalog & suppliers",
    items: [
      { to: "/pops/inventory/ingredients", label: "Ingredients", hint: "Items & reorder" },
      { to: "/pops/inventory/categories", label: "Categories", hint: "Group stock" },
      { to: "/pops/inventory/suppliers", label: "Suppliers", hint: "Vendor list" },
      { to: "/pops/inventory/recipes", label: "Recipes", hint: "BOM / deduction" },
    ],
  },
  {
    title: "Procure & receive",
    items: [
      { to: "/pops/inventory/purchase-orders", label: "Kitchen demand / PO", hint: "Auto reorder" },
      { to: "/pops/inventory/goods-receiving", label: "Goods receiving", hint: "GRN / inbound" },
      { to: "/pops/accounting/purchases", label: "Purchase books", hint: "AP link" },
      { to: "/pops/accounting/vendors", label: "Vendor accounts", hint: "Payables" },
    ],
  },
  {
    title: "Stock control",
    items: [
      { to: "/pops/inventory/stock", label: "Stock management", hint: "On-hand levels" },
      { to: "/pops/inventory/stock-count", label: "Stock count", hint: "Physical audit" },
      { to: "/pops/inventory/adjustments", label: "Adjustments", hint: "Write-up / down" },
      { to: "/pops/inventory/waste", label: "Waste", hint: "Spoil / loss" },
    ],
  },
  {
    title: "Intelligence & books",
    items: [
      { to: "/pops/inventory/reports", label: "Inventory reports", hint: "Usage & value" },
      { to: "/pops/inventory/audit-logs", label: "Audit logs", hint: "Who changed what" },
      { to: "/pops/accounting/inventory", label: "Inventory accounting", hint: "COGS / valuation" },
      { to: "/pops/assistant", label: "Ask Azra AI", hint: "Stock questions" },
    ],
  },
];

const QUICK_ACTIONS = [
  { to: "/pops/inventory/purchase-orders", label: "Kitchen demand" },
  { to: "/pops/inventory/goods-receiving", label: "Receive goods" },
  { to: "/pops/inventory/stock-count", label: "Stock count", primary: true },
  { to: "/pops/inventory/waste", label: "Log waste" },
  { to: "/pops/assistant", label: "Ask Azra AI" },
];

function ModuleTile({ item }: { item: ModuleLink }): JSX.Element {
  return (
    <Link
      to={item.to}
      className="group rounded-xl border border-[color:var(--line)] bg-[var(--brand-cream)] px-3 py-2.5 transition hover:border-[color:var(--brand)]/50 hover:bg-white dark:border-slate-700/80 dark:bg-slate-800/50 dark:hover:border-indigo-500/40 dark:hover:bg-slate-800"
    >
      <div className="text-sm font-semibold text-[color:var(--ink)] group-hover:text-[color:var(--brand-dark)] dark:text-slate-100 dark:group-hover:text-indigo-200">
        {item.label}
      </div>
      <div className={`mt-0.5 text-[11px] ${mutedClass}`}>{item.hint}</div>
    </Link>
  );
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}): JSX.Element {
  return (
    <div className={`${panelClass} p-4`}>
      <div className={`text-xs font-medium uppercase tracking-wider ${mutedClass}`}>{label}</div>
      <div className="mt-1 text-2xl font-semibold text-[color:var(--ink)] dark:text-white">{value}</div>
      {hint ? <div className={`mt-1 text-xs ${mutedClass}`}>{hint}</div> : null}
    </div>
  );
}

export function InventoryDashboardPage(): JSX.Element {
  const { branch } = useInventoryAccess();
  const { format: formatMoney } = useCurrency();
  const systemId = useActiveSystemId();
  const isRestaurantFamily = systemId === "restaurant" || systemId === "ice-cream-bar";

  const [alertSettings, setAlertSettings] = useState<StockAlertSettings>(() =>
    loadStockAlertSettings(branch?.code),
  );
  const [alertNotice, setAlertNotice] = useState<string | null>(null);

  useEffect(() => {
    setAlertSettings(loadStockAlertSettings(branch?.code));
  }, [branch?.code]);

  useEffect(() => {
    function onChanged(event: Event): void {
      const detail = (event as CustomEvent<{ branchCode?: string }>).detail;
      if (!branch?.code || detail?.branchCode === branch.code) {
        setAlertSettings(loadStockAlertSettings(branch?.code));
      }
    }
    window.addEventListener(STOCK_ALERT_SETTINGS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(STOCK_ALERT_SETTINGS_CHANGED_EVENT, onChanged);
  }, [branch?.code]);

  const dashboardQuery = useQuery({
    queryKey: ["inventory", "dashboard", branch?.code],
    enabled: Boolean(branch?.code),
    refetchInterval: 30_000,
    queryFn: () => fetchInventoryDashboard(branch!.code),
  });

  const todayKey = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const monthStart = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  }, []);

  const aiStatusQuery = useQuery({
    queryKey: ["restaurant-ai-status"],
    enabled: isRestaurantFamily,
    staleTime: 60_000,
    queryFn: fetchRestaurantAiStatus,
  });

  const aiInsightsQuery = useQuery({
    queryKey: ["restaurant-ai-insights", branch?.code, monthStart, todayKey],
    enabled: Boolean(branch?.code && isRestaurantFamily && aiStatusQuery.data?.openaiConfigured),
    staleTime: 60_000,
    queryFn: () =>
      fetchRestaurantAiInsights({
        branchCode: branch!.code,
        from: monthStart,
        to: todayKey,
      }),
  });

  if (dashboardQuery.isLoading) return <InventoryLoading label="Loading AI inventory dashboard…" />;
  if (dashboardQuery.isError) {
    return <InventoryError message={(dashboardQuery.error as Error).message} />;
  }

  const m = dashboardQuery.data!;
  const healthScore = Math.max(
    0,
    100 - m.outOfStockItems * 25 - m.lowStockItems * 8 - Math.min(m.expiringItems, 5) * 5,
  );

  const inventoryInsights = (aiInsightsQuery.data?.cards ?? [])
    .filter((c) => c.category === "inventory" || c.category === "forecast" || c.category === "operations")
    .slice(0, 3);

  function saveAlerts(next: StockAlertSettings): void {
    if (!branch?.code) return;
    saveStockAlertSettings(branch.code, next);
    setAlertSettings(next);
    setAlertNotice("Stock alert settings saved.");
    window.setTimeout(() => setAlertNotice(null), 3000);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="AI inventory system"
        subtitle="Complete inventory hub — stock, demand, waste, recipes, and Azra AI forecasts in one place."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_ACTIONS.map((a) => (
              <Link
                key={a.to + a.label}
                to={a.to}
                className={
                  a.primary
                    ? "inline-flex items-center rounded-md bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-[color:var(--brand-fg,var(--ink))] transition hover:bg-[var(--brand-dark)] dark:bg-indigo-600 dark:text-white dark:hover:bg-indigo-500"
                    : "inline-flex items-center rounded-md border border-[color:var(--line)] bg-white px-3 py-2 text-xs font-medium text-[color:var(--ink)] transition hover:bg-[var(--brand-cream)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                }
              >
                {a.label}
              </Link>
            ))}
          </div>
        }
      />

      <InventoryFlowBanner activeStep="Inventory Stock" />

      {/* KPI strip */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total ingredients" value={String(m.totalIngredients)} />
        <StatCard label="Inventory value" value={formatMoney(m.inventoryValue)} />
        <StatCard label="Low stock" value={String(m.lowStockItems)} hint="Below reorder level" />
        <StatCard label="Out of stock" value={String(m.outOfStockItems)} hint="Needs immediate reorder" />
        <StatCard label="Expiring (7 days)" value={String(m.expiringItems)} />
        <StatCard
          label="Today's consumption"
          value={formatMoney(m.todaysConsumption)}
          hint="From recipes & POS"
        />
        <StatCard label="Waste today" value={formatMoney(m.wasteToday)} />
        <StatCard label="Purchase cost (month)" value={formatMoney(m.purchaseCostThisMonth)} />
      </section>

      {/* Azra AI inventory strip */}
      <section className={`${panelClass} p-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <IconSparkles className="h-4 w-4 text-[color:var(--brand-dark)] dark:text-indigo-300" />
              <h2 className={panelTitleClass}>Azra AI · inventory intelligence</h2>
            </div>
            <p className={`mt-1 text-xs ${mutedClass}`}>
              Demand forecast, stock risk, and kitchen signals — tied to POS consumption and reorder levels.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/pops/assistant"
              className="rounded-md bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[color:var(--brand-fg,var(--ink))] dark:bg-indigo-600 dark:text-white"
            >
              Open AI chat
            </Link>
            <Link
              to="/pops/inventory/purchase-orders"
              className="rounded-md border border-[color:var(--line)] px-3 py-1.5 text-xs font-medium text-[color:var(--ink)] dark:border-slate-700 dark:text-slate-200"
            >
              Suggest PO
            </Link>
          </div>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div className="rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] p-3 dark:border-slate-700 dark:bg-slate-950/50">
            <div className={`text-[10px] font-semibold uppercase tracking-wide ${mutedClass}`}>
              Stock health
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-[color:var(--ink)] dark:text-white">
              {healthScore}
              <span className={`ml-1 text-sm font-medium ${mutedClass}`}>/ 100</span>
            </div>
            <p className={`mt-1 text-xs ${mutedClass}`}>
              Based on out-of-stock, low stock, and near-expiry items.
            </p>
          </div>
          <div className="rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] p-3 dark:border-slate-700 dark:bg-slate-950/50">
            <div className={`text-[10px] font-semibold uppercase tracking-wide ${mutedClass}`}>
              Reorder focus
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-[color:var(--ink)] dark:text-white">
              {m.outOfStockItems + m.lowStockItems}
            </div>
            <p className={`mt-1 text-xs ${mutedClass}`}>
              Items to cover via kitchen demand / purchase orders.
            </p>
          </div>
          <div className="rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] p-3 dark:border-slate-700 dark:bg-slate-950/50">
            <div className={`text-[10px] font-semibold uppercase tracking-wide ${mutedClass}`}>
              Waste vs usage
            </div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-[color:var(--ink)] dark:text-white">
              {formatMoney(m.wasteToday)}
              <span className={`ml-1 text-xs font-medium ${mutedClass}`}>waste today</span>
            </div>
            <p className={`mt-1 text-xs ${mutedClass}`}>
              Consumption today: {formatMoney(m.todaysConsumption)}
            </p>
          </div>
        </div>

        {!isRestaurantFamily ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>
            Live AI inventory insights are available on restaurant / ice-cream editions.
          </p>
        ) : aiStatusQuery.isLoading || aiInsightsQuery.isLoading ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>Loading AI inventory signals…</p>
        ) : !aiStatusQuery.data?.openaiConfigured ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>
            Connect an LLM provider in Super Admin to unlock live inventory forecasts here.
          </p>
        ) : inventoryInsights.length === 0 ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>
            No inventory insights yet — keep posting POS sales and stock movements.
          </p>
        ) : (
          <div className="mt-3 grid gap-2 md:grid-cols-3">
            {inventoryInsights.map((card) => (
              <div
                key={`${card.category}-${card.title}`}
                className="rounded-lg border border-[color:var(--line)] bg-white p-3 dark:border-slate-700 dark:bg-slate-900/60"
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

      {/* Auto alerts */}
      <section className={`${panelClass} p-4`}>
        <h2 className={panelTitleClass}>Automatic quantity alerts</h2>
        <p className={`mt-1 text-xs ${mutedClass}`}>
          Notify when stock reaches each ingredient&apos;s reorder level (set on Ingredients). Optional buffer
          triggers the alert earlier — Azra AI can use these thresholds for demand prompts.
        </p>
        {alertNotice ? (
          <p className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">{alertNotice}</p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-end gap-4">
          <label className={`flex items-center gap-2 text-xs text-[color:var(--ink)] dark:text-slate-300`}>
            <input
              type="checkbox"
              checked={alertSettings.autoNotifyEnabled}
              onChange={(e) =>
                saveAlerts({ ...alertSettings, autoNotifyEnabled: e.target.checked })
              }
            />
            Enable automatic stock notifications
          </label>
          <label className={`block text-xs ${mutedClass}`}>
            Extra buffer (units above reorder level)
            <input
              type="number"
              min={0}
              max={10000}
              className={`mt-1 w-28 ${fieldInputClass}`}
              value={alertSettings.notifyBufferQty}
              disabled={!alertSettings.autoNotifyEnabled}
              onChange={(e) =>
                saveAlerts({
                  ...alertSettings,
                  notifyBufferQty: Math.max(0, Number(e.target.value) || 0),
                })
              }
            />
          </label>
        </div>
      </section>

      {/* Full module hub */}
      <section className={`${panelClass} p-4`}>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className={panelTitleClass}>Inventory modules</h2>
            <p className={`mt-1 text-xs ${mutedClass}`}>
              Full AI-integrated stock platform — procure through audit and books.
            </p>
          </div>
          <Link
            to="/pops/inventory/reports"
            className="text-xs font-semibold text-[color:var(--brand-dark)] hover:underline dark:text-indigo-300"
          >
            Open reports →
          </Link>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {MODULE_GROUPS.map((group) => (
            <div key={group.title}>
              <div className={`mb-2 text-[11px] font-semibold uppercase tracking-wide ${mutedClass}`}>
                {group.title}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {group.items.map((item) => (
                  <ModuleTile key={item.to} item={item} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${panelClass} p-4`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className={panelTitleClass}>Live stock alerts</h2>
            <Link
              to="/pops/inventory/purchase-orders"
              className="text-[11px] font-medium text-[color:var(--brand-dark)] hover:underline dark:text-indigo-300"
            >
              Create PO →
            </Link>
          </div>
          {m.alerts.length === 0 ? (
            <p className={`mt-3 text-sm ${mutedClass}`}>No alerts — stock levels look good.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {m.alerts.map((a) => (
                <li
                  key={a.message}
                  className="flex items-start justify-between gap-2 rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950/40"
                >
                  <span className="text-[color:var(--ink)] dark:text-slate-300">{a.message}</span>
                  <Badge tone={a.severity === "danger" ? "danger" : a.severity === "warning" ? "warning" : "info"}>
                    {a.type}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={`${panelClass} p-4`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className={panelTitleClass}>Ops shortcuts</h2>
            <Link
              to="/pops/pos"
              className="text-[11px] font-medium text-[color:var(--brand-dark)] hover:underline dark:text-indigo-300"
            >
              Open POS →
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[
              { to: "/pops/inventory/ingredients", label: "Set reorder levels" },
              { to: "/pops/inventory/recipes", label: "Link recipes" },
              { to: "/pops/inventory/stock-count", label: "Run stock count" },
              { to: "/pops/inventory/waste", label: "Record waste" },
              { to: "/pops/inventory/goods-receiving", label: "Receive delivery" },
              { to: "/pops/accounting/inventory", label: "Post to books" },
            ].map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] px-3 py-2 text-sm font-medium text-[color:var(--ink)] transition hover:border-[color:var(--brand)]/40 dark:border-slate-700/80 dark:bg-slate-800/50 dark:text-slate-200 dark:hover:border-indigo-500/40"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
