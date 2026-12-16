import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { fetchHrDashboard } from "../../../api/hr";
import { fetchRestaurantAiInsights, fetchRestaurantAiStatus } from "../../../api/restaurantAi";
import { formatPkr, useHrAccess } from "../../../hooks/useHr";
import { useActiveSystemId } from "../../../../hooks/useActiveSystemId";
import { Badge } from "../../../ui/Badge";
import { PageHeader } from "../../../ui/PageHeader";
import { SimpleTable } from "../../../ui/SimpleTable";
import { HrError, HrLoading } from "./HrUi";
import { mutedClass, panelClass, panelTitleClass } from "../../../lib/themeClasses";
import { IconSparkles } from "../../../components/restaurantAiIcons";

type ModuleLink = { to: string; label: string; hint: string };

const MODULE_GROUPS: { title: string; items: ModuleLink[] }[] = [
  {
    title: "People & roster",
    items: [
      { to: "/pops/hr/employees", label: "Employees", hint: "Staff directory" },
      { to: "/pops/hr/duties", label: "Counter duties", hint: "Assign stations" },
      { to: "/pops/hr/attendance", label: "Attendance", hint: "Clock in / out" },
      { to: "/pops/hr/leave", label: "Leave", hint: "Approvals" },
    ],
  },
  {
    title: "Pay & meals",
    items: [
      { to: "/pops/hr/payroll", label: "Payroll runs", hint: "Generate pay" },
      { to: "/pops/hr/salary-slips", label: "Salary slips", hint: "Staff payslips" },
      { to: "/pops/hr/staff-food", label: "Staff food", hint: "Meals log" },
      { to: "/pops/accounting/payroll", label: "Payroll GL", hint: "Accounting link" },
    ],
  },
];

const QUICK_ACTIONS = [
  { to: "/pops/hr/duties", label: "Assign counters", primary: true },
  { to: "/pops/hr/leave", label: "Leave approvals" },
  { to: "/pops/hr/payroll", label: "Run payroll" },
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

export function HrDashboardPage(): JSX.Element {
  const { branch } = useHrAccess();
  const systemId = useActiveSystemId();
  const isRestaurantFamily = systemId === "restaurant" || systemId === "ice-cream-bar";

  const dashboardQuery = useQuery({
    queryKey: ["hr", "dashboard", branch?.code],
    enabled: Boolean(branch?.code),
    refetchInterval: 30_000,
    queryFn: () => fetchHrDashboard(branch!.code),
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

  if (dashboardQuery.isLoading) return <HrLoading label="Loading AI HR dashboard…" />;
  if (dashboardQuery.isError) {
    return <HrError message={(dashboardQuery.error as Error).message} />;
  }

  const d = dashboardQuery.data!;
  const pay = d.payPeriodSummary;
  const assignedToday = d.assignedToday ?? d.todaysDuties?.length ?? 0;
  const unassignedToday = d.unassignedToday ?? Math.max(0, d.activeEmployees - assignedToday);
  const hrInsights = (aiInsightsQuery.data?.cards ?? [])
    .filter((c) => c.category === "operations" || c.category === "customers" || c.category === "forecast")
    .slice(0, 3);

  return (
    <div className="space-y-4">
      <PageHeader
        title="AI HR & payroll"
        subtitle="Staff, counter duties, attendance, leave, and payroll — with Azra insights."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_ACTIONS.map((a) => (
              <Link
                key={a.to}
                to={a.to}
                className={
                  a.primary
                    ? "inline-flex items-center rounded-md bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-[color:var(--brand-fg,var(--ink))] dark:bg-indigo-600 dark:text-white"
                    : "inline-flex items-center rounded-md border border-[color:var(--line)] bg-white px-3 py-2 text-xs font-medium text-[color:var(--ink)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                }
              >
                {a.label}
              </Link>
            ))}
          </div>
        }
      />

      <div className="rounded-xl border border-[color:var(--brand)]/25 bg-[color:var(--brand)]/8 px-4 py-3 dark:border-indigo-500/25 dark:bg-indigo-500/10">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[color:var(--brand-dark)] dark:text-indigo-300/90">
          AI · Integrated people flow
        </div>
        <p className={`mt-1.5 text-sm font-medium text-[color:var(--ink)] dark:text-slate-200`}>
          Employees → Counter duties → Attendance → Leave → Payroll → Accounting
        </p>
        <p className={`mt-1 text-xs ${mutedClass}`}>
          Assign counters daily, save everyday duties, and let Azra flag coverage gaps.
        </p>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active employees" value={String(d.activeEmployees)} />
        <StatCard
          label="Present today"
          value={String(d.presentToday)}
          hint={`${d.lateToday} late · ${d.absentToday} absent`}
        />
        <StatCard
          label="On counter / duty"
          value={String(assignedToday)}
          hint={`${unassignedToday} still unassigned`}
        />
        <StatCard
          label="Latest payroll"
          value={d.latestPayroll?.payrollRef ?? "—"}
          hint={d.latestPayroll ? d.latestPayroll.status : "No runs yet"}
        />
      </section>

      <section className={`${panelClass} p-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <IconSparkles className="h-4 w-4 text-[color:var(--brand-dark)] dark:text-indigo-300" />
              <h2 className={panelTitleClass}>Azra AI · workforce insights</h2>
            </div>
            <p className={`mt-1 text-xs ${mutedClass}`}>
              Coverage, operations, and forecast signals tied to this branch’s roster.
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
              to="/pops/hr/duties"
              className="rounded-md border border-[color:var(--line)] px-3 py-1.5 text-xs font-medium text-[color:var(--ink)] dark:border-slate-700 dark:text-slate-200"
            >
              Fix duty board
            </Link>
          </div>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div className="rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] p-3 dark:border-slate-700 dark:bg-slate-950/50">
            <div className={`text-[10px] font-semibold uppercase tracking-wide ${mutedClass}`}>
              Coverage
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-[color:var(--ink)] dark:text-white">
              {d.activeEmployees > 0
                ? Math.round((assignedToday / d.activeEmployees) * 100)
                : 0}
              <span className={`ml-1 text-sm font-medium ${mutedClass}`}>%</span>
            </div>
            <p className={`mt-1 text-xs ${mutedClass}`}>Share of staff assigned to a counter today.</p>
          </div>
          <div className="rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] p-3 dark:border-slate-700 dark:bg-slate-950/50">
            <div className={`text-[10px] font-semibold uppercase tracking-wide ${mutedClass}`}>
              Attendance gap
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-[color:var(--ink)] dark:text-white">
              {Math.max(0, d.activeEmployees - d.presentToday - d.lateToday)}
            </div>
            <p className={`mt-1 text-xs ${mutedClass}`}>Active staff not marked present/late yet.</p>
          </div>
          <div className="rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] p-3 dark:border-slate-700 dark:bg-slate-950/50">
            <div className={`text-[10px] font-semibold uppercase tracking-wide ${mutedClass}`}>
              Pending leave
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums text-[color:var(--ink)] dark:text-white">
              {d.pendingLeave}
            </div>
            <p className={`mt-1 text-xs ${mutedClass}`}>Approvals waiting on managers.</p>
          </div>
        </div>

        {!isRestaurantFamily ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>
            Live AI workforce insights are available on restaurant / ice-cream editions.
          </p>
        ) : aiStatusQuery.isLoading || aiInsightsQuery.isLoading ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>Loading AI workforce signals…</p>
        ) : !aiStatusQuery.data?.openaiConfigured ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>
            Connect an LLM provider in Super Admin to unlock live HR insights here.
          </p>
        ) : hrInsights.length === 0 ? (
          <p className={`mt-3 text-sm ${mutedClass}`}>
            No workforce insights yet — keep attendance and duties updated.
          </p>
        ) : (
          <div className="mt-3 grid gap-2 md:grid-cols-3">
            {hrInsights.map((card) => (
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

      <section className={`${panelClass} p-4`}>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className={panelTitleClass}>HR modules</h2>
            <p className={`mt-1 text-xs ${mutedClass}`}>Full people platform — roster through payroll.</p>
          </div>
          <Link
            to="/pops/hr/duties"
            className="text-xs font-semibold text-[color:var(--brand-dark)] hover:underline dark:text-indigo-300"
          >
            Open duty board →
          </Link>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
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
          <div className="flex items-center justify-between">
            <h2 className={panelTitleClass}>Today&apos;s counter duties</h2>
            <Link
              to="/pops/hr/duties"
              className="text-xs font-medium text-[color:var(--brand-dark)] hover:underline dark:text-indigo-300"
            >
              Manage →
            </Link>
          </div>
          {(d.todaysDuties ?? []).length === 0 ? (
            <p className={`mt-3 text-sm ${mutedClass}`}>
              No counter assignments yet. Open the duty board to assign staff and save everyday duties.
            </p>
          ) : (
            <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto">
              {(d.todaysDuties ?? []).map((duty) => (
                <li
                  key={duty.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950/40"
                >
                  <div>
                    <div className="font-medium text-[color:var(--ink)] dark:text-slate-100">
                      {duty.employeeName}
                    </div>
                    <div className={`text-[11px] ${mutedClass}`}>
                      {duty.employeeCode} · {duty.jobTitle}
                      {duty.shiftLabel ? ` · ${duty.shiftLabel}` : ""}
                    </div>
                  </div>
                  <Badge tone="info">{duty.stationName}</Badge>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={`${panelClass} p-4`}>
          <div className="flex items-center justify-between">
            <h2 className={panelTitleClass}>Today&apos;s attendance</h2>
            <Link
              to="/pops/hr/attendance"
              className="text-xs font-medium text-[color:var(--brand-dark)] hover:underline dark:text-indigo-300"
            >
              Manage →
            </Link>
          </div>
          <div className="mt-3 overflow-x-auto">
            <SimpleTable
              rowKey={(r) => String(r.id)}
              columns={[
                { key: "employeeCode", header: "ID" },
                { key: "employeeName", header: "Name" },
                { key: "jobTitle", header: "Role" },
                { key: "shiftLabel", header: "Shift", render: (r) => String(r.shiftLabel ?? "—") },
                {
                  key: "status",
                  header: "Status",
                  render: (r) => (
                    <Badge
                      tone={
                        r.status === "present"
                          ? "success"
                          : r.status === "late"
                            ? "warning"
                            : "neutral"
                      }
                    >
                      {String(r.status)}
                    </Badge>
                  ),
                },
              ]}
              rows={d.todaysAttendance as unknown as Record<string, unknown>[]}
            />
          </div>
        </div>
      </div>

      <div className={`${panelClass} p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={panelTitleClass}>
            Pay period {pay ? `${pay.periodStart} — ${pay.periodEnd}` : "—"}
          </h2>
          <Link
            to="/pops/hr/salary-slips"
            className="text-xs font-medium text-[color:var(--brand-dark)] hover:underline dark:text-indigo-300"
          >
            Salary slips →
          </Link>
        </div>
        {pay ? (
          <dl className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            <div className="rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] px-3 py-2 dark:border-slate-800 dark:bg-slate-950/40">
              <dt className={mutedClass}>Gross payroll</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-[color:var(--ink)] dark:text-white">
                {formatPkr(pay.grossPkr)}
              </dd>
            </div>
            <div className="rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] px-3 py-2 dark:border-slate-800 dark:bg-slate-950/40">
              <dt className={mutedClass}>EOBI / tax withholdings</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-[color:var(--ink)] dark:text-white">
                {formatPkr(pay.deductionsPkr)}
              </dd>
            </div>
            <div className="rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] px-3 py-2 dark:border-slate-800 dark:bg-slate-950/40">
              <dt className={mutedClass}>Overtime & commissions</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-[color:var(--ink)] dark:text-white">
                {formatPkr(pay.overtimePkr)}
              </dd>
            </div>
            <div className="rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] px-3 py-2 dark:border-slate-800 dark:bg-slate-950/40">
              <dt className={mutedClass}>Net pay ({pay.staffCount} staff)</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-[color:var(--ink)] dark:text-white">
                {formatPkr(pay.netPkr)}
              </dd>
            </div>
          </dl>
        ) : (
          <p className={`mt-3 text-sm ${mutedClass}`}>No pay-period summary yet.</p>
        )}
        <Link
          to="/pops/hr/payroll"
          className="mt-3 inline-flex rounded-md bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-[color:var(--brand-fg,var(--ink))] dark:bg-indigo-600 dark:text-white"
        >
          Generate salary slips
        </Link>
      </div>
    </div>
  );
}
