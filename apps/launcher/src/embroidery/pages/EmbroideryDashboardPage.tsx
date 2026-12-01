import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  fetchEmbroideryJobs,
  fetchEmbroideryMachines,
  fetchEmbroideryReportsSummary,
} from "../api/embroidery";
import { fetchFactoryMis } from "../api/factory";
import { useEmbroideryAccess } from "../hooks/useEmbroidery";
import { EmbDataTable, EmbKpiCard, EmbPageShell, EmbStatusBadge } from "../ui/EmbUi";

export function EmbroideryDashboardPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const summaryQuery = useQuery({
    queryKey: ["embroidery", "reports", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryReportsSummary(branchId),
  });
  const misQuery = useQuery({
    queryKey: ["embroidery", "factory", "mis", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryMis(branchId),
  });
  const jobsQuery = useQuery({
    queryKey: ["embroidery", "jobs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryJobs(branchId),
  });
  const machinesQuery = useQuery({
    queryKey: ["embroidery", "machines", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryMachines(branchId),
  });

  const summary = summaryQuery.data;
  const mis = (misQuery.data ?? {}) as {
    openInwardChallans?: number;
    todayStitches?: number;
    partyReceivablePkr?: number;
  };
  const recentJobs = (jobsQuery.data ?? []).slice(0, 8);

  return (
    <EmbPageShell
      title="Factory dashboard"
      subtitle="Open jobs, machine util, today’s stitches, pending CN, receivables."
      error={
        summaryQuery.error instanceof Error
          ? summaryQuery.error.message
          : misQuery.error instanceof Error
            ? misQuery.error.message
            : null
      }
      actions={
        <Link
          to="/pops/embroidery/jobs"
          className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300"
        >
          Open jobs →
        </Link>
      }
    >
      {!branchId ? (
        <p className="text-sm text-slate-500">Select a branch to load factory data.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <EmbKpiCard label="Open jobs" value={summary?.openJobCount ?? "—"} to="/pops/embroidery/jobs" />
            <EmbKpiCard
              label="Machines running"
              value={
                summary
                  ? `${summary.runningMachines}/${summary.machineCount}`
                  : "—"
              }
              to="/pops/embroidery/machines"
            />
            <EmbKpiCard
              label="Pending inward CN"
              value={mis.openInwardChallans ?? "—"}
              to="/pops/embroidery/inward-cn"
            />
            <EmbKpiCard
              label="Stitches today"
              value={(mis.todayStitches ?? 0).toLocaleString()}
              to="/pops/embroidery/daily-sheet"
            />
            <EmbKpiCard
              label="Receivables PKR"
              value={(mis.partyReceivablePkr ?? 0).toLocaleString()}
              to="/pops/embroidery/accounts"
            />
            <EmbKpiCard
              label="Piece-rate PKR"
              value={summary ? `Rs ${summary.pieceRateTotalPkr.toLocaleString()}` : "—"}
              to="/pops/embroidery/payroll"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <EmbDataTable
              loading={jobsQuery.isLoading}
              empty="No recent jobs"
              rowKey={(r) => r.id}
              rows={recentJobs}
              columns={[
                { key: "jobNumber", header: "Job" },
                {
                  key: "stage",
                  header: "Stage",
                  render: (r) => <EmbStatusBadge status={r.stage} />,
                },
                { key: "dueDate", header: "Due", render: (r) => r.dueDate?.slice(0, 10) ?? "—" },
              ]}
            />
            <EmbDataTable
              loading={machinesQuery.isLoading}
              empty="No machines"
              rowKey={(r) => r.id}
              rows={machinesQuery.data ?? []}
              columns={[
                { key: "code", header: "Code" },
                { key: "name", header: "Name" },
                {
                  key: "status",
                  header: "Status",
                  render: (r) => <EmbStatusBadge status={r.status} />,
                },
                { key: "heads", header: "Heads" },
              ]}
            />
          </div>
        </>
      )}
    </EmbPageShell>
  );
}
