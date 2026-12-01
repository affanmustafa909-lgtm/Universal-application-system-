import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  createTaqreebCommunicationApi,
  createTaqreebCustomerApi,
  fetchTaqreebCommunications,
  fetchTaqreebCustomers,
} from "../api/client";
import { useInvalidateTaqreeb, useTaqreebAccess } from "../hooks/useTaqreeb";
import {
  EmbButton,
  EmbDataTable,
  EmbField,
  EmbInput,
  EmbPageShell,
  EmbPanel,
  EmbSelect,
} from "../../embroidery/ui/EmbUi";

type Tab = "directory" | "communications";

export function TaqreebCustomersPage(): JSX.Element {
  const { canManage } = useTaqreebAccess();
  const invalidate = useInvalidateTaqreeb();
  const [tab, setTab] = useState<Tab>("directory");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [commChannel, setCommChannel] = useState("note");
  const [commSummary, setCommSummary] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ["taqreeb", "customers"],
    queryFn: () => fetchTaqreebCustomers(),
  });

  const commQuery = useQuery({
    queryKey: ["taqreeb", "communications", selectedId],
    enabled: Boolean(selectedId),
    queryFn: () => fetchTaqreebCommunications(selectedId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createTaqreebCustomerApi({
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      invalidate(["customers"]);
      setName("");
      setPhone("");
      setEmail("");
      setNotes("");
      setNotice("Customer saved");
    },
  });

  const commMutation = useMutation({
    mutationFn: () =>
      createTaqreebCommunicationApi(selectedId, {
        channel: commChannel as "phone" | "email" | "whatsapp" | "sms" | "note",
        summary: commSummary.trim(),
      }),
    onSuccess: () => {
      invalidate(["communications"]);
      setCommSummary("");
      setNotice("Communication logged");
    },
  });

  return (
    <EmbPageShell
      title="Customers"
      subtitle="Families, planners, and communication history."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
    >
      <div className="flex flex-wrap gap-2">
        <EmbButton variant={tab === "directory" ? "primary" : "secondary"} onClick={() => setTab("directory")}>
          Directory
        </EmbButton>
        <EmbButton variant={tab === "communications" ? "primary" : "secondary"} onClick={() => setTab("communications")}>
          Communications log
        </EmbButton>
      </div>

      {notice ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      {tab === "directory" ? (
        <>
          {canManage ? (
            <EmbPanel title="Add customer">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <EmbField label="Name">
                  <EmbInput value={name} onChange={(e) => setName(e.target.value)} />
                </EmbField>
                <EmbField label="Phone">
                  <EmbInput value={phone} onChange={(e) => setPhone(e.target.value)} />
                </EmbField>
                <EmbField label="Email">
                  <EmbInput value={email} onChange={(e) => setEmail(e.target.value)} />
                </EmbField>
                <EmbField label="Notes">
                  <EmbInput value={notes} onChange={(e) => setNotes(e.target.value)} />
                </EmbField>
              </div>
              <div className="mt-3">
                <EmbButton disabled={!name.trim() || createMutation.isPending} onClick={() => createMutation.mutate()}>
                  Save customer
                </EmbButton>
              </div>
            </EmbPanel>
          ) : null}

          <EmbPanel title="Customer list">
            <EmbDataTable
              loading={listQuery.isLoading}
              empty="No customers"
              rowKey={(r) => r.id}
              rows={listQuery.data ?? []}
              columns={[
                { key: "name", header: "Name" },
                { key: "phone", header: "Phone" },
                { key: "email", header: "Email" },
              ]}
            />
          </EmbPanel>
        </>
      ) : (
        <EmbPanel title="Communications">
          <EmbField label="Customer">
            <EmbSelect value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>
              <option value="">Select customer</option>
              {(listQuery.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </EmbSelect>
          </EmbField>
          {selectedId && canManage ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <EmbField label="Channel">
                <EmbSelect value={commChannel} onChange={(e) => setCommChannel(e.target.value)}>
                  <option value="note">Note</option>
                  <option value="phone">Phone</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="sms">SMS</option>
                  <option value="email">Email</option>
                </EmbSelect>
              </EmbField>
              <EmbField label="Summary">
                <EmbInput value={commSummary} onChange={(e) => setCommSummary(e.target.value)} />
              </EmbField>
              <div className="flex items-end">
                <EmbButton disabled={!commSummary.trim() || commMutation.isPending} onClick={() => commMutation.mutate()}>
                  Log communication
                </EmbButton>
              </div>
            </div>
          ) : null}
          <ul className="mt-4 space-y-2 text-sm">
            {(commQuery.data ?? []).map((row) => (
              <li key={String(row.id)} className="rounded border border-slate-200 px-2 py-1.5 dark:border-slate-800">
                <span className="font-medium uppercase text-[11px] text-slate-500">{String(row.channel ?? "note")}</span>
                <p className="text-slate-800 dark:text-slate-200">{String(row.summary ?? "")}</p>
                {row.createdAt ? (
                  <p className="text-[11px] text-slate-500">{String(row.createdAt).slice(0, 19).replace("T", " ")}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </EmbPanel>
      )}
    </EmbPageShell>
  );
}