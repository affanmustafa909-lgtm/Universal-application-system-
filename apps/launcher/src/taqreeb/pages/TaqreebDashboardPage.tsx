import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  fetchTaqreebDashboard,
  fetchTaqreebExpenses,
  fetchTaqreebPayments,
  formatPkr,
  type TaqreebBooking,
  type TaqreebHall,
} from "../api/client";
import { useTaqreebAccess } from "../hooks/useTaqreeb";
import { TaqBadge, TaqKpi, TaqPageShell, TaqPanel, TaqTable } from "../ui/TaqUi";

function hallUtilisation(halls: TaqreebHall[] | undefined, bookings: TaqreebBooking[]): { hall: TaqreebHall; pct: number; count: number }[] {
  const list = halls ?? [];
  const totalDays = 7;
  return list.map((hall) => {
    const hallBookings = bookings.filter((b) => b.hallId === hall.id && /confirm/i.test(b.status));
    const count = hallBookings.length;
    const pct = Math.min(100, Math.round((count / Math.max(1, totalDays)) * 100));
    return { hall, pct, count };
  });
}

export function TaqreebDashboardPage(): JSX.Element {
  const { branchId } = useTaqreebAccess();
  const dashQuery = useQuery({
    queryKey: ["taqreeb", "dashboard", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebDashboard(branchId),
  });
  const paymentsQuery = useQuery({
    queryKey: ["taqreeb", "payments", "dash"],
    queryFn: () => fetchTaqreebPayments(),
  });
  const expensesQuery = useQuery({
    queryKey: ["taqreeb", "expenses", branchId, "dash"],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebExpenses({ branchId }),
  });

  const dash = dashQuery.data;
  const recent = (dash?.recentBookings ?? []).slice(0, 8);
  const upcoming = [...(dash?.recentBookings ?? [])]
    .filter((b) => b.startsAt && new Date(b.startsAt) >= new Date())
    .sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)))
    .slice(0, 6);
  const hallsForUtil: TaqreebHall[] = Array.isArray(dash?.hallsList)
    ? dash.hallsList
    : Array.isArray(dash?.halls)
      ? (dash.halls as TaqreebHall[])
      : [];
  const util = hallUtilisation(hallsForUtil, dash?.recentBookings ?? []);
  const recentPayments = (paymentsQuery.data ?? []).slice(0, 4);
  const recentExpenses = (expensesQuery.data ?? []).slice(0, 4);
  const activeHalls = dash?.activeHalls ?? dash?.hallCount ?? (typeof dash?.halls === "number" ? dash.halls : hallsForUtil.length) ?? "—";
  const confirmed = dash?.confirmedCount ?? dash?.bookingsConfirmed ?? "—";
  const upcomingCount = dash?.upcomingCount ?? upcoming.length ?? "—";
  const collected = dash ? formatPkr(dash.collectedPkr ?? dash.paymentsPkr ?? dash.revenuePkr) : "—";
  const pending = dash ? formatPkr(dash.pendingPkr) : "—";
  const expenses = dash ? formatPkr(dash.expensePkr ?? dash.expensesPkr) : "—";

  return (
    <TaqPageShell
      eyebrow="Taqreeb Hall"
      title="Hall operations"
      subtitle="Live overview for your banquet spaces — collections, schedule, and utilisation."
      error={dashQuery.error instanceof Error ? dashQuery.error.message : null}
    >
      {!branchId ? (
        <p style={{ color: "var(--taq-muted)", fontSize: "0.875rem" }}>Select a branch to load hall data.</p>
      ) : (
        <>
          <div className="taq-dashboard-hero taq-animate-slide">
            <div>
              <strong>Today at the hall</strong>
              <p>
                Track confirmed events, collections, and per-hall load in one banquet-grade workspace — emerald, gold,
                and ivory throughout.
              </p>
            </div>
            <div className="taq-dashboard-hero-meta" aria-hidden>
              <span>{activeHalls} halls live</span>
              <span>{upcomingCount} upcoming</span>
              <span>7-day utilisation</span>
            </div>
          </div>

          <div className="taq-grid-kpi taq-grid-2" style={{ display: "grid", gap: "0.85rem" }}>
            <TaqKpi ordinal={1} tone="emerald" label="Active halls" value={activeHalls} to="/pops/taqreeb/settings" hint="Capacity & rates →" />
            <TaqKpi ordinal={2} label="Confirmed" value={confirmed} to="/pops/taqreeb/bookings" hint="Open bookings →" />
            <TaqKpi ordinal={3} label="Upcoming" value={upcomingCount} to="/pops/taqreeb/calendar" hint="Next events →" />
            <TaqKpi ordinal={4} tone="gold" label="Collected" value={collected} to="/pops/taqreeb/finance" hint="Finance desk →" />
            <TaqKpi ordinal={5} label="Pending" value={pending} to="/pops/taqreeb/finance" hint="Receivables →" />
            <TaqKpi ordinal={6} label="Expenses" value={expenses} to="/pops/taqreeb/reports" hint="Reports →" />
          </div>

          <TaqPanel label="Concierge" title="Quick actions">
            <div className="taq-quick-actions">
              <Link className="taq-quick-action" to="/pops/taqreeb/bookings">
                <span className="taq-quick-action__icon" aria-hidden>
                  B
                </span>
                <span className="taq-quick-action__title">New booking</span>
                <small>Create reservation with hall & package</small>
              </Link>
              <Link className="taq-quick-action" to="/pops/taqreeb/customers">
                <span className="taq-quick-action__icon" aria-hidden>
                  C
                </span>
                <span className="taq-quick-action__title">Add customer</span>
                <small>Family, planner, or corporate contact</small>
              </Link>
              <Link className="taq-quick-action" to="/pops/taqreeb/finance">
                <span className="taq-quick-action__icon" aria-hidden>
                  ₨
                </span>
                <span className="taq-quick-action__title">Record payment</span>
                <small>Cash, bank, and advance receipts</small>
              </Link>
              <Link className="taq-quick-action" to="/pops/taqreeb/calendar">
                <span className="taq-quick-action__icon" aria-hidden>
                  ◷
                </span>
                <span className="taq-quick-action__title">Open calendar</span>
                <small>Month grid & weekly hall view</small>
              </Link>
              <Link className="taq-quick-action" to="/pops/taqreeb/pos">
                <span className="taq-quick-action__icon" aria-hidden>
                  ₨
                </span>
                <span className="taq-quick-action__title">Hall POS</span>
                <small>Extras by hall · charge & kitchen</small>
              </Link>
              <Link className="taq-quick-action" to="/pops/taqreeb/kitchen">
                <span className="taq-quick-action__icon" aria-hidden>
                  K
                </span>
                <span className="taq-quick-action__title">Kitchen board</span>
                <small>Per-hall catering tickets</small>
              </Link>
            </div>
          </TaqPanel>

          <div className="taq-grid-2">
            <TaqPanel label="Schedule" title="Upcoming events">
              {upcoming.length === 0 ? (
                <p style={{ fontSize: "0.85rem", color: "var(--taq-muted)" }}>No upcoming events in feed.</p>
              ) : (
                <div className="taq-timeline">
                  {upcoming.map((b) => (
                    <div key={b.id} className="taq-timeline-item">
                      <strong className="taq-timeline-title">{b.title}</strong>
                      <div className="taq-timeline-meta">
                        {b.startsAt?.slice(0, 16).replace("T", " ")} · {b.hallName ?? "Hall"}
                      </div>
                      <TaqBadge status={b.status} />
                    </div>
                  ))}
                </div>
              )}
            </TaqPanel>

            <TaqPanel label="Capacity" title="Hall utilisation">
              {util.length === 0 ? (
                <p style={{ fontSize: "0.85rem", color: "var(--taq-muted)" }}>Configure halls in settings.</p>
              ) : (
                <ul className="taq-util-list">
                  {util.map(({ hall, pct, count }) => (
                    <li key={hall.id} className="taq-bar-row">
                      <div className="taq-bar-header">
                        <div>
                          <span className="taq-bar-name">{hall.name}</span>
                          <span className="taq-bar-caption">
                            Capacity {hall.capacity} guests · {count} confirmed this week
                          </span>
                        </div>
                        <span className="taq-bar-value">{pct}%</span>
                      </div>
                      <div className="taq-bar-track">
                        <div className="taq-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </TaqPanel>
          </div>

          <div className="taq-grid-2">
            <TaqPanel label="Ledger" title="Recent payments">
              <TaqTable
                loading={paymentsQuery.isLoading}
                empty="No payments yet"
                rowKey={(r) => r.id}
                rows={recentPayments}
                columns={[
                  { key: "amountPkr", header: "Amount", render: (r) => formatPkr(r.amountPkr) },
                  { key: "method", header: "Method" },
                  { key: "status", header: "Status", render: (r) => <TaqBadge status={r.status} /> },
                ]}
              />
            </TaqPanel>
            <TaqPanel label="Spend" title="Recent expenses">
              <TaqTable
                loading={expensesQuery.isLoading}
                empty="No expenses"
                rowKey={(r) => r.id}
                rows={recentExpenses}
                columns={[
                  { key: "category", header: "Category" },
                  { key: "amountPkr", header: "Amount", render: (r) => formatPkr(r.amountPkr) },
                ]}
              />
            </TaqPanel>
          </div>

          <TaqPanel label="Register" title="Recent bookings">
            <TaqTable<TaqreebBooking>
              loading={dashQuery.isLoading}
              empty="No recent bookings"
              rowKey={(r) => r.id}
              rows={recent}
              columns={[
                { key: "title", header: "Event" },
                { key: "customerName", header: "Customer", render: (r) => r.customerName ?? r.customerId.slice(0, 8) },
                { key: "status", header: "Status", render: (r) => <TaqBadge status={r.status} /> },
                {
                  key: "startsAt",
                  header: "Starts",
                  render: (r) => r.startsAt?.slice(0, 16).replace("T", " ") ?? "—",
                },
              ]}
            />
          </TaqPanel>
        </>
      )}
    </TaqPageShell>
  );
}