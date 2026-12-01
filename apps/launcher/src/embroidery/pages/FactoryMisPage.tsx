import { useQuery } from "@tanstack/react-query";
import { fetchFactoryMis } from "../api/factory";
import { useEmbroideryAccess } from "../hooks/useEmbroidery";
import { EmbKpiCard, EmbPageShell, EmbPanel } from "../ui/EmbUi";

export function FactoryMisPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const misQuery = useQuery({
    queryKey: ["embroidery", "factory", "mis", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryMis(branchId),
  });

  const d = (misQuery.data ?? {}) as {
    parties?: number;
    items?: number;
    openInwardChallans?: number;
    todayStitches?: number;
    openBills?: number;
    partyReceivablePkr?: number;
  };

  return (
    <EmbPageShell
      title="Factory MIS"
      subtitle="Machine, stock, job, dispatch, and wage snapshot for the floor & office."
      error={misQuery.error instanceof Error ? misQuery.error.message : null}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <EmbKpiCard label="Parties" value={d.parties ?? "—"} to="/pops/embroidery/parties" />
        <EmbKpiCard label="Factory items" value={d.items ?? "—"} to="/pops/embroidery/inventory" />
        <EmbKpiCard
          label="Open inward CN"
          value={d.openInwardChallans ?? "—"}
          to="/pops/embroidery/inward-cn"
        />
        <EmbKpiCard
          label="Stitches today"
          value={(d.todayStitches ?? 0).toLocaleString()}
          to="/pops/embroidery/daily-sheet"
        />
        <EmbKpiCard label="Open bills" value={d.openBills ?? "—"} to="/pops/embroidery/job-bills" />
        <EmbKpiCard
          label="Receivables PKR"
          value={(d.partyReceivablePkr ?? 0).toLocaleString()}
          to="/pops/embroidery/accounts"
        />
      </div>

      <EmbPanel title="How to read this">
        <p className="text-sm text-slate-500">
          MIS pulls from factory-native tables only (parties, CN, daily sheets, job bills, stock).
          Restaurant POS / store kitchen metrics never appear here.
        </p>
      </EmbPanel>
    </EmbPageShell>
  );
}
