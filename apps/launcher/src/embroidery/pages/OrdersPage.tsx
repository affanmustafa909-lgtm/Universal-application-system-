import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  createEmbroideryOrder,
  fetchEmbroideryDesigns,
  fetchEmbroideryOrders,
} from "../api/embroidery";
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
import { fetchFactoryParties } from "../api/factory";

export function OrdersPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [customerId, setCustomerId] = useState("");
  const [designId, setDesignId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState("");
  const [listStatus, setListStatus] = useState("");

  const listQuery = useQuery({
    queryKey: ["embroidery", "orders", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryOrders(branchId),
  });
  const designsQuery = useQuery({
    queryKey: ["embroidery", "designs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryDesigns(branchId),
  });
  const customersQuery = useQuery({
    queryKey: ["embroidery", "factory", "parties", branchId, "customer"],
    queryFn: () => fetchFactoryParties(branchId, "customer"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createEmbroideryOrder({
        branchId: branchId!,
        customerId,
        designId: designId || null,
        quantity: Math.max(1, Number(quantity) || 1),
        dueDate: dueDate || null,
        notes: notes.trim() || null,
        status: "confirmed",
      }),
    onSuccess: () => {
      invalidate(["orders"]);
      setQuantity("1");
      setNotes("");
      setNotice("Order created");
    },
  });

  const orderRows = listQuery.data ?? [];
  const statusOptions = [...new Set(orderRows.map((r) => String(r.status ?? "")))].filter(Boolean).map((s) => ({
    value: s,
    label: s,
  }));
  const filteredOrderRows = filterByStatus(
    filterBySearch(orderRows as Array<Record<string, unknown>>, listSearch, ["orderNumber", "customerId"]),
    listStatus,
  ) as typeof orderRows;

  return (
    <EmbPageShell
      title="Customer orders"
      subtitle="Intake customer embroidery orders before jobs are scheduled."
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

      <EmbPanel title="Create order">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <EmbField label="Customer">
            <EmbSelect value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Select customer</option>
              {(customersQuery.data ?? []).map((c) => {
                const row = c as { id: string; name: string; phone?: string | null; code?: string };
                return (
                  <option key={row.id} value={row.id}>
                    {row.code ? `${row.code} · ` : ""}
                    {row.name}
                    {row.phone ? ` · ${row.phone}` : ""}
                  </option>
                );
              })}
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
          <EmbField label="Quantity">
            <EmbInput type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </EmbField>
          <EmbField label="Due date">
            <EmbInput type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </EmbField>
          <EmbField label="Notes">
            <EmbInput value={notes} onChange={(e) => setNotes(e.target.value)} />
          </EmbField>
        </div>
        <div className="mt-3">
          <EmbButton
            disabled={!branchId || !customerId || createMutation.isPending}
            onClick={() => {
              setNotice(null);
              createMutation.mutate();
            }}
          >
            Create order
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Order list">
        <EmbListFilters
          search={listSearch}
          onSearchChange={setListSearch}
          searchPlaceholder="Order #, customer…"
          status={listStatus}
          onStatusChange={setListStatus}
          statusOptions={statusOptions}
        />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No orders yet"
          rowKey={(r) => r.id}
          rows={filteredOrderRows}
        columns={[
          { key: "orderNumber", header: "Order #" },
          {
            key: "status",
            header: "Status",
            render: (r) => <EmbStatusBadge status={r.status} />,
          },
          { key: "quantity", header: "Qty" },
          { key: "dueDate", header: "Due", render: (r) => r.dueDate?.slice(0, 10) ?? "—" },
          {
            key: "customerId",
            header: "Customer",
            render: (r) => r.customerId.slice(0, 8),
          },
        ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}
