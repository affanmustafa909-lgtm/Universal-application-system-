import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { taqreebBookingStatuses } from "@platform/contracts";
import {
  createTaqreebBookingApi,
  fetchTaqreebBookings,
  fetchTaqreebCustomers,
  fetchTaqreebHalls,
  updateTaqreebBookingApi,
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
  EmbStatusBadge,
} from "../../embroidery/ui/EmbUi";

export function TaqreebBookingsPage(): JSX.Element {
  const { branchId, canManage } = useTaqreebAccess();
  const invalidate = useInvalidateTaqreeb();
  const [hallId, setHallId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [guestCount, setGuestCount] = useState("100");
  const [packageName, setPackageName] = useState("");
  const [packageAmount, setPackageAmount] = useState("0");
  const [status, setStatus] = useState<string>("inquiry");
  const [notice, setNotice] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ["taqreeb", "bookings", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebBookings({ branchId }),
  });
  const hallsQuery = useQuery({
    queryKey: ["taqreeb", "halls", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebHalls(branchId),
  });
  const customersQuery = useQuery({
    queryKey: ["taqreeb", "customers"],
    queryFn: () => fetchTaqreebCustomers(),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createTaqreebBookingApi({
        branchId,
        hallId,
        customerId,
        title: title.trim(),
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
        guestCount: Math.max(0, Number(guestCount) || 0),
        packageName: packageName.trim() || null,
        packageAmountPkr: Math.max(0, Number(packageAmount) || 0),
        status: status as (typeof taqreebBookingStatuses)[number],
      }),
    onSuccess: () => {
      invalidate(["bookings", "dashboard"]);
      setTitle("");
      setNotice("Booking saved");
    },
  });

  const statusMutation = useMutation({
    mutationFn: (row: { id: string; status: string }) =>
      updateTaqreebBookingApi(row.id, { status: row.status as (typeof taqreebBookingStatuses)[number] }),
    onSuccess: () => invalidate(["bookings", "dashboard"]),
  });

  return (
    <EmbPageShell
      title="Bookings"
      subtitle="Inquiries, confirmations, and hall reservations."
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

      {canManage ? (
        <EmbPanel title="Create booking">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <EmbField label="Hall">
              <EmbSelect value={hallId} onChange={(e) => setHallId(e.target.value)}>
                <option value="">Select hall</option>
                {(hallsQuery.data ?? []).map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </EmbSelect>
            </EmbField>
            <EmbField label="Customer">
              <EmbSelect value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Select customer</option>
                {(customersQuery.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.phone ? ` · ${c.phone}` : ""}
                  </option>
                ))}
              </EmbSelect>
            </EmbField>
            <EmbField label="Event title">
              <EmbInput value={title} onChange={(e) => setTitle(e.target.value)} />
            </EmbField>
            <EmbField label="Starts">
              <EmbInput type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
            </EmbField>
            <EmbField label="Ends">
              <EmbInput type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
            </EmbField>
            <EmbField label="Guests">
              <EmbInput type="number" min={0} value={guestCount} onChange={(e) => setGuestCount(e.target.value)} />
            </EmbField>
            <EmbField label="Package name">
              <EmbInput
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                placeholder="e.g. Gold wedding package"
              />
            </EmbField>
            <EmbField label="Package PKR">
              <EmbInput type="number" min={0} value={packageAmount} onChange={(e) => setPackageAmount(e.target.value)} />
            </EmbField>
            <EmbField label="Status">
              <EmbSelect value={status} onChange={(e) => setStatus(e.target.value)}>
                {taqreebBookingStatuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </EmbSelect>
            </EmbField>
          </div>
          <div className="mt-3">
            <EmbButton
              disabled={!branchId || !hallId || !customerId || !title.trim() || !startsAt || !endsAt || createMutation.isPending}
              onClick={() => {
                setNotice(null);
                createMutation.mutate();
              }}
            >
              Save booking
            </EmbButton>
          </div>
        </EmbPanel>
      ) : null}

      <EmbPanel title="All bookings">
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No bookings yet"
          rowKey={(r) => r.id}
          rows={listQuery.data ?? []}
          columns={[
            { key: "title", header: "Event" },
            { key: "hallName", header: "Hall", render: (r) => r.hallName ?? "—" },
            { key: "startsAt", header: "Start", render: (r) => r.startsAt?.slice(0, 16).replace("T", " ") },
            {
              key: "status",
              header: "Status",
              render: (r) =>
                canManage ? (
                  <EmbSelect
                    className="max-w-[9rem] py-0.5 text-xs"
                    value={r.status}
                    onChange={(e) => statusMutation.mutate({ id: r.id, status: e.target.value })}
                  >
                    {taqreebBookingStatuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </EmbSelect>
                ) : (
                  <EmbStatusBadge status={r.status} />
                ),
            },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}