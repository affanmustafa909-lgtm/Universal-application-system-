import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { createFactoryInward, fetchFactoryInward, fetchFactoryParties } from "../api/factory";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbButton, EmbDataTable, EmbField, EmbInput, EmbPageShell, EmbPanel, EmbSelect } from "../ui/EmbUi";
import { EmbListFilters, filterByDateRange, filterBySearch, filterByStatus } from "../ui/EmbListFilters";
import { EmbFormSections, EmbTextArea } from "../ui/EmbFormSections";

type InwardLine = {
  description: string;
  fabric: string;
  colour: string;
  qty: string;
  unit: string;
  lotNumber: string;
  conditionNote: string;
};

const newLine = (): InwardLine => ({
  description: "",
  fabric: "",
  colour: "",
  qty: "1",
  unit: "pcs",
  lotNumber: "",
  conditionNote: "",
});

export function FactoryInwardCnPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const today = new Date().toISOString().slice(0, 10);
  const [partyId, setPartyId] = useState("");
  const [partyCnNumber, setPartyCnNumber] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [receivedBy, setReceivedBy] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<InwardLine[]>([newLine()]);
  const [listSearch, setListSearch] = useState("");
  const [listStatus, setListStatus] = useState("");
  const [listDateFrom, setListDateFrom] = useState("");
  const [listDateTo, setListDateTo] = useState("");

  const partiesQuery = useQuery({
    queryKey: ["embroidery", "factory", "parties", branchId, "customer"],
    queryFn: () => fetchFactoryParties(branchId, "customer"),
  });
  const listQuery = useQuery({
    queryKey: ["embroidery", "factory", "inward", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryInward(branchId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createFactoryInward({
        branchId: branchId!,
        partyId,
        challanDate: today,
        partyCnNumber: partyCnNumber.trim() || null,
        vehicle: vehicle.trim() || null,
        receivedBy: receivedBy.trim() || null,
        notes: notes.trim() || null,
        lines: lines
          .filter((l) => l.description.trim())
          .map((l) => ({
            description: l.description.trim(),
            fabric: l.fabric.trim() || null,
            colour: l.colour.trim() || null,
            qty: Math.max(1, Number(l.qty) || 1),
            unit: l.unit.trim() || "pcs",
            lotNumber: l.lotNumber.trim() || null,
            conditionNote: l.conditionNote.trim() || null,
          })),
      }),
    onSuccess: () => {
      setLines([newLine()]);
      setPartyCnNumber("");
      setVehicle("");
      setReceivedBy("");
      setNotes("");
      invalidate(["factory"]);
      void listQuery.refetch();
    },
  });

  const parties = (partiesQuery.data ?? []) as Array<{ id: string; name: string; code: string }>;
  const rows = (listQuery.data ?? []) as Array<{
    id: string;
    cnNumber: string;
    partyName?: string;
    challanDate: string;
    status: string;
    vehicle?: string | null;
    partyCnNumber?: string | null;
    lines?: Array<{ qty: number; qtyDispatched: number; description: string }>;
  }>;

  const updateLine = (index: number, patch: Partial<InwardLine>) => {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  };

  const statusOptions = [...new Set(rows.map((r) => r.status))].map((s) => ({ value: s, label: s }));
  const filteredRows = filterByDateRange(
    filterByStatus(
      filterBySearch(rows as Array<Record<string, unknown>>, listSearch, ["cnNumber", "partyCnNumber"]),
      listStatus,
    ),
    "challanDate",
    listDateFrom || undefined,
    listDateTo || undefined,
  ) as typeof rows;

  return (
    <EmbPageShell
      title="Inward challan (CN)"
      subtitle="Party cloth / lots received — multi-line CN with vehicle and party reference."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
    >
      <EmbPanel title="New inward CN">
        <EmbFormSections
          defaultOpenId="header"
          sections={[
            {
              id: "header",
              title: "Header",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <EmbField label="Party *">
                    <EmbSelect value={partyId} onChange={(e) => setPartyId(e.target.value)}>
                      <option value="">Select party…</option>
                      {parties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} · {p.name}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Party CN #">
                    <EmbInput value={partyCnNumber} onChange={(e) => setPartyCnNumber(e.target.value)} />
                  </EmbField>
                  <EmbField label="Vehicle">
                    <EmbInput value={vehicle} onChange={(e) => setVehicle(e.target.value)} />
                  </EmbField>
                  <EmbField label="Received by">
                    <EmbInput value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} />
                  </EmbField>
                  <div className="sm:col-span-2 lg:col-span-2">
                    <EmbField label="Notes">
                      <EmbTextArea value={notes} onChange={(e) => setNotes(e.target.value)} />
                    </EmbField>
                  </div>
                </div>
              ),
            },
            {
              id: "lines",
              title: "Line items",
              children: (
                <div className="space-y-4">
                  {lines.map((line, index) => (
                    <div
                      key={index}
                      className="grid gap-3 rounded-md border border-slate-200 p-3 dark:border-slate-800 sm:grid-cols-2 lg:grid-cols-4"
                    >
                      <EmbField label={`Description * (${index + 1})`}>
                        <EmbInput
                          value={line.description}
                          onChange={(e) => updateLine(index, { description: e.target.value })}
                          placeholder="Saree / fabric lot"
                        />
                      </EmbField>
                      <EmbField label="Fabric">
                        <EmbInput value={line.fabric} onChange={(e) => updateLine(index, { fabric: e.target.value })} />
                      </EmbField>
                      <EmbField label="Colour">
                        <EmbInput value={line.colour} onChange={(e) => updateLine(index, { colour: e.target.value })} />
                      </EmbField>
                      <EmbField label="Qty">
                        <EmbInput type="number" value={line.qty} onChange={(e) => updateLine(index, { qty: e.target.value })} />
                      </EmbField>
                      <EmbField label="Unit">
                        <EmbInput value={line.unit} onChange={(e) => updateLine(index, { unit: e.target.value })} />
                      </EmbField>
                      <EmbField label="Lot #">
                        <EmbInput value={line.lotNumber} onChange={(e) => updateLine(index, { lotNumber: e.target.value })} />
                      </EmbField>
                      <div className="sm:col-span-2">
                        <EmbField label="Condition note">
                          <EmbInput
                            value={line.conditionNote}
                            onChange={(e) => updateLine(index, { conditionNote: e.target.value })}
                          />
                        </EmbField>
                      </div>
                    </div>
                  ))}
                  <EmbButton variant="secondary" onClick={() => setLines((prev) => [...prev, newLine()])}>
                    Add line
                  </EmbButton>
                </div>
              ),
            },
          ]}
        />
        <div className="mt-3">
          <EmbButton
            disabled={
              !branchId ||
              !partyId ||
              !lines.some((l) => l.description.trim()) ||
              createMutation.isPending
            }
            onClick={() => createMutation.mutate()}
          >
            Save inward CN
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Inward register">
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
          empty="No inward challans"
          rowKey={(r) => r.id}
          rows={filteredRows}
          columns={[
            { key: "cnNumber", header: "CN" },
            { key: "partyCnNumber", header: "Party CN", render: (r) => String(r.partyCnNumber ?? "—") },
            { key: "partyName", header: "Party", render: (r) => r.partyName || "—" },
            { key: "vehicle", header: "Vehicle", render: (r) => String(r.vehicle ?? "—") },
            { key: "challanDate", header: "Date" },
            { key: "status", header: "Status" },
            {
              key: "balance",
              header: "Qty / left",
              render: (r) => {
                const ln = r.lines ?? [];
                const qtyIn = ln.reduce((s, l) => s + (l.qty || 0), 0);
                const left = ln.reduce((s, l) => s + Math.max(0, (l.qty || 0) - (l.qtyDispatched || 0)), 0);
                return `${qtyIn} / ${left}`;
              },
            },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}