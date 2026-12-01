import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { createTaqreebHallApi, fetchTaqreebHalls, formatPkr, sendTaqreebNotificationApi } from "../api/client";
import { useInvalidateTaqreeb, useTaqreebAccess } from "../hooks/useTaqreeb";
import {
  EmbButton,
  EmbDataTable,
  EmbField,
  EmbInput,
  EmbPageShell,
  EmbPanel,
  EmbSelect,
  EmbStatusBadge,
} from "../../embroidery/ui/EmbUi";

export function TaqreebSettingsPage(): JSX.Element {
  const { branchId, canManage } = useTaqreebAccess();
  const invalidate = useInvalidateTaqreeb();
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("200");
  const [rate, setRate] = useState("0");
  const [notes, setNotes] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [notifyTemplate, setNotifyTemplate] = useState("booking_confirmation");
  const [notifyChannel, setNotifyChannel] = useState("whatsapp");
  const [notifyRecipient, setNotifyRecipient] = useState("");

  const NOTIFICATION_TEMPLATES = [
    "booking_confirmation",
    "payment_reminder",
    "payment_received",
    "event_reminder",
    "admin_new_booking",
    "admin_cancel",
    "admin_payment",
  ] as const;

  const hallsQuery = useQuery({
    queryKey: ["taqreeb", "halls", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebHalls(branchId),
  });

  const notifyMutation = useMutation({
    mutationFn: () =>
      sendTaqreebNotificationApi({
        templateKey: notifyTemplate,
        channel: notifyChannel,
        recipient: notifyRecipient.trim() || null,
      }),
    onSuccess: () => {
      setNotice("Notification queued (provider is env-configured)");
      setNotifyRecipient("");
    },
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

  return (
    <EmbPageShell
      title="Hall settings"
      subtitle="Halls, capacities, rates, and outbound notifications."
      error={
        (hallsQuery.error instanceof Error ? hallsQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null) ??
        (notifyMutation.error instanceof Error ? notifyMutation.error.message : null)
      }
    >
      {notice ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      {canManage ? (
        <EmbPanel title="Add hall">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <EmbField label="Hall name">
              <EmbInput value={name} onChange={(e) => setName(e.target.value)} />
            </EmbField>
            <EmbField label="Capacity">
              <EmbInput type="number" min={0} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
            </EmbField>
            <EmbField label="Rate PKR">
              <EmbInput type="number" min={0} value={rate} onChange={(e) => setRate(e.target.value)} />
            </EmbField>
            <EmbField label="Notes">
              <EmbInput value={notes} onChange={(e) => setNotes(e.target.value)} />
            </EmbField>
          </div>
          <div className="mt-3">
            <EmbButton disabled={!branchId || !name.trim() || createMutation.isPending} onClick={() => createMutation.mutate()}>
              Save hall
            </EmbButton>
          </div>
        </EmbPanel>
      ) : null}

      {canManage ? (
        <EmbPanel title="Notifications">
          <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
            SMS and WhatsApp delivery uses provider credentials configured on the server (environment variables). Sends
            are recorded in Taqreeb notification history.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <EmbField label="Template">
              <EmbSelect value={notifyTemplate} onChange={(e) => setNotifyTemplate(e.target.value)}>
                {NOTIFICATION_TEMPLATES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace(/_/g, " ")}
                  </option>
                ))}
              </EmbSelect>
            </EmbField>
            <EmbField label="Channel">
              <EmbSelect value={notifyChannel} onChange={(e) => setNotifyChannel(e.target.value)}>
                <option value="whatsapp">WhatsApp</option>
                <option value="sms">SMS</option>
              </EmbSelect>
            </EmbField>
            <EmbField label="Recipient (phone)">
              <EmbInput
                value={notifyRecipient}
                onChange={(e) => setNotifyRecipient(e.target.value)}
                placeholder="+92…"
              />
            </EmbField>
          </div>
          <div className="mt-3">
            <EmbButton disabled={notifyMutation.isPending} onClick={() => notifyMutation.mutate()}>
              {notifyMutation.isPending ? "Sending…" : "Send notification"}
            </EmbButton>
          </div>
        </EmbPanel>
      ) : null}

      <EmbPanel title="Halls">
        <EmbDataTable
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
              render: (r) => <EmbStatusBadge status={r.active ? "active" : "inactive"} />,
            },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}