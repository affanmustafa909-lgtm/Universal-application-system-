import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  createFactoryAdvance,
  createFactoryOperator,
  fetchFactoryAdvances,
  fetchFactoryOperators,
} from "../api/factory";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbButton, EmbDataTable, EmbField, EmbInput, EmbPageShell, EmbPanel, EmbSelect } from "../ui/EmbUi";
import { EmbListFilters, filterBySearch } from "../ui/EmbListFilters";
import { EmbFormSections, EmbTextArea } from "../ui/EmbFormSections";

export function FactoryOperatorsPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [cnic, setCnic] = useState("");
  const [address, setAddress] = useState("");
  const [joinDate, setJoinDate] = useState("");
  const [payType, setPayType] = useState<"piece" | "fixed">("piece");
  const [ratePer1k, setRatePer1k] = useState("50");
  const [ratePerPiece, setRatePerPiece] = useState("0");
  const [bankDetails, setBankDetails] = useState("");
  const [notes, setNotes] = useState("");
  const [advOp, setAdvOp] = useState("");
  const [advAmt, setAdvAmt] = useState("0");
  const [listSearch, setListSearch] = useState("");

  const listQuery = useQuery({
    queryKey: ["embroidery", "factory", "operators", branchId],
    queryFn: () => fetchFactoryOperators(branchId),
  });
  const advancesQuery = useQuery({
    queryKey: ["embroidery", "factory", "advances", branchId],
    queryFn: () => fetchFactoryAdvances(branchId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createFactoryOperator({
        branchId: branchId!,
        name: name.trim(),
        phone: phone.trim() || null,
        cnic: cnic.trim() || null,
        address: address.trim() || null,
        joinDate: joinDate || null,
        payType,
        ratePer1kStitchesPkr: Number(ratePer1k) || 0,
        ratePerPiecePkr: Number(ratePerPiece) || 0,
        bankDetails: bankDetails.trim() || null,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      setName("");
      setPhone("");
      setCnic("");
      setAddress("");
      setJoinDate("");
      setBankDetails("");
      setNotes("");
      invalidate(["factory"]);
      void listQuery.refetch();
    },
  });

  const advMutation = useMutation({
    mutationFn: () =>
      createFactoryAdvance({
        branchId: branchId!,
        operatorId: advOp,
        amountPkr: Math.max(1, Number(advAmt) || 0),
        advanceDate: new Date().toISOString().slice(0, 10),
      }),
    onSuccess: () => {
      setAdvAmt("0");
      invalidate(["factory"]);
      void advancesQuery.refetch();
    },
  });

  const rows = (listQuery.data ?? []) as Array<{
    id: string;
    code: string;
    name: string;
    phone?: string | null;
    cnic?: string | null;
    payType?: string;
    ratePer1kStitchesPkr: number;
    ratePerPiecePkr: number;
    active: string;
  }>;
  const advances = (advancesQuery.data ?? []) as Array<{
    id: string;
    operatorId: string;
    amountPkr: number;
    advanceDate: string;
  }>;
  const filteredRows = filterBySearch(rows as Array<Record<string, unknown>>, listSearch, ["code", "name", "phone"]);

  return (
    <EmbPageShell
      title="Operators"
      subtitle="Factory floor operators — KYC, pay type, rates, and salary advances."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null) ??
        (advMutation.error instanceof Error ? advMutation.error.message : null)
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <EmbPanel title="Add operator">
          <EmbFormSections
            defaultOpenId="identity"
            sections={[
              {
                id: "identity",
                title: "Identity",
                children: (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <EmbField label="Name *">
                      <EmbInput value={name} onChange={(e) => setName(e.target.value)} />
                    </EmbField>
                    <EmbField label="Phone">
                      <EmbInput value={phone} onChange={(e) => setPhone(e.target.value)} />
                    </EmbField>
                    <EmbField label="CNIC">
                      <EmbInput value={cnic} onChange={(e) => setCnic(e.target.value)} />
                    </EmbField>
                    <EmbField label="Join date">
                      <EmbInput type="date" value={joinDate} onChange={(e) => setJoinDate(e.target.value)} />
                    </EmbField>
                    <div className="sm:col-span-2">
                      <EmbField label="Address">
                        <EmbTextArea value={address} onChange={(e) => setAddress(e.target.value)} />
                      </EmbField>
                    </div>
                  </div>
                ),
              },
              {
                id: "pay",
                title: "Pay & rates",
                children: (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <EmbField label="Pay type">
                      <EmbSelect value={payType} onChange={(e) => setPayType(e.target.value as "piece" | "fixed")}>
                        <option value="piece">Piece / stitch</option>
                        <option value="fixed">Fixed monthly</option>
                      </EmbSelect>
                    </EmbField>
                    <EmbField label="Rate / 1k stitches (PKR)">
                      <EmbInput type="number" value={ratePer1k} onChange={(e) => setRatePer1k(e.target.value)} />
                    </EmbField>
                    <EmbField label="Rate / piece (PKR)">
                      <EmbInput type="number" value={ratePerPiece} onChange={(e) => setRatePerPiece(e.target.value)} />
                    </EmbField>
                    <EmbField label="Bank details">
                      <EmbInput value={bankDetails} onChange={(e) => setBankDetails(e.target.value)} />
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
              Save operator
            </EmbButton>
          </div>
        </EmbPanel>

        <EmbPanel title="Record advance">
          <div className="grid gap-3">
            <EmbField label="Operator">
              <EmbSelect value={advOp} onChange={(e) => setAdvOp(e.target.value)}>
                <option value="">Select…</option>
                {rows.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.name}
                  </option>
                ))}
              </EmbSelect>
            </EmbField>
            <EmbField label="Amount (PKR)">
              <EmbInput type="number" value={advAmt} onChange={(e) => setAdvAmt(e.target.value)} />
            </EmbField>
            <EmbButton disabled={!branchId || !advOp || advMutation.isPending} onClick={() => advMutation.mutate()}>
              Save advance
            </EmbButton>
          </div>
        </EmbPanel>
      </div>

      <EmbPanel title="Operator list">
        <EmbListFilters search={listSearch} onSearchChange={setListSearch} searchPlaceholder="Code, name, phone…" />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No operators"
          rowKey={(r) => r.id}
          rows={filteredRows as typeof rows}
          columns={[
            { key: "code", header: "Code" },
            { key: "name", header: "Name" },
            { key: "phone", header: "Phone", render: (r) => String(r.phone ?? "—") },
            { key: "payType", header: "Pay", render: (r) => String(r.payType ?? "piece") },
            { key: "ratePer1kStitchesPkr", header: "/1k stitches" },
            { key: "ratePerPiecePkr", header: "/piece" },
            { key: "active", header: "Active" },
          ]}
        />
      </EmbPanel>

      <EmbPanel title="Advances">
        <EmbDataTable
          loading={advancesQuery.isLoading}
          empty="No advances"
          rowKey={(r) => r.id}
          rows={advances}
          columns={[
            { key: "advanceDate", header: "Date" },
            {
              key: "operatorId",
              header: "Operator",
              render: (r) => rows.find((o) => o.id === r.operatorId)?.name || r.operatorId.slice(0, 8),
            },
            { key: "amountPkr", header: "Amount", render: (r) => Number(r.amountPkr).toLocaleString() },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}