import { useQuery } from "@tanstack/react-query";
import { fetchEmbroideryProductionBoard } from "../api/embroidery";
import { useEmbroideryAccess } from "../hooks/useEmbroidery";
import { EmbPageShell, EmbStatusBadge } from "../ui/EmbUi";

export function ProductionBoardPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const boardQuery = useQuery({
    queryKey: ["embroidery", "production", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryProductionBoard(branchId),
  });

  const stages = boardQuery.data?.stages ?? [];
  const machines = boardQuery.data?.machines ?? [];

  return (
    <EmbPageShell
      title="Production board"
      subtitle="Live stage columns and machine status for the factory floor."
      error={boardQuery.error instanceof Error ? boardQuery.error.message : null}
    >
      {!branchId ? (
        <p className="text-sm text-slate-500">Select a branch to view the board.</p>
      ) : boardQuery.isLoading ? (
        <p className="text-sm text-slate-500">Loading board…</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {machines.map((m) => (
              <div
                key={m.id}
                className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-950"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-100">{m.code}</span>
                <EmbStatusBadge status={m.status} />
              </div>
            ))}
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2">
            {stages.map((col) => (
              <div
                key={col.stage}
                className="w-56 shrink-0 rounded-lg border border-slate-200 bg-slate-50/80 p-2 dark:border-slate-800 dark:bg-slate-900/40"
              >
                <div className="mb-2 flex items-center justify-between gap-2 px-1">
                  <EmbStatusBadge status={col.stage} />
                  <span className="text-xs font-semibold text-slate-500">{col.count}</span>
                </div>
                <div className="space-y-2">
                  {col.jobs.length === 0 ? (
                    <p className="px-1 text-[11px] text-slate-400">Empty</p>
                  ) : (
                    col.jobs.map((job) => (
                      <div
                        key={job.id}
                        className="rounded-md border border-slate-200 bg-white p-2 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-950"
                      >
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {job.jobNumber}
                        </div>
                        <div className="mt-0.5 text-slate-500">
                          Qty {job.lines.reduce((s, l) => s + l.quantity, 0)}
                          {job.dueDate ? ` · due ${job.dueDate.slice(0, 10)}` : ""}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </EmbPageShell>
  );
}
