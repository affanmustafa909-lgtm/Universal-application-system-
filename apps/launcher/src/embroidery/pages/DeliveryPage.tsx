import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { CreateEmbroideryDelivery } from "@platform/contracts";
import {
  createEmbroideryDelivery,
  fetchEmbroideryDeliveries,
  fetchEmbroideryJobs,
} from "../api/embroidery";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbListFilters, filterByDateRange, filterBySearch } from "../ui/EmbListFilters";
import {
  EmbButton,
  EmbDataTable,
  EmbField,
  EmbInput,
  EmbPageShell,
  EmbPanel,
  EmbSelect,
} from "../ui/EmbUi";
import { EmbFormSections, EmbTextArea } from "../ui/EmbFormSections";

export function DeliveryPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [jobId, setJobId] = useState("");
  const [deliveredQty, setDeliveredQty] = useState("1");
  const [challanNumber, setChallanNumber] = useState("");
  const [invoiceRef, setInvoiceRef] = useState("");
  const [invoiceAmountPkr, setInvoiceAmountPkr] = useState("0");
  const [vehicle, setVehicle] = useState("");
  const [driverName, setDriverName] = useState("");
  const [notes, setNotes] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState("");
  const [listDateFrom, setListDateFrom] = useState("");
  const [listDateTo, setListDateTo] = useState("");

  const jobsQuery = useQuery({
    queryKey: ["embroidery", "jobs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryJobs(branchId),
  });
  const listQuery = useQuery({
    queryKey: ["embroidery", "deliveries", jobId || "all"],
    queryFn: () => fetchEmbroideryDeliveries(jobId || undefined),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const body = {
        branchId: branchId!,
        jobId,
        deliveredQty: Math.max(1, Number(deliveredQty) || 1),
        challanNumber: challanNumber.trim() || undefined,
        invoiceRef: invoiceRef.trim() || null,
        invoiceAmountPkr: Math.max(0, Math.round(Number(invoiceAmountPkr) || 0)),
        postInvoiceToAccounting: false,
        vehicle: vehicle.trim() || null,
        driverName: driverName.trim() || null,
        notes: notes.trim() || null,
      } as CreateEmbroideryDelivery;
      return createEmbroideryDelivery(body);
    },
    onSuccess: (row) => {
      invalidate(["deliveries", "jobs", "reports"]);
      setChallanNumber("");
      setInvoiceRef("");
      setInvoiceAmountPkr("0");
      setVehicle("");
      setDriverName("");
      setNotes("");
      setNotice(
        row.invoiceRef
          ? `Delivery recorded — ref ${row.invoiceRef}. Bill via Job bills for party ledger.`
          : "Delivery recorded. Create a Job bill to post party ledger.",
      );
    },
  });

  const rows = (listQuery.data ?? []) as Array<{
    id: string;
    challanNumber: string;
    deliveredQty: number;
    invoiceRef?: string | null;
    invoiceAmountPkr: number;
    vehicle?: string | null;
    driverName?: string | null;
    jobId: string;
    deliveredAt: string;
  }>;

  const filteredRows = filterByDateRange(
    filterBySearch(rows as Array<Record<string, unknown>>, listSearch, [
      "challanNumber",
      "invoiceRef",
      "vehicle",
      "driverName",
      "jobId",
    ]),
    "deliveredAt",
    listDateFrom || undefined,
    listDateTo || undefined,
  ) as typeof rows;

  return (
    <EmbPageShell
      title="Job delivery notes"
      subtitle="Delivery notes for finished jobs — vehicle, driver, challan, invoice ref."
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

      <EmbPanel title="Record delivery">
        <EmbFormSections
          defaultOpenId="delivery"
          sections={[
            {
              id: "delivery",
              title: "Delivery",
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
                  <EmbField label="Delivered qty">
                    <EmbInput type="number" min={1} value={deliveredQty} onChange={(e) => setDeliveredQty(e.target.value)} />
                  </EmbField>
                  <EmbField label="Challan #">
                    <EmbInput value={challanNumber} onChange={(e) => setChallanNumber(e.target.value)} placeholder="auto if blank" />
                  </EmbField>
                  <EmbField label="Vehicle">
                    <EmbInput value={vehicle} onChange={(e) => setVehicle(e.target.value)} />
                  </EmbField>
                  <EmbField label="Driver name">
                    <EmbInput value={driverName} onChange={(e) => setDriverName(e.target.value)} />
                  </EmbField>
                  <EmbField label="Invoice ref">
                    <EmbInput value={invoiceRef} onChange={(e) => setInvoiceRef(e.target.value)} placeholder="INV-…" />
                  </EmbField>
                  <EmbField label="Invoice amount (PKR)">
                    <EmbInput type="number" min={0} value={invoiceAmountPkr} onChange={(e) => setInvoiceAmountPkr(e.target.value)} />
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
            Record delivery
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Delivery register">
        <EmbListFilters
          search={listSearch}
          onSearchChange={setListSearch}
          searchPlaceholder="Challan, invoice, vehicle…"
          dateFrom={listDateFrom}
          dateTo={listDateTo}
          onDateFromChange={setListDateFrom}
          onDateToChange={setListDateTo}
        />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No deliveries yet"
          rowKey={(r) => r.id}
          rows={filteredRows}
        columns={[
          { key: "challanNumber", header: "Challan" },
          { key: "vehicle", header: "Vehicle", render: (r) => String(r.vehicle ?? "—") },
          { key: "driverName", header: "Driver", render: (r) => String(r.driverName ?? "—") },
          { key: "deliveredQty", header: "Qty" },
          { key: "invoiceRef", header: "Invoice", render: (r) => r.invoiceRef ?? "—" },
          {
            key: "invoiceAmountPkr",
            header: "Amount PKR",
            render: (r) => (r.invoiceAmountPkr ?? 0).toLocaleString(),
          },
          { key: "jobId", header: "Job", render: (r) => r.jobId.slice(0, 8) },
          {
            key: "deliveredAt",
            header: "Delivered",
            render: (r) => r.deliveredAt.slice(0, 16).replace("T", " "),
          },
        ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}