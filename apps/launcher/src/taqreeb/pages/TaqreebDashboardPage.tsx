import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { fetchTaqreebDashboard, formatPkr, type TaqreebBooking } from "../api/client";
import { useTaqreebAccess } from "../hooks/useTaqreeb";
import { EmbDataTable, EmbKpiCard, EmbPageShell, EmbStatusBadge } from "../../embroidery/ui/EmbUi";

export function TaqreebDashboardPage(): JSX.Element {
  const { branchId } = useTaqreebAccess();
  const dashQuery = useQuery({
    queryKey: ["taqreeb", "dashboard", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebDashboard(branchId),
  });

  const dash = dashQuery.data;
  const recent = (dash?.recentBookings ?? []).slice(0, 8);

  return (
    <EmbPageShell
      title="Hall dashboard"
      subtitle="Upcoming events, collections, and hall utilisation."
      error={dashQuery.error instanceof Error ? dashQuery.error.message : null}
      actions={
        <Link
          to="/pops/taqreeb/bookings"
          className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300"
        >
          New booking →
        </Link>
      }
    >
      {!branchId ? (
        <p className="text-sm text-slate-500">Select a branch to load hall data.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <EmbKpiCard label="Active halls" value={dash?.activeHalls ?? dash?.hallCount ?? "—"} to="/pops/taqreeb/settings" />
            <EmbKpiCard label="Confirmed bookings" value={dash?.confirmedCount ?? "—"} to="/pops/taqreeb/bookings" />
            <EmbKpiCard label="Upcoming" value={dash?.upcomingCount ?? "—"} to="/pops/taqreeb/calendar" />
            <EmbKpiCard label="Collected PKR" value={dash ? formatPkr(dash.collectedPkr ?? dash.revenuePkr) : "—"} to="/pops/taqreeb/finance" />
            <EmbKpiCard label="Pending PKR" value={dash ? formatPkr(dash.pendingPkr) : "—"} to="/pops/taqreeb/finance" />
            <EmbKpiCard label="Expenses PKR" value={dash ? formatPkr(dash.expensePkr) : "—"} to="/pops/taqreeb/reports" />
          </div>

          <EmbDataTable<TaqreebBooking>
            loading={dashQuery.isLoading}
            empty="No recent bookings"
            rowKey={(r) => r.id}
            rows={recent}
            columns={[
              { key: "title", header: "Event" },
              { key: "customerName", header: "Customer", render: (r) => r.customerName ?? r.customerId.slice(0, 8) },
              {
                key: "status",
                header: "Status",
                render: (r) => <EmbStatusBadge status={r.status} />,
              },
              {
                key: "startsAt",
                header: "Starts",
                render: (r) => r.startsAt?.slice(0, 16).replace("T", " ") ?? "—",
              },
            ]}
          />
        </>
      )}
    </EmbPageShell>
  );
}