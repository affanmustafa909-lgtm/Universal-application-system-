import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { EMBROIDERY_JOB_STAGES } from "@platform/contracts";
import { fetchEmbroideryJobCosting, fetchEmbroideryJobs } from "../api/embroidery";
import { useEmbroideryAccess } from "../hooks/useEmbroidery";
import { EmbListFilters, filterByDateRange, filterBySearch, filterByStatus } from "../ui/EmbListFilters";
import {
  EmbDataTable,
  EmbField,
  EmbPageShell,
  EmbPanel,
  EmbSelect,
} from "../ui/EmbUi";

export function JobCostingPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const [jobId, setJobId] = useState("");
  const [listSearch, setListSearch] = useState("");
  const [listStage, setListStage] = useState("");
  const [listDateFrom, setListDateFrom] = useState("");
  const [listDateTo, setListDateTo] = useState("");

  const jobsQuery = useQuery({
    queryKey: ["embroidery", "jobs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryJobs(branchId),
  });

  const costingQuery = useQuery({
    queryKey: ["embroidery", "job-costing", jobId],
    enabled: Boolean(jobId),
    queryFn: () => fetchEmbroideryJobCosting(jobId),
  });

  const selected = (jobsQuery.data ?? []).find((j) => j.id === jobId);

  const stageOptions = EMBROIDERY_JOB_STAGES.map((s) => ({ value: s, label: s }));
  const jobRows = jobsQuery.data ?? [];
  const filteredJobs = useMemo(
    () =>
      filterByDateRange(
        filterByStatus(
          filterBySearch(jobRows as Array<Record<string, unknown>>, listSearch, ["jobNumber"]),
          listStage,
          "stage",
        ),
        "dueDate",
        listDateFrom || undefined,
        listDateTo || undefined,
      ),
    [jobRows, listSearch, listStage, listDateFrom, listDateTo],
  );

  return (
    <EmbPageShell
      title="Job costing"
      subtitle="Material, labor, overhead, and invoice totals for a production job."
      error={
        (jobsQuery.error instanceof Error ? jobsQuery.error.message : null) ??
        (costingQuery.error instanceof Error ? costingQuery.error.message : null)
      }
    >
      <EmbPanel title="Select job">
        <div className="max-w-md">
          <EmbField label="Job">
            <EmbSelect value={jobId} onChange={(e) => setJobId(e.target.value)}>
              <option value="">Select job</option>
              {(jobsQuery.data ?? []).map((j) => (
                <option key={j.id} value={j.id}>
                  {j.jobNumber}
                  {j.customerOrderId ? ` · order ${j.customerOrderId.slice(0, 8)}` : ""}
                </option>
              ))}
            </EmbSelect>
          </EmbField>
        </div>
      </EmbPanel>

      {selected ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Order</div>
            <div className="mt-1 text-lg font-semibold tabular-nums">
              {selected.customerOrderId?.slice(0, 8) ?? "—"}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Material</div>
            <div className="mt-1 text-lg font-semibold tabular-nums">
              Rs {(costingQuery.data?.material ?? selected.materialCostPkr ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Labor</div>
            <div className="mt-1 text-lg font-semibold tabular-nums">
              Rs {(costingQuery.data?.labor ?? selected.laborCostPkr ?? 0).toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total</div>
            <div className="mt-1 text-lg font-semibold tabular-nums">
              Rs{" "}
              {(
                costingQuery.data?.total ??
                (selected.materialCostPkr ?? 0) +
                  (selected.laborCostPkr ?? 0) +
                  (selected.overheadCostPkr ?? 0)
              ).toLocaleString()}
            </div>
          </div>
        </div>
      ) : null}

      <EmbPanel title="Jobs">
        <EmbListFilters
          search={listSearch}
          onSearchChange={setListSearch}
          searchPlaceholder="Job number…"
          status={listStage}
          onStatusChange={setListStage}
          statusOptions={stageOptions}
          dateFrom={listDateFrom}
          dateTo={listDateTo}
          onDateFromChange={setListDateFrom}
          onDateToChange={setListDateTo}
        />
        <EmbDataTable
        loading={jobsQuery.isLoading}
        empty="No jobs yet"
        rowKey={(r) => r.id}
        rows={filteredJobs}
        columns={[
          { key: "jobNumber", header: "Job #" },
          {
            key: "order",
            header: "Order",
            render: (r) => r.customerOrderId?.slice(0, 8) ?? "—",
          },
          {
            key: "material",
            header: "Material PKR",
            render: (r) => (r.materialCostPkr ?? 0).toLocaleString(),
          },
          {
            key: "labor",
            header: "Labor PKR",
            render: (r) => (r.laborCostPkr ?? 0).toLocaleString(),
          },
          {
            key: "overhead",
            header: "Overhead PKR",
            render: (r) => (r.overheadCostPkr ?? 0).toLocaleString(),
          },
          {
            key: "invoice",
            header: "Invoice PKR",
            render: (r) => (r.invoiceAmountPkr ?? 0).toLocaleString(),
          },
        ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}
