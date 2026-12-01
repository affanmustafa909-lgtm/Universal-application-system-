import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  createFactoryPrintJob,
  fetchFactoryParties,
  fetchFactoryPrinters,
  fetchFactoryPrintJobs,
} from "../api/factory";
import { fetchEmbroideryDesigns } from "../api/embroidery";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbButton, EmbDataTable, EmbField, EmbInput, EmbPageShell, EmbPanel, EmbSelect } from "../ui/EmbUi";
import { EmbListFilters, filterBySearch, filterByStatus } from "../ui/EmbListFilters";
import { EmbFormSections, EmbTextArea } from "../ui/EmbFormSections";

type PrintType = "dtf" | "screen" | "heat" | "plotter";

export function FactoryPrintJobsPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [partyId, setPartyId] = useState("");
  const [designId, setDesignId] = useState("");
  const [printType, setPrintType] = useState<PrintType>("dtf");
  const [sizeLabel, setSizeLabel] = useState("");
  const [qty, setQty] = useState("1");
  const [printerProfileId, setPrinterProfileId] = useState("");
  const [notes, setNotes] = useState("");
  const [listSearch, setListSearch] = useState("");
  const [listStatus, setListStatus] = useState("");

  const partiesQuery = useQuery({
    queryKey: ["embroidery", "factory", "parties", branchId],
    queryFn: () => fetchFactoryParties(branchId),
  });
  const designsQuery = useQuery({
    queryKey: ["embroidery", "designs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryDesigns(branchId),
  });
  const printersQuery = useQuery({
    queryKey: ["embroidery", "factory", "printers", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryPrinters(branchId),
  });
  const listQuery = useQuery({
    queryKey: ["embroidery", "factory", "print-jobs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryPrintJobs(branchId),
  });

  const parties = (partiesQuery.data ?? []) as Array<{ id: string; code: string; name: string }>;
  const printers = (printersQuery.data ?? []) as Array<{ id: string; name: string; defaultFor: string }>;

  const createMutation = useMutation({
    mutationFn: () =>
      createFactoryPrintJob({
        branchId: branchId!,
        partyId: partyId || null,
        designId: designId || null,
        printType,
        sizeLabel: sizeLabel.trim() || null,
        qty: Math.max(1, Number(qty) || 1),
        printerProfileId: printerProfileId || null,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      setNotes("");
      setQty("1");
      invalidate(["factory"]);
      void listQuery.refetch();
    },
  });

  const rows = (listQuery.data ?? []) as Array<{
    id: string;
    jobNumber?: string;
    printType: string;
    sizeLabel?: string | null;
    qty: number;
    status: string;
    partyName?: string;
    notes?: string | null;
  }>;

  const statusOptions = [...new Set(rows.map((r) => r.status))].map((s) => ({ value: s, label: s }));
  const filteredRows = filterByStatus(
    filterBySearch(rows as Array<Record<string, unknown>>, listSearch, ["jobNumber"]),
    listStatus,
  ) as typeof rows;

  return (
    <EmbPageShell
      title="Print jobs"
      subtitle="DTF, screen, heat-transfer, and plotter jobs — party, design, size, qty, printer."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
    >
      <EmbPanel title="Create print job">
        <EmbFormSections
          defaultOpenId="job"
          sections={[
            {
              id: "job",
              title: "Job details",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <EmbField label="Party">
                    <EmbSelect value={partyId} onChange={(e) => setPartyId(e.target.value)}>
                      <option value="">—</option>
                      {parties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} · {p.name}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Design">
                    <EmbSelect value={designId} onChange={(e) => setDesignId(e.target.value)}>
                      <option value="">—</option>
                      {(designsQuery.data ?? []).map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.code} · {d.name}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Print type">
                    <EmbSelect value={printType} onChange={(e) => setPrintType(e.target.value as PrintType)}>
                      <option value="dtf">DTF</option>
                      <option value="screen">Screen</option>
                      <option value="heat">Heat transfer</option>
                      <option value="plotter">Plotter</option>
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Size">
                    <EmbInput value={sizeLabel} onChange={(e) => setSizeLabel(e.target.value)} placeholder="M / 12×18" />
                  </EmbField>
                  <EmbField label="Qty">
                    <EmbInput type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} />
                  </EmbField>
                  <EmbField label="Printer">
                    <EmbSelect value={printerProfileId} onChange={(e) => setPrinterProfileId(e.target.value)}>
                      <option value="">—</option>
                      {printers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.defaultFor})
                        </option>
                      ))}
                    </EmbSelect>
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
          <EmbButton disabled={!branchId || createMutation.isPending} onClick={() => createMutation.mutate()}>
            Queue print job
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Print job list">
        <EmbListFilters
          search={listSearch}
          onSearchChange={setListSearch}
          searchPlaceholder="Job number…"
          status={listStatus}
          onStatusChange={setListStatus}
          statusOptions={statusOptions}
        />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No print jobs"
          rowKey={(r) => r.id}
          rows={filteredRows}
          columns={[
            { key: "jobNumber", header: "#", render: (r) => String(r.jobNumber ?? r.id.slice(0, 8)) },
            { key: "partyName", header: "Party", render: (r) => String(r.partyName ?? "—") },
            { key: "printType", header: "Type" },
            { key: "sizeLabel", header: "Size", render: (r) => String(r.sizeLabel ?? "—") },
            { key: "qty", header: "Qty" },
            { key: "status", header: "Status" },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}