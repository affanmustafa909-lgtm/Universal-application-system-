import { useMutation, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import {
  createTaqreebCommunicationApi,
  createTaqreebCustomerApi,
  deleteTaqreebCustomerApi,
  fetchTaqreebBookings,
  fetchTaqreebCommunications,
  fetchTaqreebCustomers,
  updateTaqreebCustomerApi,
  type TaqreebCustomer,
} from "../api/client";
import { useInvalidateTaqreeb, useTaqreebAccess } from "../hooks/useTaqreeb";
import {
  TaqBadge,
  TaqButton,
  TaqField,
  TaqInput,
  TaqNotice,
  TaqPageShell,
  TaqPanel,
  TaqSelect,
  TaqTable,
} from "../ui/TaqUi";

export function TaqreebCustomersPage(): JSX.Element {
  const { branchId, canManage } = useTaqreebAccess();
  const invalidate = useInvalidateTaqreeb();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [preferences, setPreferences] = useState("");
  const [notes, setNotes] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [commChannel, setCommChannel] = useState("note");
  const [commSummary, setCommSummary] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ["taqreeb", "customers"],
    queryFn: () => fetchTaqreebCustomers(),
  });

  const bookingsQuery = useQuery({
    queryKey: ["taqreeb", "bookings", branchId, "cust"],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebBookings({ branchId }),
  });

  const commQuery = useQuery({
    queryKey: ["taqreeb", "communications", selectedId],
    enabled: Boolean(selectedId),
    queryFn: () => fetchTaqreebCommunications(selectedId),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const all = listQuery.data ?? [];
    if (!q) return all;
    return all.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone ?? "").includes(q) ||
        (c.email ?? "").toLowerCase().includes(q),
    );
  }, [listQuery.data, search]);

  const selected = (listQuery.data ?? []).find((c) => c.id === selectedId);
  const customerBookings = (bookingsQuery.data ?? []).filter((b) => b.customerId === selectedId);

  const createMutation = useMutation({
    mutationFn: () =>
      createTaqreebCustomerApi({
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        preferences: preferences.trim() || null,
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

  const updateMutation = useMutation({
    mutationFn: () =>
      updateTaqreebCustomerApi(selectedId, {
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        preferences: preferences.trim() || null,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      invalidate(["customers"]);
      setEditing(false);
      setNotice("Profile updated");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTaqreebCustomerApi(id),
    onSuccess: () => {
      invalidate(["customers"]);
      setDeleteTarget(null);
      setSelectedId("");
      setEditing(false);
      setName("");
      setPhone("");
      setEmail("");
      setPreferences("");
      setNotes("");
      setNotice("Customer deleted");
    },
  });

  const commMutation = useMutation({
    mutationFn: (payload: { channel: string; summary: string }) =>
      createTaqreebCommunicationApi(selectedId, {
        channel: payload.channel as "phone" | "email" | "whatsapp" | "sms" | "note",
        summary: payload.summary,
      }),
    onSuccess: () => {
      invalidate(["communications"]);
      setCommSummary("");
      setNotice("Communication logged");
    },
  });

  function loadEdit(c: TaqreebCustomer): void {
    setSelectedId(c.id);
    setName(c.name);
    setPhone(c.phone ?? "");
    setEmail(c.email ?? "");
    setPreferences(c.preferences ?? "");
    setNotes(c.notes ?? "");
    setEditing(true);
  }

  function cancelEdit(): void {
    setEditing(false);
    setName("");
    setPhone("");
    setEmail("");
    setPreferences("");
    setNotes("");
  }

  function quickWhatsApp(): void {
    const msg = commSummary.trim() || `Hello ${selected?.name ?? ""}, this is Taqreeb Hall.`;
    commMutation.mutate({ channel: "whatsapp", summary: msg });
  }

  function quickSms(): void {
    const msg = commSummary.trim() || `Taqreeb Hall update for ${selected?.name ?? ""}.`;
    commMutation.mutate({ channel: "sms", summary: msg });
  }

  return (
    <TaqPageShell
      title="Customers"
      subtitle="Search families and planners — profile, bookings, and communication timeline."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
    >
      {notice ? <TaqNotice>{notice}</TaqNotice> : null}

      <div className="taq-layout-split">
        <MotionColumn>
          <TaqPanel title="Directory">
            <TaqField label="Search">
              <TaqInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, phone, email" />
            </TaqField>
            <div style={{ marginTop: "0.75rem" }}>
              <TaqTable<TaqreebCustomer>
                loading={listQuery.isLoading}
                empty="No customers"
                rowKey={(r) => r.id}
                rows={filtered}
                columns={[
                  {
                    key: "name",
                    header: "Name",
                    render: (r) => (
                      <button
                        type="button"
                        style={{
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          fontWeight: selectedId === r.id ? 700 : 500,
                          color: "var(--taq-emerald)",
                        }}
                        onClick={() => {
                          setSelectedId(r.id);
                          setEditing(false);
                        }}
                      >
                        {r.name}
                      </button>
                    ),
                  },
                  { key: "phone", header: "Phone" },
                  {
                    key: "edit",
                    header: "",
                    render: (r) =>
                      canManage ? (
                        <TaqButton variant="secondary" className="text-xs" onClick={() => loadEdit(r)}>
                          Edit
                        </TaqButton>
                      ) : (
                        "—"
                      ),
                  },
                ]}
              />
            </div>
          </TaqPanel>

          {canManage ? (
            <TaqPanel title={editing ? "Edit customer" : "New customer"}>
              <div className="taq-grid-2">
                <TaqField label="Name">
                  <TaqInput value={name} onChange={(e) => setName(e.target.value)} />
                </TaqField>
                <TaqField label="Phone">
                  <TaqInput value={phone} onChange={(e) => setPhone(e.target.value)} />
                </TaqField>
                <TaqField label="Email">
                  <TaqInput value={email} onChange={(e) => setEmail(e.target.value)} />
                </TaqField>
                <TaqField label="Preferences">
                  <TaqInput value={preferences} onChange={(e) => setPreferences(e.target.value)} placeholder="Vegan menu, décor notes…" />
                </TaqField>
                <TaqField label="Notes">
                  <TaqInput value={notes} onChange={(e) => setNotes(e.target.value)} />
                </TaqField>
              </div>
              <div style={{ marginTop: "0.75rem", display: "flex", gap: "0.5rem" }}>
                {editing ? (
                  <>
                    <TaqButton disabled={!selectedId || !name.trim() || updateMutation.isPending} onClick={() => updateMutation.mutate()}>
                      Save
                    </TaqButton>
                    <TaqButton variant="secondary" onClick={cancelEdit}>
                      Cancel
                    </TaqButton>
                  </>
                ) : (
                  <TaqButton disabled={!name.trim() || createMutation.isPending} onClick={() => createMutation.mutate()}>
                    Save customer
                  </TaqButton>
                )}
              </div>
            </TaqPanel>
          ) : null}
        </MotionColumn>

        <TaqPanel title="Customer detail">
          {!selected ? (
            <p style={{ color: "var(--taq-muted)", fontSize: "0.875rem" }}>Select a customer from the directory.</p>
          ) : (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", flexWrap: "wrap", gap: "0.5rem" }}>
                <div>
                  <h3 className="taq-panel-title" style={{ margin: 0 }}>
                    {selected.name}
                  </h3>
                  <p style={{ fontSize: "0.8rem", color: "var(--taq-muted)", margin: "0.35rem 0 0" }}>
                    {selected.phone ?? "—"} · {selected.email ?? "—"}
                  </p>
                  {selected.preferences ? (
                    <p style={{ fontSize: "0.8rem", marginTop: "0.5rem", color: "var(--taq-muted)" }}>
                      Preferences: {selected.preferences}
                    </p>
                  ) : null}
                  {selected.notes ? <p style={{ fontSize: "0.8rem", marginTop: "0.5rem" }}>{selected.notes}</p> : null}
                </div>
                {canManage ? (
                  <span style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                    <TaqButton variant="secondary" className="text-xs" onClick={() => loadEdit(selected)}>
                      Edit
                    </TaqButton>
                    {deleteTarget === selected.id ? (
                      <>
                        <TaqButton variant="ghost" className="text-xs" onClick={() => setDeleteTarget(null)}>
                          No
                        </TaqButton>
                        <TaqButton variant="primary" className="text-xs" disabled={deleteMutation.isPending} onClick={() => deleteMutation.mutate(selected.id)}>
                          Confirm delete
                        </TaqButton>
                      </>
                    ) : (
                      <TaqButton variant="ghost" className="text-xs" onClick={() => setDeleteTarget(selected.id)}>
                        Delete
                      </TaqButton>
                    )}
                  </span>
                ) : null}
              </div>

              <h4 className="taq-kpi-label" style={{ marginTop: "1rem" }}>
                Booking history
              </h4>
              {customerBookings.length === 0 ? (
                <p style={{ fontSize: "0.8rem", color: "var(--taq-muted)" }}>No bookings yet.</p>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0, fontSize: "0.8rem" }}>
                  {customerBookings.map((b) => (
                    <li key={b.id} style={{ padding: "0.35rem 0", borderBottom: "1px solid var(--taq-line)" }}>
                      {b.title} · {b.startsAt?.slice(0, 10)} <TaqBadge status={b.status} />
                    </li>
                  ))}
                </ul>
              )}

              <h4 className="taq-kpi-label" style={{ marginTop: "1rem" }}>
                Communications
              </h4>
              {canManage ? (
                <div style={{ display: "grid", gap: "0.5rem", marginBottom: "0.75rem" }}>
                  <TaqField label="Channel">
                    <TaqSelect value={commChannel} onChange={(e) => setCommChannel(e.target.value)}>
                      <option value="note">Note</option>
                      <option value="phone">Phone</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="sms">SMS</option>
                      <option value="email">Email</option>
                    </TaqSelect>
                  </TaqField>
                  <TaqField label="Message / summary">
                    <TaqInput value={commSummary} onChange={(e) => setCommSummary(e.target.value)} />
                  </TaqField>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
                    <TaqButton disabled={commMutation.isPending} onClick={() => commMutation.mutate({ channel: commChannel, summary: commSummary.trim() })}>
                      Log
                    </TaqButton>
                    <TaqButton variant="secondary" disabled={commMutation.isPending} onClick={quickWhatsApp}>
                      Quick WhatsApp
                    </TaqButton>
                    <TaqButton variant="secondary" disabled={commMutation.isPending} onClick={quickSms}>
                      Quick SMS note
                    </TaqButton>
                  </div>
                </div>
              ) : null}
              <div className="taq-timeline">
                {(commQuery.data ?? []).map((row) => (
                  <div key={String(row.id)} className="taq-timeline-item">
                    <TaqBadge status={String(row.channel ?? "note")} tone="gold" />
                    <p style={{ margin: "0.25rem 0", fontSize: "0.85rem" }}>{String(row.summary ?? "")}</p>
                    {row.createdAt ? (
                      <span style={{ fontSize: "0.7rem", color: "var(--taq-muted)" }}>
                        {String(row.createdAt).slice(0, 19).replace("T", " ")}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            </>
          )}
        </TaqPanel>
      </div>
    </TaqPageShell>
  );
}

function MotionColumn({ children }: { children: ReactNode }): JSX.Element {
  return (
    <div className="taq-animate-slide" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      {children}
    </div>
  );
}