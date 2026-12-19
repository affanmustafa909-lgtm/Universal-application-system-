import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchAccountingDashboard } from "../../../api/accounting";
import { fetchRestaurantAiInsights, fetchRestaurantAiStatus } from "../../../api/restaurantAi";
import { useAccountingAccess } from "../../../hooks/useAccounting";
import { useCurrency } from "../../../hooks/useCurrency";
import { useActiveSystemId } from "../../../../hooks/useActiveSystemId";
import { PageHeader } from "../../../ui/PageHeader";
import { SimpleTable } from "../../../ui/SimpleTable";
import { AccountingError, AccountingLoading, StatCard } from "./AccountingUi";
import { AccountingFlowBanner } from "./AccountingFlowBanner";
import { mutedClass, panelClass, panelTitleClass } from "../../../lib/themeClasses";
import { IconSparkles } from "../../../components/restaurantAiIcons";
import {
  isTaxAuthorityEnabled,
  useTaxAuthorityFeatures,
} from "../../../hooks/useTaxAuthorityFeatures";

type ModuleLink = {
  to: string;
  label: string;
  hint: string;
};

const MODULE_GROUPS: { title: string; items: ModuleLink[] }[] = [
  {
    title: "Revenue & customers",
    items: [
      { to: "/pops/accounting/sales", label: "Sales ledger", hint: "POS → books" },
      { to: "/pops/accounting/receivable", label: "Receivables", hint: "Customer dues" },
      { to: "/pops/accounting/customers", label: "Customers", hint: "AR accounts" },
    ],
  },
  {
    title: "Spend & suppliers",
    items: [
      { to: "/pops/accounting/expenses", label: "Expenses", hint: "Approvals" },
      { to: "/pops/accounting/purchases", label: "Purchases", hint: "GRN / stock" },
      { to: "/pops/accounting/payable", label: "Payables", hint: "Vendor bills" },
      { to: "/pops/accounting/vendors", label: "Vendors", hint: "Supplier list" },
    ],
  },
  {
    title: "Cash & banking",
    items: [
      { to: "/pops/accounting/cash", label: "Cash drawer", hint: "Sessions" },
      { to: "/pops/accounting/bank", label: "Bank accounts", hint: "Balances" },
      { to: "/pops/closing", label: "End of day", hint: "Closing report" },
    ],
  },
  {
    title: "Ledger & control",
    items: [
      { to: "/pops/accounting/journal", label: "Journal", hint: "Manual entries" },
      { to: "/pops/accounting/accounts", label: "Chart of accounts", hint: "COA" },
      { to: "/pops/accounting/inventory", label: "Inventory books", hint: "Stock value" },
      { to: "/pops/accounting/audit-logs", label: "Audit logs", hint: "Who changed what" },
    ],
  },
  {
    title: "Tax, payroll & reports",
    items: [
      { to: "/pops/accounting/tax", label: "Tax", hint: "GST / output" },
      { to: "/pops/tax", label: "Tax authority", hint: "FBR / PRA" },
      { to: "/pops/accounting/payroll", label: "Payroll", hint: "Staff pay" },
      { to: "/pops/accounting/reports", label: "Reports", hint: "P&L / cash" },
    ],
  },
];

const QUICK_ACTIONS = [
  { to: "/pops/accounting/expenses", label: "Add expense" },
  { to: "/pops/accounting/journal", label: "Journal entry", primary: true },
  { to: "/pops/accounting/receivable", label: "Record receipt" },
  { to: "/pops/accounting/payable", label: "Pay vendor" },
  { to: "/pops/assistant", label: "Ask Azra AI" },
  { to: "/pops/dashboard", label: "Ops dashboard" },
];

function ModuleTile({ item }: { item: ModuleLink }): JSX.Element {
  return (
    <Link
      to={item.to}
      className="group rounded-xl border border-[color:var(--line)] bg-[var(--brand-cream)] px-3 py-2.5 transition hover:border-[color:var(--brand)]/50 hover:bg-white dark:border-slate-700/80 dark:bg-slate-800/50 dark:hover:border-emerald-500/40 dark:hover:bg-slate-800"
    >
      <div className="text-sm font-semibold text-[color:var(--ink)] group-hover:text-[color:var(--brand-dark)] dark:text-slate-100 dark:group-hover:text-emerald-200">
        {item.label}
      </div>
      <div className={`mt-0.5 text-[11px] ${mutedClass}`}>{item.hint}</div>
    </Link>
  );
}

export function AccountingDashboardPage(): JSX.Element {
  const { branch } = useAccountingAccess();
  const { format: formatMoney } = useCurrency();
  const systemId = useActiveSystemId();
  const isRestaurantFamily = systemId === "restaurant" || systemId === "ice-cream-bar";
  const taxFeatures = useTaxAuthorityFeatures();
  const taxEnabled = isTaxAuthorityEnabled(taxFeatures.data);

  const dashboardQuery = useQuery({
    queryKey: ["accounting", "dashboard", branch?.code],
    enabled: Boolean(branch?.code),
    refetchInterval: 30_000,
    queryFn: () => fetchAccountingDashboard(branch!.code),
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

  if (dashboardQuery.isLoading) return <AccountingLoading label="Loading financial dashboard…" />;
  if (dashboardQuery.isError) {
    return <AccountingError message={(dashboardQuery.error as Error).message} />;
  }

  const m = dashboardQuery.data!;
  const marginPct =
    m.monthlyRevenue > 0 ? Math.round((m.profitLoss / m.monthlyRevenue) * 1000) / 10 : null;
  const cashTotal = m.cashInHand + m.bankBalance;

  const moduleGroups = MODULE_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.to === "/pops/tax" && !taxEnabled) return false;
      if (item.to === "/pops/accounting/payroll" && !isRestaurantFamily) return false;
      return true;
    }),
  }));

  const financeInsights = (aiInsightsQuery.data?.cards ?? [])
    .filter((c) => c.category === "sales" || c.category === "profit" || c.category === "forecast")
    .slice(0, 3);

  return (
    <div className="space-y-4">
      <PageHeader
        title="AI finance dashboard"
        subtitle="Complete accounting & finance hub — live KPIs, modules, journals, and Azra insights."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_ACTIONS.map((a) => (
              <Link
                key={a.to}
                to={a.to}
                className={
                  a.primary
                    ? "inline-flex items-center rounded-md bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-[color:var(--brand-fg,var(--ink))] transition hover:bg-[var(--brand-dark)] dark:bg-emerald-600 dark:text-white dark:hover:bg-emerald-500"
                    : "inline-flex items-center rounded-md border border-[color:var(--line)] bg-white px-3 py-2 text-xs font-medium text-[color:var(--ink)] transition hover:bg-[var(--brand-cream)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                }
              >
                {a.label}
              </Link>
            ))}
          </div>
        }
      />

      <AccountingFlowBanner />

      {/* KPI strip — always show full finance picture */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Today's sales" value={formatMoney(m.todaySales)} />
        <StatCard label="Weekly sales" value={formatMoney(m.weeklySales)} />
        <StatCard label="Monthly revenue" value={formatMoney(m.monthlyRevenue)} hint="This month" />
        <StatCard label="Month expenses" value={formatMoney(m.totalExpenses)} hint="This month" />
        <StatCard
          label="Profit / loss"
          value={formatMoney(m.profitLoss)}
          hint={marginPct != null ? `${marginPct}% margin · this month` : "This month"}
        />
        <StatCard label="Receivable" value={formatMoney(m.outstandingReceivable)} />
        <StatCard label="Payable" value={formatMoney(m.outstandingPayable)} />
        <StatCard
          label="Cash + bank"
          value={formatMoney(cashTotal)}
          hint={`${formatMoney(m.cashInHand)} cash · ${formatMoney(m.bankBalance)} bank`}
        />
      </section>

      {/* Azra AI finance strip */}
      <section className={`${panelClass} p-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <IconSparkles className="h-4 w-4 text-[color:var(--brand-dark)] dark:text-emerald-300" />
              <h2 className={panelTitleClass}>Azra AI · finance insights</h2>
            </div>
            <p className={`mt-1 text-xs ${mutedClass}`}>
              Sales, profit, and forecast signals tied to this branch’s books and POS.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/pops/assistant"
              className="rounded-md bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[color:var(--brand-fg,var(--ink))] dark:bg-emerald-600 dark:text-white"
            >
              Open AI chat
            </Link>
            <Link
              to="/pops/dashboard"
              className={`rounded-md border border-[color:var(--line)] px-3 py-1.5 text-xs font-medium text-[color:var(--ink)] dark:border-slate-700 dark:text-slate-200`}
            >
              Ops insights
            </Link>
          </div>
        </div>

        {!isRestaurantFamily ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>
            AI finance insights are available on restaurant / ice-cream editions.
          </p>
        ) : aiStatusQuery.isLoading || aiInsightsQuery.isLoading ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>Loading AI finance signals…</p>
        ) : !aiStatusQuery.data?.openaiConfigured ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>
            Connect an LLM provider in Super Admin to unlock live finance insights here.
          </p>
        ) : financeInsights.length === 0 ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>
            No finance insights yet for this period — keep posting sales and expenses.
          </p>
        ) : (
          <div className="mt-3 grid gap-2 md:grid-cols-3">
            {financeInsights.map((card) => (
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

      {/* Full module hub */}
      <section className={`${panelClass} p-4`}>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className={panelTitleClass}>Finance modules</h2>
            <p className={`mt-1 text-xs ${mutedClass}`}>
              Every accounting workspace in one place — sales through audit.
            </p>
          </div>
          <Link
            to="/pops/accounting/reports"
            className="text-xs font-semibold text-[color:var(--brand-dark)] hover:underline dark:text-emerald-300"
          >
            Open reports →
          </Link>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {moduleGroups.map((group) => (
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
            <h2 className={panelTitleClass}>Top expense categories</h2>
            <Link
              to="/pops/accounting/expenses"
              className="text-[11px] font-medium text-[color:var(--brand-dark)] hover:underline dark:text-emerald-300"
            >
              Manage →
            </Link>
          </div>
          {m.topExpenseCategories.length === 0 ? (
            <p className={`mt-3 text-sm ${mutedClass}`}>No approved expenses this month.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {m.topExpenseCategories.map((c) => (
                <li
                  key={c.category}
                  className="flex justify-between gap-3 rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950/40"
                >
                  <span className="text-[color:var(--ink)] dark:text-slate-200">{c.category}</span>
                  <span className="tabular-nums font-medium text-[color:var(--ink)] dark:text-white">
                    {formatMoney(c.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={`${panelClass} p-4`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className={panelTitleClass}>Liquidity snapshot</h2>
            <Link
              to="/pops/accounting/cash"
              className="text-[11px] font-medium text-[color:var(--brand-dark)] hover:underline dark:text-emerald-300"
            >
              Cash →
            </Link>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {[
              { label: "Cash in hand", value: m.cashInHand, to: "/pops/accounting/cash" },
              { label: "Bank balance", value: m.bankBalance, to: "/pops/accounting/bank" },
              { label: "Receivable", value: m.outstandingReceivable, to: "/pops/accounting/receivable" },
              { label: "Payable", value: m.outstandingPayable, to: "/pops/accounting/payable" },
            ].map((row) => (
              <Link
                key={row.label}
                to={row.to}
                className="rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] px-3 py-2.5 transition hover:border-[color:var(--brand)]/40 dark:border-slate-800 dark:bg-slate-950/40"
              >
                <div className={`text-[10px] font-semibold uppercase tracking-wide ${mutedClass}`}>
                  {row.label}
                </div>
                <div className="mt-1 text-lg font-semibold tabular-nums text-[color:var(--ink)] dark:text-white">
                  {formatMoney(row.value)}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className={`${panelClass} p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={panelTitleClass}>Recent journal entries</h2>
          <Link
            to="/pops/accounting/journal"
            className="text-[11px] font-medium text-[color:var(--brand-dark)] hover:underline dark:text-emerald-300"
          >
            Open journal →
          </Link>
        </div>
        <div className="mt-3 overflow-x-auto">
          <SimpleTable
            rowKey={(r) => String(r.entryRef)}
            columns={[
              { key: "entryRef", header: "Ref" },
              { key: "entryDate", header: "Date" },
              { key: "source", header: "Source" },
              { key: "description", header: "Description" },
            ]}
            rows={m.recentEntries as unknown as Record<string, unknown>[]}
          />
        </div>
      </div>
    </div>
  );
}
