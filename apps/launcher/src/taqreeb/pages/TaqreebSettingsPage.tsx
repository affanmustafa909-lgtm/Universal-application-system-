import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  createTaqreebHallApi,
  deleteTaqreebHallApi,
  fetchTaqreebHalls,
  fetchTaqreebNotifications,
  formatPkr,
  scheduleTaqreebRemindersApi,
  sendTaqreebNotificationApi,
  updateTaqreebHallApi,
  type TaqreebHall,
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
  TaqTabs,
} from "../ui/TaqUi";

type SettingsTab = "halls" | "notifications";

const NOTIFICATION_TEMPLATES = [
  "booking_confirmation",
  "payment_reminder",
  "payment_received",
  "event_reminder",
  "admin_new_booking",
  "admin_cancel",
  "admin_payment",
] as const;

export function TaqreebSettingsPage(): JSX.Element {
  const { branchId, canManage } = useTaqreebAccess();
  const invalidate = useInvalidateTaqreeb();
  const [tab, setTab] = useState<SettingsTab>("halls");
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("200");
  const [rate, setRate] = useState("0");
  const [notes, setNotes] = useState("");
  const [editingHallId, setEditingHallId] = useState<string | null>(null);
  const [editActive, setEditActive] = useState(true);
  const [deleteHallTarget, setDeleteHallTarget] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [notifyTemplate, setNotifyTemplate] = useState("booking_confirmation");
  const [notifyChannel, setNotifyChannel] = useState("whatsapp");
  const [notifyRecipient, setNotifyRecipient] = useState("");

  const hallsQuery = useQuery({
    queryKey: ["taqreeb", "halls", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebHalls(branchId),
  });

  const notificationsQuery = useQuery({
    queryKey: ["taqreeb", "notifications", branchId],
    enabled: Boolean(branchId) && tab === "notifications",
    queryFn: () => fetchTaqreebNotifications({ branchId, limit: "30" }),
    retry: false,
  });

  const notifyMutation = useMutation({
    mutationFn: () =>
      sendTaqreebNotificationApi({
        templateKey: notifyTemplate,
        channel: notifyChannel,
        recipient: notifyRecipient.trim() || null,
      }),
    onSuccess: () => {
      setNotice("Notification queued");
      setNotifyRecipient("");
      invalidate(["notifications"]);
    },
  });

  const scheduleMutation = useMutation({
    mutationFn: () => scheduleTaqreebRemindersApi({ branchId }),
    onSuccess: () => setNotice("Reminder schedule requested"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createTaqreebHallApi({
        branchId,
        name: name.trim(),
        capacity: Math.max(0, Number(capacity) || 0),
        ratePkr: Math.max(0, Number(rate) || 0),
        notes: notes.trim() || null,
        active: true,
      }),
    onSuccess: () => {
      invalidate(["halls", "dashboard"]);
      setName("");
      setNotice("Hall saved");
    },
  });

  const toggleHallMutation = useMutation({
    mutationFn: (row: { id: string; active: boolean }) => updateTaqreebHallApi(row.id, { active: !row.active }),
    onSuccess: () => invalidate(["halls", "dashboard"]),
  });

  const updateHallMutation = useMutation({
    mutationFn: () =>
      updateTaqreebHallApi(editingHallId!, {
        name: name.trim(),
        capacity: Math.max(0, Number(capacity) || 0),
        ratePkr: Math.max(0, Number(rate) || 0),
        notes: notes.trim() || null,
        active: editActive,
      }),
    onSuccess: () => {
      invalidate(["halls", "dashboard"]);
      setEditingHallId(null);
      setName("");
      setCapacity("200");
      setRate("0");
      setNotes("");
      setNotice("Hall updated");
    },
  });

  const deleteHallMutation = useMutation({
    mutationFn: (id: string) => deleteTaqreebHallApi(id),
    onSuccess: () => {
      invalidate(["halls", "dashboard"]);
      setDeleteHallTarget(null);
      setEditingHallId(null);
      setNotice("Hall removed");
    },
  });

  function loadHallEdit(h: TaqreebHall): void {
    setEditingHallId(h.id);
    setName(h.name);
    setCapacity(String(h.capacity));
    setRate(String(Number(h.ratePkr) || 0));
    setNotes(h.notes ?? "");
    setEditActive(h.active);
  }

  function cancelHallEdit(): void {
    setEditingHallId(null);
    setName("");
    setCapacity("200");
    setRate("0");
    setNotes("");
  }

  const tabs: { id: SettingsTab; label: string }[] = [
    { id: "halls", label: "Halls" },
    { id: "notifications", label: "Notifications" },
  ];

  const notifError =
    notificationsQuery.error instanceof Error && !notificationsQuery.error.message.includes("404")
      ? notificationsQuery.error.message
      : null;

  return (
    <TaqPageShell
      title="Settings"
      subtitle="Hall inventory, rates, templates, and reminder scheduling."
      error={
        (hallsQuery.error instanceof Error ? hallsQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null) ??
        (notifyMutation.error instanceof Error ? notifyMutation.error.message : null) ??
        notifError
      }
    >
      {notice ? <TaqNotice>{notice}</TaqNotice> : null}

      <TaqTabs tabs={tabs} active={tab} onChange={setTab} />

      {tab === "halls" ? (
        <>
          {canManage ? (
            <TaqPanel title={editingHallId ? "Edit hall" : "Create hall"}>
              <div className="taq-grid-2">
                <TaqField label="Hall name">
                  <TaqInput value={name} onChange={(e) => setName(e.target.value)} />
                </TaqField>
                <TaqField label="Capacity">
                  <TaqInput type="number" min={0} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
                </TaqField>
                <TaqField label="Rate PKR">
                  <TaqInput type="number" min={0} value={rate} onChange={(e) => setRate(e.target.value)} />
                </TaqField>
                <TaqField label="Notes">
                  <TaqInput value={notes} onChange={(e) => setNotes(e.target.value)} />
                </TaqField>
                {editingHallId ? (
                  <TaqField label="Active">
                    <TaqSelect value={editActive ? "1" : "0"} onChange={(e) => setEditActive(e.target.value === "1")}>
                      <option value="1">Active</option>
                      <option value="0">Inactive</option>
                    </TaqSelect>
                  </TaqField>
                ) : null}
              </div>
              <div style={{ marginTop: "0.75rem", display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                {editingHallId ? (
                  <>
                    <TaqButton disabled={!name.trim() || updateHallMutation.isPending} onClick={() => updateHallMutation.mutate()}>
                      Save changes
                    </TaqButton>
                    <TaqButton variant="secondary" onClick={cancelHallEdit}>
                      Cancel
                    </TaqButton>
                  </>
                ) : (
                  <TaqButton disabled={!branchId || !name.trim() || createMutation.isPending} onClick={() => createMutation.mutate()}>
                    Save hall
                  </TaqButton>
                )}
              </div>
            </TaqPanel>
          ) : null}

          <TaqPanel title="Halls">
            <TaqTable
              loading={hallsQuery.isLoading}
              empty="No halls configured"
              rowKey={(r) => r.id}
              rows={hallsQuery.data ?? []}
              columns={[
                { key: "name", header: "Name" },
                { key: "capacity", header: "Capacity" },
                { key: "ratePkr", header: "Rate", render: (r) => formatPkr(r.ratePkr) },
                {
                  key: "active",
                  header: "Status",
                  render: (r) => <TaqBadge status={r.active ? "active" : "inactive"} tone={r.active ? "success" : "neutral"} />,
                },
                {
                  key: "actions",
                  header: "",
                  render: (r) =>
                    canManage ? (
                      <span style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
                        <TaqButton variant="secondary" className="text-xs" onClick={() => loadHallEdit(r)}>
                          Edit
                        </TaqButton>
                        <TaqButton variant="ghost" className="text-xs" disabled={toggleHallMutation.isPending} onClick={() => toggleHallMutation.mutate({ id: r.id, active: r.active })}>
                          {r.active ? "Deactivate" : "Activate"}
                        </TaqButton>
                        {deleteHallTarget === r.id ? (
                          <>
                            <TaqButton variant="ghost" className="text-xs" onClick={() => setDeleteHallTarget(null)}>
                              No
                            </TaqButton>
                            <TaqButton variant="primary" className="text-xs" disabled={deleteHallMutation.isPending} onClick={() => deleteHallMutation.mutate(r.id)}>
                              Confirm delete
                            </TaqButton>
                          </>
                        ) : (
                          <TaqButton variant="ghost" className="text-xs" onClick={() => setDeleteHallTarget(r.id)}>
                            Delete
                          </TaqButton>
                        )}
                      </span>
                    ) : (
                      "—"
                    ),
                },
              ]}
            />
          </TaqPanel>
        </>
      ) : null}

      {tab === "notifications" && canManage ? (
        <>
          <TaqPanel title="Send template">
            <p style={{ fontSize: "0.85rem", color: "var(--taq-muted)", marginTop: 0 }}>
              SMS and WhatsApp use server-configured providers. Sends are logged when the API supports history.
            </p>
            <div className="taq-grid-2">
              <TaqField label="Template">
                <TaqSelect value={notifyTemplate} onChange={(e) => setNotifyTemplate(e.target.value)}>
                  {NOTIFICATION_TEMPLATES.map((t) => (
                    <option key={t} value={t}>
                      {t.replace(/_/g, " ")}
                    </option>
                  ))}
                </TaqSelect>
              </TaqField>
              <TaqField label="Channel">
                <TaqSelect value={notifyChannel} onChange={(e) => setNotifyChannel(e.target.value)}>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="sms">SMS</option>
                </TaqSelect>
              </TaqField>
              <TaqField label="Recipient">
                <TaqInput value={notifyRecipient} onChange={(e) => setNotifyRecipient(e.target.value)} placeholder="+92…" />
              </TaqField>
            </div>
            <div style={{ marginTop: "0.75rem", display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              <TaqButton disabled={notifyMutation.isPending} onClick={() => notifyMutation.mutate()}>
                Send notification
              </TaqButton>
              <TaqButton variant="gold" disabled={scheduleMutation.isPending} onClick={() => scheduleMutation.mutate()}>
                Schedule reminders
              </TaqButton>
            </div>
          </TaqPanel>

          <TaqPanel title="Recent notifications">
            {notificationsQuery.isError ? (
              <p style={{ fontSize: "0.85rem", color: "var(--taq-muted)" }}>History unavailable from API — sends still work.</p>
            ) : (
              <TaqTable
                loading={notificationsQuery.isLoading}
                empty="No notifications logged"
                rowKey={(r) => r.id}
                rows={notificationsQuery.data ?? []}
                columns={[
                  { key: "templateKey", header: "Template" },
                  { key: "channel", header: "Channel" },
                  { key: "status", header: "Status", render: (r) => <TaqBadge status={r.status} /> },
                  {
                    key: "createdAt",
                    header: "Sent",
                    render: (r) => (r.createdAt ? r.createdAt.slice(0, 19).replace("T", " ") : "—"),
                  },
                ]}
              />
            )}
          </TaqPanel>
        </>
      ) : null}
    </TaqPageShell>
  );
}