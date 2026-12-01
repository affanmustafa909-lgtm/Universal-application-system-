import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { CreateEmbroideryQcRecord, EmbroideryQcResult } from "@platform/contracts";
import { createEmbroideryQc, fetchEmbroideryJobs, fetchEmbroideryQc } from "../api/embroidery";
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

const RESULTS: EmbroideryQcResult[] = ["pass", "fail", "rework"];

type ClaimSide = "party" | "operator" | "other";
type Disposition = "rework" | "scrap" | "return" | "pass";

function resultFromDisposition(disposition: Disposition): EmbroideryQcResult {
  if (disposition === "pass") return "pass";
  if (disposition === "rework") return "rework";
  return "fail";
}

export function QcPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [jobId, setJobId] = useState("");
  const [result, setResult] = useState<EmbroideryQcResult>("pass");
  const [claimSide, setClaimSide] = useState<ClaimSide>("operator");
  const [disposition, setDisposition] = useState<Disposition>("rework");
  const [quantity, setQuantity] = useState("1");
  const [defectCode, setDefectCode] = useState("");
  const [notes, setNotes] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState("");
  const [listStatus, setListStatus] = useState("");

  const jobsQuery = useQuery({
    queryKey: ["embroidery", "jobs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryJobs(branchId),
  });
  const listQuery = useQuery({
    queryKey: ["embroidery", "qc", jobId || "all"],
    queryFn: () => fetchEmbroideryQc(jobId || undefined),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const body = {
        branchId: branchId!,
        jobId,
        result: disposition === "pass" ? result : resultFromDisposition(disposition),
        quantity: Math.max(1, Number(quantity) || 1),
        defectCode: defectCode.trim() || null,
        notes: notes.trim() || null,
        claimSide,
        disposition,
      } as CreateEmbroideryQcRecord;
      return createEmbroideryQc(body);
    },
    onSuccess: () => {
      invalidate(["qc", "jobs"]);
      setDefectCode("");
      setNotes("");
      setNotice("QC record saved");
    },
  });

  const rows = (listQuery.data ?? []) as Array<{
    id: string;
    result: string;
    quantity: number;
    defectCode?: string | null;
    jobId: string;
    claimSide?: string;
    disposition?: string;
    createdAt: string;
  }>;

  const statusOptions = RESULTS.map((r) => ({ value: r, label: r }));
  const filteredRows = filterByStatus(
    filterBySearch(rows as Array<Record<string, unknown>>, listSearch, ["defectCode", "jobId", "disposition"]),
    listStatus,
    "result",
  ) as typeof rows;

  return (
    <EmbPageShell
      title="Quality control"
      subtitle="Pass / fail / rework with claim side and disposition (rework, scrap, return, pass)."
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

      <EmbPanel title="Record QC">
        <EmbFormSections
          defaultOpenId="qc"
          sections={[
            {
              id: "qc",
              title: "Inspection",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <EmbField label="Job *">
                    <EmbSelect value={jobId} onChange={(e) => setJobId(e.target.value)}>
                      <option value="">Select job</option>
                      {(jobsQuery.data ?? []).map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.jobNumber}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Result (system)">
                    <EmbSelect value={result} onChange={(e) => setResult(e.target.value as EmbroideryQcResult)}>
                      {RESULTS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Claim side">
                    <EmbSelect value={claimSide} onChange={(e) => setClaimSide(e.target.value as ClaimSide)}>
                      <option value="party">Party</option>
                      <option value="operator">Operator</option>
                      <option value="other">Other</option>
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Disposition">
                    <EmbSelect value={disposition} onChange={(e) => setDisposition(e.target.value as Disposition)}>
                      <option value="pass">Pass</option>
                      <option value="rework">Rework</option>
                      <option value="scrap">Scrap</option>
                      <option value="return">Return</option>
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Quantity">
                    <EmbInput type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                  </EmbField>
                  <EmbField label="Defect code">
                    <EmbInput value={defectCode} onChange={(e) => setDefectCode(e.target.value)} placeholder="optional" />
                  </EmbField>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <EmbField label="Notes">
                      <EmbTextArea value={notes} onChange={(e) => setNotes(e.target.value)} />
                    </EmbField>
                  </div>
                </div>
              ),
            },
          ]}
        />
        <div className="mt-3">
          <EmbButton
            disabled={!branchId || !jobId || createMutation.isPending}
            onClick={() => {
              setNotice(null);
              createMutation.mutate();
            }}
          >
            Save QC
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="QC register">
        <EmbListFilters
          search={listSearch}
          onSearchChange={setListSearch}
          searchPlaceholder="Defect, job…"
          status={listStatus}
          onStatusChange={setListStatus}
          statusOptions={statusOptions}
        />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No QC records yet"
          rowKey={(r) => r.id}
          rows={filteredRows}
        columns={[
          {
            key: "result",
            header: "Result",
            render: (r) => <EmbStatusBadge status={r.result} />,
          },
          { key: "disposition", header: "Disposition", render: (r) => String(r.disposition ?? "—") },
          { key: "claimSide", header: "Claim", render: (r) => String(r.claimSide ?? "—") },
          { key: "quantity", header: "Qty" },
          { key: "defectCode", header: "Defect", render: (r) => r.defectCode ?? "—" },
          { key: "jobId", header: "Job", render: (r) => r.jobId.slice(0, 8) },
          { key: "createdAt", header: "When", render: (r) => r.createdAt.slice(0, 16).replace("T", " ") },
        ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}