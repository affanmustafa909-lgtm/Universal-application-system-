import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import type { EmbroideryJob, EmbroideryJobStage } from "@platform/contracts";
import { createFactoryPacking, fetchFactoryPacking } from "../api/factory";
import { fetchEmbroideryJobs, updateEmbroideryJob } from "../api/embroidery";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbListFilters, filterBySearch, filterByStatus } from "../ui/EmbListFilters";
import {
  EmbButton,
  EmbDataTable,
  EmbField,
  EmbInput,
  EmbPageShell,
  EmbPanel,
  EmbSelect,
  EmbStatusBadge,
} from "../ui/EmbUi";
import { EmbFormSections, EmbTextArea } from "../ui/EmbFormSections";

const PACKING_STAGES: EmbroideryJobStage[] = ["finishing", "packing", "ready"];

export function PackingPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [packJobId, setPackJobId] = useState("");
  const [cartonNumber, setCartonNumber] = useState("");
  const [pieces, setPieces] = useState("0");
  const [weightKg, setWeightKg] = useState("0");
  const [labels, setLabels] = useState("");
  const [sealNumber, setSealNumber] = useState("");
  const [packNotes, setPackNotes] = useState("");
  const [pipelineSearch, setPipelineSearch] = useState("");
  const [pipelineStage, setPipelineStage] = useState("");
  const [packSearch, setPackSearch] = useState("");

  const finishingQuery = useQuery({
    queryKey: ["embroidery", "jobs", branchId, "finishing"],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryJobs(branchId, "finishing"),
  });
  const packingQuery = useQuery({
    queryKey: ["embroidery", "jobs", branchId, "packing"],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryJobs(branchId, "packing"),
  });
  const readyQuery = useQuery({
    queryKey: ["embroidery", "jobs", branchId, "ready"],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryJobs(branchId, "ready"),
  });
  const packingListQuery = useQuery({
    queryKey: ["embroidery", "factory", "packing", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryPacking(branchId),
  });

  const rows = useMemo(() => {
    const map = new Map<string, EmbroideryJob>();
    for (const list of [finishingQuery.data, packingQuery.data, readyQuery.data]) {
      for (const job of list ?? []) map.set(job.id, job);
    }
    return [...map.values()].sort((a, b) => a.jobNumber.localeCompare(b.jobNumber));
  }, [finishingQuery.data, packingQuery.data, readyQuery.data]);

  const advanceMutation = useMutation({
    mutationFn: async ({ id, stage }: { id: string; stage: EmbroideryJobStage }) => {
      setBusyId(id);
      return updateEmbroideryJob(id, { stage });
    },
    onSuccess: (_data, vars) => {
      invalidate(["jobs", "production", "reports"]);
      setNotice(`Job moved to ${vars.stage}`);
    },
    onSettled: () => setBusyId(null),
  });

  const packMutation = useMutation({
    mutationFn: () =>
      createFactoryPacking({
        branchId: branchId!,
        jobId: packJobId,
        cartonNumber: cartonNumber.trim(),
        pieces: Math.max(0, Number(pieces) || 0),
        weightKg: Math.max(0, Number(weightKg) || 0),
        labels: labels.trim() || null,
        sealNumber: sealNumber.trim() || null,
        notes: packNotes.trim() || null,
      }),
    onSuccess: () => {
      setCartonNumber("");
      setPieces("0");
      setWeightKg("0");
      setLabels("");
      setSealNumber("");
      setPackNotes("");
      invalidate(["factory", "jobs"]);
      void packingListQuery.refetch();
      setNotice("Packing record saved");
    },
  });

  const nextStage = (stage: EmbroideryJobStage): EmbroideryJobStage | null => {
    if (stage === "finishing") return "packing";
    if (stage === "packing") return "ready";
    return null;
  };

  const packingRows = (packingListQuery.data ?? []) as Array<{
    id: string;
    jobId: string;
    cartonNumber: string;
    pieces: number;
    weightKg: number;
    sealNumber?: string | null;
    labels?: string | null;
  }>;

  const pipelineStageOptions = PACKING_STAGES.map((s) => ({ value: s, label: s }));
  const filteredPipelineRows = filterByStatus(
    filterBySearch(rows as unknown as Array<Record<string, unknown>>, pipelineSearch, ["jobNumber"]),
    pipelineStage,
    "stage",
  ) as typeof rows;
  const filteredPackingRows = filterBySearch(
    packingRows as Array<Record<string, unknown>>,
    packSearch,
    ["cartonNumber", "jobId", "sealNumber"],
  ) as typeof packingRows;

  const loading = finishingQuery.isLoading || packingQuery.isLoading || readyQuery.isLoading;
  const error =
    (finishingQuery.error instanceof Error ? finishingQuery.error.message : null) ??
    (packingQuery.error instanceof Error ? packingQuery.error.message : null) ??
    (readyQuery.error instanceof Error ? readyQuery.error.message : null) ??
    (packMutation.error instanceof Error ? packMutation.error.message : null) ??
    (advanceMutation.error instanceof Error ? advanceMutation.error.message : null);

  return (
    <EmbPageShell
      title="Packing"
      subtitle="Carton records and advance jobs through finishing → packing → ready."
      error={error}
    >
      {notice ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      <EmbPanel title="Create packing record">
        <EmbFormSections
          defaultOpenId="carton"
          sections={[
            {
              id: "carton",
              title: "Carton",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <EmbField label="Job *">
                    <EmbSelect value={packJobId} onChange={(e) => setPackJobId(e.target.value)}>
                      <option value="">Select job</option>
                      {rows.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.jobNumber} ({j.stage})
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Carton # *">
                    <EmbInput value={cartonNumber} onChange={(e) => setCartonNumber(e.target.value)} placeholder="CTN-001" />
                  </EmbField>
                  <EmbField label="Pieces">
                    <EmbInput type="number" min={0} value={pieces} onChange={(e) => setPieces(e.target.value)} />
                  </EmbField>
                  <EmbField label="Weight (kg)">
                    <EmbInput type="number" min={0} step="0.01" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
                  </EmbField>
                  <EmbField label="Labels">
                    <EmbInput value={labels} onChange={(e) => setLabels(e.target.value)} placeholder="Shipping / party labels" />
                  </EmbField>
                  <EmbField label="Seal #">
                    <EmbInput value={sealNumber} onChange={(e) => setSealNumber(e.target.value)} />
                  </EmbField>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <EmbField label="Notes">
                      <EmbTextArea value={packNotes} onChange={(e) => setPackNotes(e.target.value)} />
                    </EmbField>
                  </div>
                </div>
              ),
            },
          ]}
        />
        <div className="mt-3">
          <EmbButton
            disabled={!branchId || !packJobId || !cartonNumber.trim() || packMutation.isPending}
            onClick={() => {
              setNotice(null);
              packMutation.mutate();
            }}
          >
            Save packing
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Pipeline — advance stage">
        <EmbListFilters
          search={pipelineSearch}
          onSearchChange={setPipelineSearch}
          searchPlaceholder="Job number…"
          status={pipelineStage}
          onStatusChange={setPipelineStage}
          statusOptions={pipelineStageOptions}
        />
        <EmbDataTable
          loading={loading}
          empty="No jobs in packing pipeline"
          rowKey={(r) => r.id}
          rows={filteredPipelineRows}
          columns={[
            { key: "jobNumber", header: "Job #" },
            {
              key: "stage",
              header: "Stage",
              render: (r) => <EmbStatusBadge status={r.stage} />,
            },
            {
              key: "qty",
              header: "Qty",
              render: (r) => r.lines.reduce((s, l) => s + l.quantity, 0),
            },
            {
              key: "actions",
              header: "Advance",
              render: (r) => {
                const next = nextStage(r.stage);
                if (!next || !PACKING_STAGES.includes(r.stage)) return "—";
                return (
                  <EmbButton
                    variant="secondary"
                    disabled={busyId === r.id || advanceMutation.isPending}
                    onClick={() => {
                      setNotice(null);
                      advanceMutation.mutate({ id: r.id, stage: next });
                    }}
                  >
                    Mark {next}
                  </EmbButton>
                );
              },
            },
          ]}
        />
      </EmbPanel>

      <EmbPanel title="Packing register">
        <EmbListFilters
          search={packSearch}
          onSearchChange={setPackSearch}
          searchPlaceholder="Carton / seal…"
        />
        <EmbDataTable
          loading={packingListQuery.isLoading}
          empty="No packing records"
          rowKey={(r) => r.id}
          rows={filteredPackingRows}
          columns={[
            { key: "cartonNumber", header: "Carton" },
            { key: "jobId", header: "Job", render: (r) => r.jobId.slice(0, 8) },
            { key: "pieces", header: "Pieces" },
            { key: "weightKg", header: "Kg" },
            { key: "sealNumber", header: "Seal", render: (r) => String(r.sealNumber ?? "—") },
            { key: "labels", header: "Labels", render: (r) => String(r.labels ?? "—") },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}