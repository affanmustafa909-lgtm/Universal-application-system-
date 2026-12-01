import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { createFactoryJobBill, fetchFactoryJobBills, fetchFactoryParties } from "../api/factory";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbButton, EmbDataTable, EmbField, EmbInput, EmbPageShell, EmbPanel, EmbSelect } from "../ui/EmbUi";
import { EmbListFilters, filterByDateRange, filterBySearch, filterByStatus } from "../ui/EmbListFilters";
import { EmbFormSections, EmbTextArea } from "../ui/EmbFormSections";

export function FactoryJobBillsPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const today = new Date().toISOString().slice(0, 10);
  const [partyId, setPartyId] = useState("");
  const [notes, setNotes] = useState("");
  const [amount, setAmount] = useState("0");
  const [taxPkr, setTaxPkr] = useState("0");
  const [defectDeductionPkr, setDefectDeductionPkr] = useState("0");
  const [discountPkr, setDiscountPkr] = useState("0");
  const [listSearch, setListSearch] = useState("");
  const [listStatus, setListStatus] = useState("");
  const [listDateFrom, setListDateFrom] = useState("");
  const [listDateTo, setListDateTo] = useState("");

  const partiesQuery = useQuery({
    queryKey: ["embroidery", "factory", "parties", branchId],
    queryFn: () => fetchFactoryParties(branchId, "customer"),
  });
  const listQuery = useQuery({
    queryKey: ["embroidery", "factory", "bills", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryJobBills(branchId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createFactoryJobBill({
        branchId: branchId!,
        partyId,
        billDate: today,
        amountPkr: Math.max(0, Math.round(Number(amount) || 0)),
        taxPkr: Math.max(0, Math.round(Number(taxPkr) || 0)),
        defectDeductionPkr: Math.max(0, Math.round(Number(defectDeductionPkr) || 0)),
        discountPkr: Math.max(0, Math.round(Number(discountPkr) || 0)),
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      setNotes("");
      setAmount("0");
      setTaxPkr("0");
      setDefectDeductionPkr("0");
      setDiscountPkr("0");
      invalidate(["factory"]);
      void listQuery.refetch();
    },
  });

  const parties = (partiesQuery.data ?? []) as Array<{ id: string; name: string; code: string }>;
  const rows = (listQuery.data ?? []) as Array<{
    id: string;
    billNumber: string;
    partyName?: string;
    billDate: string;
    amountPkr: number;
    taxPkr?: number;
    defectDeductionPkr?: number;
    discountPkr?: number;
    status: string;
  }>;

  const netPreview =
    Math.max(0, Math.round(Number(amount) || 0)) +
    Math.max(0, Math.round(Number(taxPkr) || 0)) -
    Math.max(0, Math.round(Number(defectDeductionPkr) || 0)) -
    Math.max(0, Math.round(Number(discountPkr) || 0));

  const statusOptions = [...new Set(rows.map((r) => r.status))].map((s) => ({ value: s, label: s }));
  const filteredRows = filterByDateRange(
    filterByStatus(
      filterBySearch(rows as Array<Record<string, unknown>>, listSearch, ["billNumber"]),
      listStatus,
    ),
    "billDate",
    listDateFrom || undefined,
    listDateTo || undefined,
  ) as typeof rows;

  return (
    <EmbPageShell
      title="Job bills"
      subtitle="Invoice job-work to parties — amount, tax, defect deduction, discount."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
    >
      <EmbPanel title="New job bill">
        <EmbFormSections
          defaultOpenId="bill"
          sections={[
            {
              id: "bill",
              title: "Bill amounts",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <EmbField label="Party *">
                    <EmbSelect value={partyId} onChange={(e) => setPartyId(e.target.value)}>
                      <option value="">Select…</option>
                      {parties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} · {p.name}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Amount (PKR)">
                    <EmbInput type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
                  </EmbField>
                  <EmbField label="Tax (PKR)">
                    <EmbInput type="number" min={0} value={taxPkr} onChange={(e) => setTaxPkr(e.target.value)} />
                  </EmbField>
                  <EmbField label="Defect deduction (PKR)">
                    <EmbInput type="number" min={0} value={defectDeductionPkr} onChange={(e) => setDefectDeductionPkr(e.target.value)} />
                  </EmbField>
                  <EmbField label="Discount (PKR)">
                    <EmbInput type="number" min={0} value={discountPkr} onChange={(e) => setDiscountPkr(e.target.value)} />
                  </EmbField>
                  <EmbField label="Net (preview)">
                    <EmbInput value={netPreview.toLocaleString()} disabled />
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
            Create bill
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Bills">
        <EmbListFilters
          search={listSearch}
          onSearchChange={setListSearch}
          searchPlaceholder="Bill number…"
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
          empty="No job bills"
          rowKey={(r) => r.id}
          rows={filteredRows}
          columns={[
            { key: "billNumber", header: "Bill #" },
            { key: "partyName", header: "Party", render: (r) => r.partyName || "—" },
            { key: "billDate", header: "Date" },
            {
              key: "amountPkr",
              header: "Amount",
              render: (r) => Number(r.amountPkr).toLocaleString(),
            },
            { key: "taxPkr", header: "Tax", render: (r) => Number(r.taxPkr ?? 0).toLocaleString() },
            {
              key: "defectDeductionPkr",
              header: "Defect",
              render: (r) => Number(r.defectDeductionPkr ?? 0).toLocaleString(),
            },
            { key: "discountPkr", header: "Discount", render: (r) => Number(r.discountPkr ?? 0).toLocaleString() },
            { key: "status", header: "Status" },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}