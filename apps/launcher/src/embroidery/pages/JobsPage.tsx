import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import type { EmbroideryJobStage } from "@platform/contracts";
import { EMBROIDERY_JOB_STAGES } from "@platform/contracts";
import {
  createEmbroideryJob,
  fetchEmbroideryDesigns,
  fetchEmbroideryJobs,
  fetchEmbroideryMachines,
  fetchEmbroideryOrders,
} from "../api/embroidery";
import { fetchFactoryInward, fetchFactoryOperators } from "../api/factory";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbListFilters, filterByDateRange, filterBySearch, filterByStatus } from "../ui/EmbListFilters";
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
import { EmbTextArea } from "../ui/EmbFormSections";

export function JobsPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [designId, setDesignId] = useState("");
  const [machineId, setMachineId] = useState("");
  const [customerOrderId, setCustomerOrderId] = useState("");
  const [stage, setStage] = useState<EmbroideryJobStage>("draft");
  const [dueDate, setDueDate] = useState("");
  const [sizeLabel, setSizeLabel] = useState("M");
  const [colorLabel, setColorLabel] = useState("Default");
  const [quantity, setQuantity] = useState("1");
  const [pieceRatePkr, setPieceRatePkr] = useState("0");
  const [priority, setPriority] = useState<"low" | "normal" | "high" | "rush">("normal");
  const [inwardChallanId, setInwardChallanId] = useState("");
  const [factoryOperatorId, setFactoryOperatorId] = useState("");
  const [needleChartJson, setNeedleChartJson] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState("");
  const [listStage, setListStage] = useState("");
  const [listDateFrom, setListDateFrom] = useState("");
  const [listDateTo, setListDateTo] = useState("");

  const listQuery = useQuery({
    queryKey: ["embroidery", "jobs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryJobs(branchId),
  });
  const designsQuery = useQuery({
    queryKey: ["embroidery", "designs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryDesigns(branchId),
  });
  const machinesQuery = useQuery({
    queryKey: ["embroidery", "machines", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryMachines(branchId),
  });
  const ordersQuery = useQuery({
    queryKey: ["embroidery", "orders", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryOrders(branchId),
  });
  const inwardQuery = useQuery({
    queryKey: ["embroidery", "factory", "inward", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryInward(branchId),
  });
  const opsQuery = useQuery({
    queryKey: ["embroidery", "factory", "operators", branchId],
    queryFn: () => fetchFactoryOperators(branchId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createEmbroideryJob({
        branchId: branchId!,
        designId: designId || null,
        machineId: machineId || null,
        customerOrderId: customerOrderId || null,
        stage,
        dueDate: dueDate || null,
        pieceRatePkr: Number(pieceRatePkr) || 0,
        materialCostPkr: 0,
        laborCostPkr: 0,
        overheadCostPkr: 0,
        invoiceAmountPkr: 0,
        priority,
        inwardChallanId: inwardChallanId || null,
        factoryOperatorId: factoryOperatorId || null,
        needleChartJson: needleChartJson.trim() || null,
        lines: [
          {
            sizeLabel: sizeLabel.trim() || "M",
            colorLabel: colorLabel.trim() || "Default",
            quantity: Math.max(1, Number(quantity) || 1),
          },
        ],
      } as Parameters<typeof createEmbroideryJob>[0]),
    onSuccess: () => {
      invalidate(["jobs", "reports", "production"]);
      setNotice("Job created");
      setQuantity("1");
    },
  });

  const jobRows = listQuery.data ?? [];
  const stageOptions = EMBROIDERY_JOB_STAGES.map((s) => ({ value: s, label: s }));
  const filteredJobRows = filterByDateRange(
    filterByStatus(
      filterBySearch(jobRows as Array<Record<string, unknown>>, listSearch, ["jobNumber"]),
      listStage,
      "stage",
    ),
    "dueDate",
    listDateFrom || undefined,
    listDateTo || undefined,
  ) as typeof jobRows;

  return (
    <EmbPageShell
      title="Jobs"
      subtitle="Production jobs with size/color lines, order links, and costing summary."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
      actions={
        <Link
          to="/pops/embroidery/job-costing"
          className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300"
        >
          Job costing →
        </Link>
      }
    >
      {notice ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      <EmbPanel title="Create job">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <EmbField label="Customer order">
            <EmbSelect value={customerOrderId} onChange={(e) => setCustomerOrderId(e.target.value)}>
              <option value="">— optional —</option>
              {(ordersQuery.data ?? []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.orderNumber}
                </option>
              ))}
            </EmbSelect>
          </EmbField>
          <EmbField label="Design">
            <EmbSelect value={designId} onChange={(e) => setDesignId(e.target.value)}>
              <option value="">— optional —</option>
              {(designsQuery.data ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} — {d.name}
                </option>
              ))}
            </EmbSelect>
          </EmbField>
          <EmbField label="Machine">
            <EmbSelect value={machineId} onChange={(e) => setMachineId(e.target.value)}>
              <option value="">— optional —</option>
              {(machinesQuery.data ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.code} — {m.name}
                </option>
              ))}
            </EmbSelect>
          </EmbField>
          <EmbField label="Inward CN lot">
            <EmbSelect value={inwardChallanId} onChange={(e) => setInwardChallanId(e.target.value)}>
              <option value="">— optional —</option>
              {((inwardQuery.data ?? []) as Array<{ id: string; cnNumber: string }>).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.cnNumber}
                </option>
              ))}
            </EmbSelect>
          </EmbField>
          <EmbField label="Operator">
            <EmbSelect value={factoryOperatorId} onChange={(e) => setFactoryOperatorId(e.target.value)}>
              <option value="">— optional —</option>
              {((opsQuery.data ?? []) as Array<{ id: string; code: string; name: string }>).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.code} · {o.name}
                </option>
              ))}
            </EmbSelect>
          </EmbField>
          <EmbField label="Priority">
            <EmbSelect
              value={priority}
              onChange={(e) => setPriority(e.target.value as "low" | "normal" | "high" | "rush")}
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="rush">Rush</option>
            </EmbSelect>
          </EmbField>
          <EmbField label="Stage">
            <EmbSelect value={stage} onChange={(e) => setStage(e.target.value as EmbroideryJobStage)}>
              {EMBROIDERY_JOB_STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </EmbSelect>
          </EmbField>
          <EmbField label="Due date">
            <EmbInput type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </EmbField>
          <EmbField label="Needle / thread chart (JSON)">
            <EmbTextArea
              value={needleChartJson}
              onChange={(e) => setNeedleChartJson(e.target.value)}
              placeholder='[{"needle":1,"colour":"Black","code":"M-1000"}]'
            />
          </EmbField>
          <EmbField label="Size">
            <EmbInput value={sizeLabel} onChange={(e) => setSizeLabel(e.target.value)} />
          </EmbField>
          <EmbField label="Color">
            <EmbInput value={colorLabel} onChange={(e) => setColorLabel(e.target.value)} />
          </EmbField>
          <EmbField label="Quantity">
            <EmbInput type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </EmbField>
          <EmbField label="Piece rate (PKR)">
            <EmbInput
              type="number"
              min={0}
              value={pieceRatePkr}
              onChange={(e) => setPieceRatePkr(e.target.value)}
            />
          </EmbField>
        </div>
        <div className="mt-3">
          <EmbButton
            disabled={!branchId || createMutation.isPending}
            onClick={() => {
              setNotice(null);
              createMutation.mutate();
            }}
          >
            Create job
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Job list">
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
          loading={listQuery.isLoading}
          empty="No jobs yet"
          rowKey={(r) => r.id}
          rows={filteredJobRows}
        columns={[
          { key: "jobNumber", header: "Job #" },
          {
            key: "order",
            header: "Order",
            render: (r) => r.customerOrderId?.slice(0, 8) ?? "—",
          },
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
            key: "costing",
            header: "Costing PKR",
            render: (r) =>
              (
                (r.materialCostPkr ?? 0) +
                (r.laborCostPkr ?? 0) +
                (r.overheadCostPkr ?? 0)
              ).toLocaleString(),
          },
          {
            key: "invoice",
            header: "Invoice PKR",
            render: (r) => (r.invoiceAmountPkr ?? 0).toLocaleString(),
          },
          { key: "dueDate", header: "Due", render: (r) => r.dueDate?.slice(0, 10) ?? "—" },
          { key: "pieceRatePkr", header: "Rate PKR" },
        ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}
