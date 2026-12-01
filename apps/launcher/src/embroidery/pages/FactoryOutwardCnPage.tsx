import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  createFactoryOutward,
  fetchFactoryInward,
  fetchFactoryOutward,
  fetchFactoryParties,
} from "../api/factory";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbButton, EmbDataTable, EmbField, EmbInput, EmbPageShell, EmbPanel, EmbSelect } from "../ui/EmbUi";
import { EmbListFilters, filterByDateRange, filterBySearch, filterByStatus } from "../ui/EmbListFilters";
import { EmbFormSections, EmbTextArea } from "../ui/EmbFormSections";

export function FactoryOutwardCnPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const today = new Date().toISOString().slice(0, 10);
  const [partyId, setPartyId] = useState("");
  const [inwardId, setInwardId] = useState("");
  const [lineId, setLineId] = useState("");
  const [qty, setQty] = useState("1");
  const [vehicle, setVehicle] = useState("");
  const [driverName, setDriverName] = useState("");
  const [ewayRef, setEwayRef] = useState("");
  const [invoiceAmountPkr, setInvoiceAmountPkr] = useState("0");
  const [notes, setNotes] = useState("");
  const [listSearch, setListSearch] = useState("");
  const [listStatus, setListStatus] = useState("");
  const [listDateFrom, setListDateFrom] = useState("");
  const [listDateTo, setListDateTo] = useState("");

  const partiesQuery = useQuery({
    queryKey: ["embroidery", "factory", "parties", branchId],
    queryFn: () => fetchFactoryParties(branchId),
  });
  const inwardQuery = useQuery({
    queryKey: ["embroidery", "factory", "inward", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryInward(branchId),
  });
  const listQuery = useQuery({
    queryKey: ["embroidery", "factory", "outward", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryOutward(branchId),
  });

  const parties = (partiesQuery.data ?? []) as Array<{ id: string; name: string; code: string }>;
  const inward = (inwardQuery.data ?? []) as Array<{
    id: string;
    cnNumber: string;
    partyId: string;
    lines?: Array<{ id: string; description: string; qty: number; qtyDispatched: number }>;
  }>;

  const partyInward = useMemo(
    () => inward.filter((c) => !partyId || c.partyId === partyId),
    [inward, partyId],
  );
  const selectedInward = partyInward.find((c) => c.id === inwardId);
  const lines = selectedInward?.lines ?? [];

  const createMutation = useMutation({
    mutationFn: () =>
      createFactoryOutward({
        branchId: branchId!,
        partyId,
        inwardChallanId: inwardId || null,
        challanDate: today,
        vehicle: vehicle.trim() || null,
        driverName: driverName.trim() || null,
        ewayRef: ewayRef.trim() || null,
        invoiceAmountPkr: Math.max(0, Math.round(Number(invoiceAmountPkr) || 0)),
        notes: notes.trim() || null,
        lines: [
          {
            inwardLineId: lineId || null,
            description: lines.find((l) => l.id === lineId)?.description ?? "Delivery",
            qty: Math.max(1, Number(qty) || 1),
            unit: "pcs",
          },
        ],
      }),
    onSuccess: () => {
      setLineId("");
      setQty("1");
      setVehicle("");
      setDriverName("");
      setEwayRef("");
      setInvoiceAmountPkr("0");
      setNotes("");
      invalidate(["factory"]);
      void listQuery.refetch();
      void inwardQuery.refetch();
    },
  });

  const rows = (listQuery.data ?? []) as Array<{
    id: string;
    cnNumber: string;
    partyName?: string;
    challanDate: string;
    status: string;
    vehicle?: string | null;
    driverName?: string | null;
    invoiceAmountPkr?: number;
  }>;

  const statusOptions = [...new Set(rows.map((r) => r.status))].map((s) => ({ value: s, label: s }));
  const filteredRows = filterByDateRange(
    filterByStatus(
      filterBySearch(rows as Array<Record<string, unknown>>, listSearch, ["cnNumber"]),
      listStatus,
    ),
    "challanDate",
    listDateFrom || undefined,
    listDateTo || undefined,
  ) as typeof rows;

  return (
    <EmbPageShell
      title="Outward / delivery CN"
      subtitle="Dispatch against inward balance — vehicle, e-way, and invoice amount."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
    >
      <EmbPanel title="New outward CN">
        <EmbFormSections
          defaultOpenId="dispatch"
          sections={[
            {
              id: "dispatch",
              title: "Dispatch & party",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <EmbField label="Party *">
                    <EmbSelect
                      value={partyId}
                      onChange={(e) => {
                        setPartyId(e.target.value);
                        setInwardId("");
                        setLineId("");
                      }}
                    >
                      <option value="">Select…</option>
                      {parties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} · {p.name}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Inward CN">
                    <EmbSelect
                      value={inwardId}
                      onChange={(e) => {
                        setInwardId(e.target.value);
                        setLineId("");
                      }}
                    >
                      <option value="">Optional link…</option>
                      {partyInward.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.cnNumber}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Inward line">
                    <EmbSelect value={lineId} onChange={(e) => setLineId(e.target.value)}>
                      <option value="">Select line…</option>
                      {lines.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.description} · left {Math.max(0, l.qty - l.qtyDispatched)}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Qty">
                    <EmbInput type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
                  </EmbField>
                  <EmbField label="Vehicle">
                    <EmbInput value={vehicle} onChange={(e) => setVehicle(e.target.value)} />
                  </EmbField>
                  <EmbField label="Driver name">
                    <EmbInput value={driverName} onChange={(e) => setDriverName(e.target.value)} />
                  </EmbField>
                  <EmbField label="E-way ref">
                    <EmbInput value={ewayRef} onChange={(e) => setEwayRef(e.target.value)} />
                  </EmbField>
                  <EmbField label="Invoice amount (PKR)">
                    <EmbInput type="number" value={invoiceAmountPkr} onChange={(e) => setInvoiceAmountPkr(e.target.value)} />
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
          <EmbButton disabled={!branchId || !partyId || createMutation.isPending} onClick={() => createMutation.mutate()}>
            Save outward CN
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Outward register">
        <EmbListFilters
          search={listSearch}
          onSearchChange={setListSearch}
          searchPlaceholder="CN number…"
          status={listStatus}
          onStatusChange={setListStatus}
          statusOptions={statusOptions}
          dateFrom={listDateFrom}
          dateTo={listDateTo}
          onDateFromChange={setListDateFrom}
          onDateToChange={setListDateTo}
        />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No outward challans"
          rowKey={(r) => r.id}
          rows={filteredRows}
          columns={[
            { key: "cnNumber", header: "CN" },
            { key: "partyName", header: "Party", render: (r) => r.partyName || "—" },
            { key: "vehicle", header: "Vehicle", render: (r) => String(r.vehicle ?? "—") },
            { key: "driverName", header: "Driver", render: (r) => String(r.driverName ?? "—") },
            {
              key: "invoiceAmountPkr",
              header: "Invoice PKR",
              render: (r) => Number(r.invoiceAmountPkr ?? 0).toLocaleString(),
            },
            { key: "challanDate", header: "Date" },
            { key: "status", header: "Status" },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}