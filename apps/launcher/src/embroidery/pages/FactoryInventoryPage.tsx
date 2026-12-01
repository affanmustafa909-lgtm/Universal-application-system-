import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { createFactoryItem, fetchFactoryItems, postFactoryStockTxn } from "../api/factory";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbButton, EmbDataTable, EmbField, EmbInput, EmbPageShell, EmbPanel, EmbSelect } from "../ui/EmbUi";
import { EmbListFilters, filterBySearch } from "../ui/EmbListFilters";
import { EmbFormSections, EmbTextArea } from "../ui/EmbFormSections";

/** Own consumables stock — thread/backing/sequin. Never party cloth / kitchen. */
export function FactoryInventoryPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [category, setCategory] = useState("thread");
  const [unit, setUnit] = useState("cone");
  const [brand, setBrand] = useState("");
  const [colour, setColour] = useState("");
  const [sizeLabel, setSizeLabel] = useState("");
  const [location, setLocation] = useState("");
  const [batchLot, setBatchLot] = useState("");
  const [reorderLevel, setReorderLevel] = useState("0");
  const [unitCostPkr, setUnitCostPkr] = useState("0");
  const [notes, setNotes] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("10");
  const [txnType, setTxnType] = useState("grn");
  const [listSearch, setListSearch] = useState("");

  const listQuery = useQuery({
    queryKey: ["embroidery", "factory", "items", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryItems(branchId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createFactoryItem({
        branchId: branchId!,
        sku: sku.trim() || undefined,
        name: name.trim(),
        category,
        unit,
        brand: brand.trim() || null,
        colour: colour.trim() || null,
        sizeLabel: sizeLabel.trim() || null,
        location: location.trim() || null,
        batchLot: batchLot.trim() || null,
        reorderLevel: Math.max(0, Number(reorderLevel) || 0),
        unitCostPkr: Math.max(0, Math.round(Number(unitCostPkr) || 0)),
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      setName("");
      setSku("");
      invalidate(["factory"]);
      void listQuery.refetch();
    },
  });

  const stockMutation = useMutation({
    mutationFn: () =>
      postFactoryStockTxn({
        branchId: branchId!,
        itemId,
        txnType,
        qtyDelta: txnType === "issue" ? -Math.abs(Number(qty) || 0) : Math.abs(Number(qty) || 0),
      }),
    onSuccess: () => {
      invalidate(["factory"]);
      void listQuery.refetch();
    },
  });

  const rows = (listQuery.data ?? []) as Array<{
    id: string;
    sku: string;
    name: string;
    category: string;
    unit: string;
    brand?: string | null;
    colour?: string | null;
    location?: string | null;
    qtyOnHand?: number;
    reorderLevel: number;
    unitCostPkr?: number;
  }>;
  const filteredRows = filterBySearch(rows as Array<Record<string, unknown>>, listSearch, ["sku", "name", "category"]);

  return (
    <EmbPageShell
      title="Factory inventory"
      subtitle="Own materials only (thread, backing, sequins, FG). Party cloth stays on inward CN."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null) ??
        (stockMutation.error instanceof Error ? stockMutation.error.message : null)
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <EmbPanel title="Add item">
          <EmbFormSections
            defaultOpenId="item"
            sections={[
              {
                id: "item",
                title: "Item master",
                children: (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <EmbField label="Name *">
                      <EmbInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Polyester thread 120" />
                    </EmbField>
                    <EmbField label="SKU">
                      <EmbInput value={sku} onChange={(e) => setSku(e.target.value)} placeholder="auto if blank" />
                    </EmbField>
                    <EmbField label="Category">
                      <EmbSelect value={category} onChange={(e) => setCategory(e.target.value)}>
                        <option value="thread">Thread</option>
                        <option value="backing">Backing</option>
                        <option value="sequin">Sequin</option>
                        <option value="fabric">Own fabric</option>
                        <option value="fg">Finished goods</option>
                        <option value="other">Other</option>
                      </EmbSelect>
                    </EmbField>
                    <EmbField label="Unit">
                      <EmbInput value={unit} onChange={(e) => setUnit(e.target.value)} />
                    </EmbField>
                    <EmbField label="Brand">
                      <EmbInput value={brand} onChange={(e) => setBrand(e.target.value)} />
                    </EmbField>
                    <EmbField label="Colour">
                      <EmbInput value={colour} onChange={(e) => setColour(e.target.value)} />
                    </EmbField>
                    <EmbField label="Size label">
                      <EmbInput value={sizeLabel} onChange={(e) => setSizeLabel(e.target.value)} />
                    </EmbField>
                    <EmbField label="Location / bin">
                      <EmbInput value={location} onChange={(e) => setLocation(e.target.value)} />
                    </EmbField>
                    <EmbField label="Batch / lot">
                      <EmbInput value={batchLot} onChange={(e) => setBatchLot(e.target.value)} />
                    </EmbField>
                    <EmbField label="Reorder level">
                      <EmbInput type="number" value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} />
                    </EmbField>
                    <EmbField label="Unit cost (PKR)">
                      <EmbInput type="number" value={unitCostPkr} onChange={(e) => setUnitCostPkr(e.target.value)} />
                    </EmbField>
                    <div className="sm:col-span-2">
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
            <EmbButton disabled={!branchId || !name.trim() || createMutation.isPending} onClick={() => createMutation.mutate()}>
              Save item
            </EmbButton>
          </div>
        </EmbPanel>

        <EmbPanel title="Stock movement (GRN / issue)">
          <div className="grid gap-3">
            <EmbField label="Item">
              <EmbSelect value={itemId} onChange={(e) => setItemId(e.target.value)}>
                <option value="">Select…</option>
                {rows.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.sku} · {r.name}
                  </option>
                ))}
              </EmbSelect>
            </EmbField>
            <EmbField label="Type">
              <EmbSelect value={txnType} onChange={(e) => setTxnType(e.target.value)}>
                <option value="grn">GRN (in)</option>
                <option value="issue">Issue to floor</option>
                <option value="adjust">Adjust</option>
                <option value="return">Return</option>
              </EmbSelect>
            </EmbField>
            <EmbField label="Qty">
              <EmbInput type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
            </EmbField>
            <EmbButton disabled={!itemId || !branchId || stockMutation.isPending} onClick={() => stockMutation.mutate()}>
              Post movement
            </EmbButton>
          </div>
        </EmbPanel>
      </div>

      <EmbPanel title="Stock balances">
        <EmbListFilters search={listSearch} onSearchChange={setListSearch} searchPlaceholder="SKU, name, category…" />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No factory items"
          rowKey={(r) => r.id}
          rows={filteredRows as typeof rows}
          columns={[
            { key: "sku", header: "SKU" },
            { key: "name", header: "Name" },
            { key: "category", header: "Category" },
            { key: "brand", header: "Brand", render: (r) => String(r.brand ?? "—") },
            { key: "location", header: "Loc", render: (r) => String(r.location ?? "—") },
            { key: "qtyOnHand", header: "On hand", render: (r) => String(r.qtyOnHand ?? 0) },
            { key: "unit", header: "Unit" },
            { key: "reorderLevel", header: "Reorder" },
            {
              key: "unitCostPkr",
              header: "Cost",
              render: (r) => Number(r.unitCostPkr ?? 0).toLocaleString(),
            },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}