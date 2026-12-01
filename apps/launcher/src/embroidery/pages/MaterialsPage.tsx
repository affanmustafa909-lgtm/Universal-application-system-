import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { CreateEmbroideryMaterialIssue } from "@platform/contracts";
import { fetchFactoryItems } from "../api/factory";
import {
  createEmbroideryMaterial,
  fetchEmbroideryJobs,
  fetchEmbroideryMaterials,
} from "../api/embroidery";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbListFilters, filterBySearch } from "../ui/EmbListFilters";
import {
  EmbButton,
  EmbDataTable,
  EmbField,
  EmbInput,
  EmbPageShell,
  EmbPanel,
  EmbSelect,
} from "../ui/EmbUi";
import { EmbFormSections } from "../ui/EmbFormSections";

export function MaterialsPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [jobId, setJobId] = useState("");
  const [factoryItemId, setFactoryItemId] = useState("");
  const [itemName, setItemName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("pc");
  const [unitCostPkr, setUnitCostPkr] = useState("0");
  const [lotNumber, setLotNumber] = useState("");
  const [purpose, setPurpose] = useState("");
  const [returnable, setReturnable] = useState(false);
  const [issuedBy, setIssuedBy] = useState("");
  const [customerOwned, setCustomerOwned] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState("");

  const jobsQuery = useQuery({
    queryKey: ["embroidery", "jobs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryJobs(branchId),
  });
  const itemsQuery = useQuery({
    queryKey: ["embroidery", "factory", "items", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryItems(branchId),
  });
  const listQuery = useQuery({
    queryKey: ["embroidery", "materials", jobId || "all"],
    queryFn: () => fetchEmbroideryMaterials(jobId || undefined),
  });

  const factoryItems = (itemsQuery.data ?? []) as Array<{
    id: string;
    sku: string;
    name: string;
    unit: string;
    unitCostPkr?: number;
    batchLot?: string | null;
  }>;

  const selectedItem = useMemo(
    () => factoryItems.find((i) => i.id === factoryItemId),
    [factoryItems, factoryItemId],
  );

  const createMutation = useMutation({
    mutationFn: () => {
      const resolvedName = itemName.trim() || selectedItem?.name || "";
      const body = {
        branchId: branchId!,
        jobId,
        factoryItemId: factoryItemId || null,
        itemName: resolvedName,
        quantity: Number(quantity) || 1,
        unit: unit.trim() || selectedItem?.unit || "pc",
        customerOwned: customerOwned ? "yes" : "no",
        unitCostPkr: Math.max(0, Math.round(Number(unitCostPkr) || 0)),
        lotNumber: lotNumber.trim() || selectedItem?.batchLot || null,
        purpose: purpose.trim() || null,
        returnable: returnable ? "yes" : "no",
        issuedBy: issuedBy.trim() || null,
      } as CreateEmbroideryMaterialIssue;
      return createEmbroideryMaterial(body);
    },
    onSuccess: () => {
      invalidate(["materials", "jobs", "factory"]);
      setItemName("");
      setFactoryItemId("");
      setQuantity("1");
      setUnitCostPkr("0");
      setLotNumber("");
      setPurpose("");
      setReturnable(false);
      setIssuedBy("");
      setCustomerOwned(false);
      setNotice("Material issued");
    },
  });

  const materialRows = listQuery.data ?? [];
  const filteredMaterialRows = filterBySearch(
    materialRows as Array<Record<string, unknown>>,
    listSearch,
    ["itemName", "jobId", "lotNumber", "purpose"],
  ) as typeof materialRows;

  return (
    <EmbPageShell
      title="Material issue"
      subtitle="Issue factory inventory to jobs — lot, purpose, returnable, issuer."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
      actions={
        <Link
          to="/pops/embroidery/inventory"
          className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300"
        >
          Factory inventory →
        </Link>
      }
    >
      {notice ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      <EmbPanel title="Issue material">
        <EmbFormSections
          defaultOpenId="issue"
          sections={[
            {
              id: "issue",
              title: "Job & item",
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
                  <EmbField label="Factory item">
                    <EmbSelect
                      value={factoryItemId}
                      onChange={(e) => {
                        const id = e.target.value;
                        setFactoryItemId(id);
                        const item = factoryItems.find((i) => i.id === id);
                        if (item) {
                          setItemName(item.name);
                          setUnit(item.unit);
                          setUnitCostPkr(String(item.unitCostPkr ?? 0));
                          if (item.batchLot) setLotNumber(item.batchLot);
                        }
                      }}
                    >
                      <option value="">Manual name…</option>
                      {factoryItems.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.sku} · {i.name}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Item name *">
                    <EmbInput
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      placeholder="Polyester thread 40wt"
                      disabled={Boolean(factoryItemId)}
                    />
                  </EmbField>
                  <EmbField label="Quantity">
                    <EmbInput type="number" min={0.01} step="any" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                  </EmbField>
                  <EmbField label="Unit">
                    <EmbInput value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="pc / cone / m" />
                  </EmbField>
                  <EmbField label="Unit cost (PKR)">
                    <EmbInput
                      type="number"
                      min={0}
                      value={unitCostPkr}
                      onChange={(e) => setUnitCostPkr(e.target.value)}
                      disabled={customerOwned}
                    />
                  </EmbField>
                  <EmbField label="Lot number">
                    <EmbInput value={lotNumber} onChange={(e) => setLotNumber(e.target.value)} />
                  </EmbField>
                  <EmbField label="Purpose">
                    <EmbInput value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Job run / sample" />
                  </EmbField>
                  <EmbField label="Issued by">
                    <EmbInput value={issuedBy} onChange={(e) => setIssuedBy(e.target.value)} />
                  </EmbField>
                  <label className="flex items-end gap-2 pb-2 text-sm text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={returnable}
                      onChange={(e) => setReturnable(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    Returnable to stores
                  </label>
                  <label className="flex items-end gap-2 pb-2 text-sm text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={customerOwned}
                      onChange={(e) => {
                        setCustomerOwned(e.target.checked);
                        if (e.target.checked) setUnitCostPkr("0");
                      }}
                      className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    Customer-owned material
                  </label>
                </div>
              ),
            },
          ]}
        />
        <div className="mt-3">
          <EmbButton
            disabled={!branchId || !jobId || (!itemName.trim() && !factoryItemId) || createMutation.isPending}
            onClick={() => {
              setNotice(null);
              createMutation.mutate();
            }}
          >
            Issue material
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Issue register">
        <EmbListFilters search={listSearch} onSearchChange={setListSearch} searchPlaceholder="Item, job, lot…" />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No material issues yet"
          rowKey={(r) => r.id}
          rows={filteredMaterialRows}
        columns={[
          { key: "itemName", header: "Item" },
          { key: "quantity", header: "Qty" },
          { key: "unit", header: "Unit" },
          {
            key: "customerOwned",
            header: "Owned",
            render: (r) => (r.customerOwned === "yes" ? "Customer" : "Factory"),
          },
          {
            key: "unitCostPkr",
            header: "Unit cost",
            render: (r) => (r.unitCostPkr ?? 0).toLocaleString(),
          },
          { key: "jobId", header: "Job", render: (r) => r.jobId.slice(0, 8) },
          { key: "createdAt", header: "When", render: (r) => r.createdAt.slice(0, 16).replace("T", " ") },
        ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}