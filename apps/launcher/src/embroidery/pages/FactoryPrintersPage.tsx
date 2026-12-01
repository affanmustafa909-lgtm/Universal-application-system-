import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { createFactoryPrinter, fetchFactoryPrinters } from "../api/factory";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbButton, EmbDataTable, EmbField, EmbInput, EmbPageShell, EmbPanel, EmbSelect } from "../ui/EmbUi";
import { EmbFormSections } from "../ui/EmbFormSections";
import { EmbListFilters, filterBySearch, filterByStatus } from "../ui/EmbListFilters";

type PrinterType = "thermal" | "a4" | "plotter";
type DefaultFor = "cn" | "receipt" | "label" | "bill";

export function FactoryPrintersPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [name, setName] = useState("");
  const [printerType, setPrinterType] = useState<PrinterType>("thermal");
  const [paperWidthMm, setPaperWidthMm] = useState("80");
  const [copies, setCopies] = useState("1");
  const [defaultFor, setDefaultFor] = useState<DefaultFor>("cn");
  const [margins, setMargins] = useState("2,2,2,2");
  const [listSearch, setListSearch] = useState("");
  const [listType, setListType] = useState("");

  const listQuery = useQuery({
    queryKey: ["embroidery", "factory", "printers", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryPrinters(branchId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createFactoryPrinter({
        branchId: branchId!,
        name: name.trim(),
        printerType,
        paperWidthMm: Math.max(1, Number(paperWidthMm) || 80),
        copies: Math.max(1, Number(copies) || 1),
        defaultFor,
        margins: margins.trim() || null,
      }),
    onSuccess: () => {
      setName("");
      invalidate(["factory"]);
      void listQuery.refetch();
    },
  });

  const rows = (listQuery.data ?? []) as Array<{
    id: string;
    name: string;
    printerType: string;
    paperWidthMm: number;
    copies: number;
    defaultFor: string;
    margins?: string | null;
  }>;

  const filteredRows = useMemo(
    () =>
      filterByStatus(
        filterBySearch(rows, listSearch, ["name", "defaultFor", "margins"]),
        listType,
        "printerType",
      ),
    [rows, listSearch, listType],
  );

  return (
    <EmbPageShell
      title="Factory printers"
      subtitle="Thermal / A4 / plotter profiles for CN, receipts, labels, and bills."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
    >
      <EmbPanel title="Register printer">
        <EmbFormSections
          defaultOpenId="profile"
          sections={[
            {
              id: "profile",
              title: "Profile",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <EmbField label="Name *">
                    <EmbInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Bay-1 thermal" />
                  </EmbField>
                  <EmbField label="Printer type">
                    <EmbSelect value={printerType} onChange={(e) => setPrinterType(e.target.value as PrinterType)}>
                      <option value="thermal">Thermal</option>
                      <option value="a4">A4 laser</option>
                      <option value="plotter">Plotter</option>
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Default for">
                    <EmbSelect value={defaultFor} onChange={(e) => setDefaultFor(e.target.value as DefaultFor)}>
                      <option value="cn">Challan (CN)</option>
                      <option value="receipt">Receipt</option>
                      <option value="label">Label</option>
                      <option value="bill">Bill</option>
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Paper width (mm)">
                    <EmbInput type="number" value={paperWidthMm} onChange={(e) => setPaperWidthMm(e.target.value)} />
                  </EmbField>
                  <EmbField label="Copies">
                    <EmbInput type="number" min={1} value={copies} onChange={(e) => setCopies(e.target.value)} />
                  </EmbField>
                  <EmbField label="Margins (top,right,bottom,left)">
                    <EmbInput value={margins} onChange={(e) => setMargins(e.target.value)} placeholder="2,2,2,2" />
                  </EmbField>
                </div>
              ),
            },
          ]}
        />
        <div className="mt-3">
          <EmbButton disabled={!branchId || !name.trim() || createMutation.isPending} onClick={() => createMutation.mutate()}>
            Save printer
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Printer list">
        <EmbListFilters
          search={listSearch}
          onSearchChange={setListSearch}
          searchPlaceholder="Name, default for, margins…"
          status={listType}
          onStatusChange={setListType}
          statusOptions={[
            { value: "thermal", label: "Thermal" },
            { value: "a4", label: "A4 laser" },
            { value: "plotter", label: "Plotter" },
          ]}
        />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No printers configured"
          rowKey={(r) => r.id}
          rows={filteredRows}
          columns={[
            { key: "name", header: "Name" },
            { key: "printerType", header: "Type" },
            { key: "paperWidthMm", header: "Width mm" },
            { key: "copies", header: "Copies" },
            { key: "defaultFor", header: "Default for" },
            { key: "margins", header: "Margins", render: (r) => String(r.margins ?? "—") },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}