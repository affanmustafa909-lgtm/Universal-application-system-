import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { fetchEmbroideryReportsSummary } from "../api/embroidery";
import { fetchFactoryMis } from "../api/factory";
import { useEmbroideryAccess } from "../hooks/useEmbroidery";
import { EmbDataTable, EmbKpiCard, EmbPageShell, EmbStatusBadge } from "../ui/EmbUi";

export function ReportsPage(): JSX.Element {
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

  const summary = summaryQuery.data;
  const mis = (misQuery.data ?? {}) as {
    parties?: number;
    items?: number;
    openInwardChallans?: number;
    todayStitches?: number;
    openBills?: number;
    partyReceivablePkr?: number;
  };

  return (
    <EmbPageShell
      title="Factory reports"
      subtitle="Job tracker, machine, stock, dispatch, and wage MIS — factory-native only."
      error={
        summaryQuery.error instanceof Error
          ? summaryQuery.error.message
          : misQuery.error instanceof Error
            ? misQuery.error.message
            : null
      }
      actions={
        <Link
          to="/pops/embroidery/mis"
          className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300"
        >
          Full MIS →
        </Link>
      }
    >
      {!branchId ? (
        <p className="text-sm text-slate-500">Select a branch to load reports.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <EmbKpiCard label="Total jobs" value={summary?.jobCount ?? "—"} />
            <EmbKpiCard label="Open jobs" value={summary?.openJobCount ?? "—"} />
            <EmbKpiCard
              label="Machines"
              value={
                summary ? `${summary.runningMachines} running / ${summary.machineCount}` : "—"
              }
            />
            <EmbKpiCard
              label="Piece-rate total"
              value={summary ? `Rs ${summary.pieceRateTotalPkr.toLocaleString()}` : "—"}
              to="/pops/embroidery/payroll"
            />
            <EmbKpiCard label="Parties" value={mis.parties ?? "—"} to="/pops/embroidery/parties" />
            <EmbKpiCard
              label="Open inward CN"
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
          </div>

          <EmbDataTable
            loading={summaryQuery.isLoading}
            empty="No stage data"
            rowKey={(r) => r.stage}
            rows={summary?.byStage ?? []}
            columns={[
              {
                key: "stage",
                header: "Stage",
                render: (r) => <EmbStatusBadge status={r.stage} />,
              },
              { key: "count", header: "Jobs" },
            ]}
          />
        </>
      )}
    </EmbPageShell>
  );
}
