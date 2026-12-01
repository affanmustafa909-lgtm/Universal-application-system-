import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import type { EmbroideryPieceRateEntry } from "@platform/contracts";
import {
  createEmbroideryPieceRate,
  fetchEmbroideryJobs,
  fetchEmbroideryPieceRates,
} from "../api/embroidery";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbListFilters } from "../ui/EmbListFilters";
import {
  EmbButton,
  EmbDataTable,
  EmbField,
  EmbInput,
  EmbPageShell,
  EmbPanel,
  EmbSelect,
} from "../ui/EmbUi";

function todayIsoDate(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function filterPieceRateRows(
  rows: EmbroideryPieceRateEntry[],
  search: string,
  jobNumberById: Map<string, string>,
): EmbroideryPieceRateEntry[] {
  const q = search.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) => {
    const jobLabel = jobNumberById.get(r.jobId) ?? r.jobId;
    const operatorLabel = r.operatorUserId ?? "";
    return (
      jobLabel.toLowerCase().includes(q) ||
      operatorLabel.toLowerCase().includes(q) ||
      (r.notes ?? "").toLowerCase().includes(q)
    );
  });
}

export function PieceRatePage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [jobId, setJobId] = useState("");
  const [pieces, setPieces] = useState("1");
  const [ratePkr, setRatePkr] = useState("0");
  const [workDate, setWorkDate] = useState(todayIsoDate());
  const [notes, setNotes] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState("");

  const jobsQuery = useQuery({
    queryKey: ["embroidery", "jobs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryJobs(branchId),
  });
  const listQuery = useQuery({
    queryKey: ["embroidery", "piece-rates", jobId || "all"],
    queryFn: () => fetchEmbroideryPieceRates(jobId || undefined),
  });

  const jobNumberById = useMemo(() => {
    const map = new Map<string, string>();
    for (const j of jobsQuery.data ?? []) {
      map.set(j.id, j.jobNumber);
    }
    return map;
  }, [jobsQuery.data]);

  const filteredRows = useMemo(
    () => filterPieceRateRows(listQuery.data ?? [], listSearch, jobNumberById),
    [listQuery.data, listSearch, jobNumberById],
  );

  const createMutation = useMutation({
    mutationFn: () =>
      createEmbroideryPieceRate({
        branchId: branchId!,
        jobId,
        pieces: Math.max(1, Number(pieces) || 1),
        ratePkr: Math.max(0, Number(ratePkr) || 0),
        workDate: workDate || undefined,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      invalidate(["piece-rates", "reports"]);
      setPieces("1");
      setNotes("");
      setNotice("Piece-rate entry saved");
    },
  });

  return (
    <EmbPageShell
      title="Piece rate"
      subtitle="Operator piece-rate payroll entries linked to jobs."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
    >
      {notice ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      <EmbPanel title="Add piece-rate entry">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <EmbField label="Job">
            <EmbSelect
              value={jobId}
              onChange={(e) => {
                const id = e.target.value;
                setJobId(id);
                const job = (jobsQuery.data ?? []).find((j) => j.id === id);
                if (job) setRatePkr(String(job.pieceRatePkr ?? 0));
              }}
            >
              <option value="">Select job</option>
              {(jobsQuery.data ?? []).map((j) => (
                <option key={j.id} value={j.id}>
                  {j.jobNumber}
                </option>
              ))}
            </EmbSelect>
          </EmbField>
          <EmbField label="Pieces">
            <EmbInput type="number" min={1} value={pieces} onChange={(e) => setPieces(e.target.value)} />
          </EmbField>
          <EmbField label="Rate PKR">
            <EmbInput type="number" min={0} value={ratePkr} onChange={(e) => setRatePkr(e.target.value)} />
          </EmbField>
          <EmbField label="Work date">
            <EmbInput type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} />
          </EmbField>
          <EmbField label="Notes">
            <EmbInput value={notes} onChange={(e) => setNotes(e.target.value)} />
          </EmbField>
        </div>
        <div className="mt-3">
          <EmbButton
            disabled={!branchId || !jobId || createMutation.isPending}
            onClick={() => {
              setNotice(null);
              createMutation.mutate();
            }}
          >
            Save entry
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Piece-rate entries">
        <EmbListFilters
          search={listSearch}
          onSearchChange={setListSearch}
          searchPlaceholder="Job number, operator id, notes…"
        />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No piece-rate entries yet"
          rowKey={(r) => r.id}
          rows={filteredRows}
          columns={[
            { key: "workDate", header: "Date", render: (r) => r.workDate.slice(0, 10) },
            {
              key: "jobId",
              header: "Job",
              render: (r) => jobNumberById.get(r.jobId) ?? r.jobId.slice(0, 8) + "…",
            },
            {
              key: "operatorUserId",
              header: "Operator",
              render: (r) =>
                r.operatorUserId ? `${r.operatorUserId.slice(0, 8)}…` : "—",
            },
            { key: "pieces", header: "Pieces" },
            { key: "ratePkr", header: "Rate" },
            { key: "amountPkr", header: "Amount" },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}