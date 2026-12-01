import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  createFactoryLedgerEntry,
  fetchFactoryLedger,
  fetchFactoryParties,
} from "../api/factory";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbButton, EmbDataTable, EmbField, EmbInput, EmbPageShell, EmbPanel, EmbSelect } from "../ui/EmbUi";
import { EmbListFilters, filterByDateRange, filterBySearch } from "../ui/EmbListFilters";

export function FactoryAccountsPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const today = new Date().toISOString().slice(0, 10);
  const [view, setView] = useState<"party" | "cash" | "bank" | "expense">("party");
  const [partyId, setPartyId] = useState("");
  const [side, setSide] = useState<"debit" | "credit">("credit");
  const [amount, setAmount] = useState("0");
  const [narration, setNarration] = useState("");
  const [listSearch, setListSearch] = useState("");
  const [listDateFrom, setListDateFrom] = useState("");
  const [listDateTo, setListDateTo] = useState("");

  const partiesQuery = useQuery({
    queryKey: ["embroidery", "factory", "parties", branchId],
    queryFn: () => fetchFactoryParties(branchId),
  });
  const ledgerQuery = useQuery({
    queryKey: ["embroidery", "factory", "ledger", branchId, view],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryLedger(branchId, view),
  });

  const postMutation = useMutation({
    mutationFn: () => {
      const amt = Math.abs(Math.round(Number(amount) || 0));
      return createFactoryLedgerEntry({
        branchId: branchId!,
        entryDate: today,
        accountKind: view,
        partyId: view === "party" ? partyId || null : null,
        debitPkr: side === "debit" ? amt : 0,
        creditPkr: side === "credit" ? amt : 0,
        narration: narration.trim() || null,
      });
    },
    onSuccess: () => {
      setAmount("0");
      setNarration("");
      invalidate(["factory"]);
      void ledgerQuery.refetch();
    },
  });

  const parties = (partiesQuery.data ?? []) as Array<{ id: string; name: string; code: string }>;
  const rows = (ledgerQuery.data ?? []) as Array<{
    id: string;
    entryDate: string;
    accountKind: string;
    debitPkr: number;
    creditPkr: number;
    narration: string | null;
    partyId: string | null;
    partyName?: string | null;
  }>;

  const filtered = useMemo(() => {
    let list = rows.filter((r) => r.accountKind === view);
    list = filterBySearch(list, listSearch, ["narration", "partyName", "entryDate"]);
    list = filterByDateRange(list, "entryDate", listDateFrom || undefined, listDateTo || undefined);
    return list;
  }, [rows, view, listSearch, listDateFrom, listDateTo]);

  return (
    <EmbPageShell
      title="Factory accounts"
      subtitle="Party ledger, cash book, and bank book. Operational factory expenses (category register) live under embroidery/expenses — not the expense book here."
      error={
        (ledgerQuery.error instanceof Error ? ledgerQuery.error.message : null) ??
        (postMutation.error instanceof Error ? postMutation.error.message : null)
      }
    >
      <EmbPanel
        title="Books"
        action={
          <EmbSelect
            value={view}
            onChange={(e) => setView(e.target.value as "party" | "cash" | "bank" | "expense")}
            className="w-40"
          >
            <option value="party">Party ledger</option>
            <option value="cash">Cash book</option>
            <option value="bank">Bank book</option>
            <option value="expense">Expense ledger (cash book)</option>
          </EmbSelect>
        }
      >
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {view === "party" ? (
            <EmbField label="Party">
              <EmbSelect value={partyId} onChange={(e) => setPartyId(e.target.value)}>
                <option value="">Select…</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name}
                  </option>
                ))}
              </EmbSelect>
            </EmbField>
          ) : null}
          <EmbField label="Side">
            <EmbSelect value={side} onChange={(e) => setSide(e.target.value as "debit" | "credit")}>
              <option value="debit">Debit (receivable / out)</option>
              <option value="credit">Credit (receipt / in)</option>
            </EmbSelect>
          </EmbField>
          <EmbField label="Amount">
            <EmbInput type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </EmbField>
          <EmbField label="Narration">
            <EmbInput value={narration} onChange={(e) => setNarration(e.target.value)} />
          </EmbField>
          <div className="flex items-end">
            <EmbButton
              disabled={!branchId || (view === "party" && !partyId)}
              onClick={() => postMutation.mutate()}
            >
              Post entry
            </EmbButton>
          </div>
        </div>

        <EmbListFilters
          search={listSearch}
          onSearchChange={setListSearch}
          searchPlaceholder="Narration, party, date…"
          dateFrom={listDateFrom}
          dateTo={listDateTo}
          onDateFromChange={setListDateFrom}
          onDateToChange={setListDateTo}
        />

        <EmbDataTable
          loading={ledgerQuery.isLoading}
          empty="No ledger entries"
          rowKey={(r) => r.id}
          rows={filtered}
          columns={[
            { key: "entryDate", header: "Date" },
            {
              key: "partyName",
              header: "Party",
              render: (r) => r.partyName || "—",
            },
            { key: "debitPkr", header: "Debit", render: (r) => Number(r.debitPkr).toLocaleString() },
            {
              key: "creditPkr",
              header: "Credit",
              render: (r) => Number(r.creditPkr).toLocaleString(),
            },
            { key: "narration", header: "Narration", render: (r) => r.narration || "—" },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}
