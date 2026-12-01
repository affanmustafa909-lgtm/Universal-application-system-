import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { taqreebBookingStatuses } from "@platform/contracts";
import {
  createTaqreebBookingApi,
  fetchTaqreebBookings,
  fetchTaqreebCustomers,
  fetchTaqreebHalls,
  formatPkr,
  updateTaqreebBookingApi,
  type TaqreebBooking,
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

function formatConflict(err: unknown): string {
  if (!(err instanceof Error)) return "Could not save booking.";
  const m = err.message.toLowerCase();
  if (m.includes("conflict") || m.includes("overlap") || m.includes("slot")) {
    return "This hall is already reserved for the chosen time. Pick another slot or hall.";
  }
  return err.message;
}

export function TaqreebBookingsPage(): JSX.Element {
  const { branchId, canManage } = useTaqreebAccess();
  const invalidate = useInvalidateTaqreeb();
  const [searchParams] = useSearchParams();
  const prefillStart = searchParams.get("start") ?? "";
  const prefillEnd = searchParams.get("end") ?? "";

  const [filterStatus, setFilterStatus] = useState("");
  const [filterHall, setFilterHall] = useState("");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");
  const [search, setSearch] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(Boolean(prefillStart));
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<string | null>(null);

  const [hallId, setHallId] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState(prefillStart ? prefillStart.slice(0, 16) : "");
  const [endsAt, setEndsAt] = useState(prefillEnd ? prefillEnd.slice(0, 16) : "");
  const [guestCount, setGuestCount] = useState("100");
  const [packageName, setPackageName] = useState("");
  const [packageAmount, setPackageAmount] = useState("0");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<string>("inquiry");
  const [notice, setNotice] = useState<string | null>(null);

  const [editId, setEditId] = useState<string | null>(null);
  const [editHallId, setEditHallId] = useState("");
  const [editCustomerId, setEditCustomerId] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editStartsAt, setEditStartsAt] = useState("");
  const [editEndsAt, setEditEndsAt] = useState("");
  const [editGuestCount, setEditGuestCount] = useState("0");
  const [editPackageName, setEditPackageName] = useState("");
  const [editPackageAmount, setEditPackageAmount] = useState("0");
  const [editNotes, setEditNotes] = useState("");
  const [editStatus, setEditStatus] = useState("inquiry");

  const listQuery = useQuery({
    queryKey: ["taqreeb", "bookings", branchId, filterStatus, filterHall, filterFrom, filterTo],
    enabled: Boolean(branchId),
    queryFn: () =>
      fetchTaqreebBookings({
        branchId,
        status: filterStatus || undefined,
        hallId: filterHall || undefined,
        from: filterFrom ? new Date(filterFrom).toISOString() : undefined,
        to: filterTo ? new Date(filterTo).toISOString() : undefined,
      }),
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

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
  const all = listQuery.data ?? [];
    if (!q) return all;
    return all.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        (b.customerName ?? "").toLowerCase().includes(q),
    );
  }, [listQuery.data, search]);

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
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      invalidate(["bookings", "dashboard"]);
      setTitle("");
      setNotes("");
      setNotice("Booking saved");
      setDrawerOpen(false);
    },
  });

  const statusMutation = useMutation({
    mutationFn: (row: { id: string; status: string }) =>
      updateTaqreebBookingApi(row.id, { status: row.status as (typeof taqreebBookingStatuses)[number] }),
    onSuccess: () => {
      invalidate(["bookings", "dashboard"]);
      setCancelTarget(null);
    },
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      updateTaqreebBookingApi(editId!, {
        hallId: editHallId,
        customerId: editCustomerId,
        title: editTitle.trim(),
        startsAt: new Date(editStartsAt).toISOString(),
        endsAt: new Date(editEndsAt).toISOString(),
        guestCount: Math.max(0, Number(editGuestCount) || 0),
        packageName: editPackageName.trim() || null,
        packageAmountPkr: Math.max(0, Number(editPackageAmount) || 0),
        status: editStatus as (typeof taqreebBookingStatuses)[number],
        notes: editNotes.trim() || null,
      }),
    onSuccess: () => {
      invalidate(["bookings", "dashboard"]);
      setNotice("Booking updated");
      setEditId(null);
      setExpandedId(null);
    },
  });

  function loadBookingEdit(b: TaqreebBooking): void {
    setEditId(b.id);
    setEditHallId(b.hallId);
    setEditCustomerId(b.customerId);
    setEditTitle(b.title);
    setEditStartsAt(b.startsAt?.slice(0, 16) ?? "");
    setEditEndsAt(b.endsAt?.slice(0, 16) ?? "");
    setEditGuestCount(String(b.guestCount));
    setEditPackageName(b.packageName ?? "");
    setEditPackageAmount(String(Number(b.packageAmountPkr) || 0));
    setEditNotes(b.notes ?? "");
    setEditStatus(b.status);
  }

  function cancelBookingEdit(): void {
    setEditId(null);
  }

  const err =
    (listQuery.error instanceof Error ? listQuery.error.message : null) ??
    (createMutation.error ? formatConflict(createMutation.error) : null) ??
    (statusMutation.error ? formatConflict(statusMutation.error) : null) ??
    (updateMutation.error ? formatConflict(updateMutation.error) : null);

  return (
    <TaqPageShell
      title="Bookings"
      subtitle="Filter, confirm, and manage hall reservations with conflict-aware saves."
      error={err}
      actions={
        canManage ? (
          <TaqButton variant="gold" onClick={() => setDrawerOpen((v) => !v)}>
            {drawerOpen ? "Close form" : "New booking"}
          </TaqButton>
        ) : undefined
      }
    >
      {notice ? <TaqNotice>{notice}</TaqNotice> : null}

      <TaqPanel title="Filters">
        <div className="taq-grid-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(9rem, 1fr))" }}>
          <TaqField label="Search">
            <TaqInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Title or customer" />
          </TaqField>
          <TaqField label="Status">
            <TaqSelect value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="">All</option>
              {taqreebBookingStatuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </TaqSelect>
          </TaqField>
          <TaqField label="Hall">
            <TaqSelect value={filterHall} onChange={(e) => setFilterHall(e.target.value)}>
              <option value="">All halls</option>
              {(hallsQuery.data ?? []).map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </TaqSelect>
          </TaqField>
          <TaqField label="From">
            <TaqInput type="date" value={filterFrom} onChange={(e) => setFilterFrom(e.target.value)} />
          </TaqField>
          <TaqField label="To">
            <TaqInput type="date" value={filterTo} onChange={(e) => setFilterTo(e.target.value)} />
          </TaqField>
        </div>
      </TaqPanel>

      <div className={drawerOpen && canManage ? "taq-layout-split" : ""}>
        <TaqPanel title="All bookings">
          <TaqTable<TaqreebBooking>
            loading={listQuery.isLoading}
            empty="No bookings match filters"
            rowKey={(r) => r.id}
            rows={rows}
            expandedRowKey={expandedId}
            renderExpanded={(r) =>
              canManage && editId === r.id ? (
                <div style={{ display: "grid", gap: "0.65rem", maxWidth: "36rem" }}>
                  <TaqField label="Hall">
                    <TaqSelect value={editHallId} onChange={(e) => setEditHallId(e.target.value)}>
                      {(hallsQuery.data ?? []).map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name}
                        </option>
                      ))}
                    </TaqSelect>
                  </TaqField>
                  <TaqField label="Customer">
                    <TaqSelect value={editCustomerId} onChange={(e) => setEditCustomerId(e.target.value)}>
                      {(customersQuery.data ?? []).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </TaqSelect>
                  </TaqField>
                  <TaqField label="Event title">
                    <TaqInput value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                  </TaqField>
                  <div className="taq-grid-2">
                    <TaqField label="Starts">
                      <TaqInput type="datetime-local" value={editStartsAt} onChange={(e) => setEditStartsAt(e.target.value)} />
                    </TaqField>
                    <TaqField label="Ends">
                      <TaqInput type="datetime-local" value={editEndsAt} onChange={(e) => setEditEndsAt(e.target.value)} />
                    </TaqField>
                  </div>
                  <TaqField label="Guests">
                    <TaqInput type="number" min={0} value={editGuestCount} onChange={(e) => setEditGuestCount(e.target.value)} />
                  </TaqField>
                  <div className="taq-grid-2">
                    <TaqField label="Package name">
                      <TaqInput value={editPackageName} onChange={(e) => setEditPackageName(e.target.value)} />
                    </TaqField>
                    <TaqField label="Package PKR">
                      <TaqInput type="number" min={0} value={editPackageAmount} onChange={(e) => setEditPackageAmount(e.target.value)} />
                    </TaqField>
                  </div>
                  <TaqField label="Status">
                    <TaqSelect value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                      {taqreebBookingStatuses.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </TaqSelect>
                  </TaqField>
                  <TaqField label="Notes">
                    <TaqInput value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
                  </TaqField>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <TaqButton
                      disabled={
                        !editHallId ||
                        !editCustomerId ||
                        !editTitle.trim() ||
                        !editStartsAt ||
                        !editEndsAt ||
                        updateMutation.isPending
                      }
                      onClick={() => {
                        setNotice(null);
                        updateMutation.mutate();
                      }}
                    >
                      Save
                    </TaqButton>
                    <TaqButton variant="secondary" onClick={cancelBookingEdit}>
                      Cancel
                    </TaqButton>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: "0.8rem", display: "grid", gap: "0.35rem" }}>
                  <div>
                    <strong>Package:</strong> {r.packageName ?? "—"} · {formatPkr(r.packageAmountPkr)}
                  </div>
                  <div>
                    <strong>Guests:</strong> {r.guestCount}
                  </div>
                  <div>
                    <strong>Notes:</strong> {r.notes ?? "—"}
                  </div>
                  <div>
                    <strong>Window:</strong> {r.startsAt?.replace("T", " ")} → {r.endsAt?.replace("T", " ")}
                  </div>
                  {canManage ? (
                    <TaqButton variant="secondary" className="text-xs" style={{ justifySelf: "start" }} onClick={() => loadBookingEdit(r)}>
                      Edit booking
                    </TaqButton>
                  ) : null}
                </div>
              )
            }
            columns={[
              {
                key: "expand",
                header: "",
                render: (r) => (
                  <TaqButton
                    variant="ghost"
                    className="text-xs"
                    onClick={() => {
                      const next = expandedId === r.id ? null : r.id;
                      setExpandedId(next);
                      if (!next || next !== r.id) setEditId(null);
                    }}
                  >
                    {expandedId === r.id ? "−" : "+"}
                  </TaqButton>
                ),
              },
              { key: "title", header: "Event" },
              { key: "hallName", header: "Hall", render: (r) => r.hallName ?? "—" },
              { key: "customerName", header: "Customer", render: (r) => r.customerName ?? "—" },
              { key: "startsAt", header: "Start", render: (r) => r.startsAt?.slice(0, 16).replace("T", " ") },
              {
                key: "status",
                header: "Status",
                render: (r) =>
                  canManage ? (
                    <TaqSelect
                      style={{ maxWidth: "9rem", fontSize: "0.75rem" }}
                      value={r.status}
                      onChange={(e) => statusMutation.mutate({ id: r.id, status: e.target.value })}
                    >
                      {taqreebBookingStatuses.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </TaqSelect>
                  ) : (
                    <TaqBadge status={r.status} />
                  ),
              },
              {
                key: "edit",
                header: "",
                render: (r) =>
                  canManage ? (
                    <TaqButton
                      variant="secondary"
                      className="text-xs"
                      onClick={() => {
                        setExpandedId(r.id);
                        loadBookingEdit(r);
                      }}
                    >
                      Edit
                    </TaqButton>
                  ) : (
                    "—"
                  ),
              },
              {
                key: "actions",
                header: "",
                render: (r) =>
                  canManage && r.status !== "cancelled" ? (
                    cancelTarget === r.id ? (
                      <span style={{ display: "flex", gap: "0.35rem" }}>
                        <TaqButton variant="secondary" className="text-xs" onClick={() => setCancelTarget(null)}>
                          No
                        </TaqButton>
                        <TaqButton
                          variant="primary"
                          className="text-xs"
                          disabled={statusMutation.isPending}
                          onClick={() => statusMutation.mutate({ id: r.id, status: "cancelled" })}
                        >
                          Confirm cancel
                        </TaqButton>
                      </span>
                    ) : (
                      <TaqButton variant="ghost" className="text-xs" onClick={() => setCancelTarget(r.id)}>
                        Cancel
                      </TaqButton>
                    )
                  ) : (
                    "—"
                  ),
              },
            ]}
          />
        </TaqPanel>

        {drawerOpen && canManage ? (
          <div className="taq-drawer">
            <TaqPanel title="Create booking" bodyClassName="taq-panel-body">
              <div style={{ display: "grid", gap: "0.75rem" }}>
                <TaqField label="Hall">
                  <TaqSelect value={hallId} onChange={(e) => setHallId(e.target.value)}>
                    <option value="">Select hall</option>
                    {(hallsQuery.data ?? []).map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                  </TaqSelect>
                </TaqField>
                <TaqField label="Customer">
                  <TaqSelect value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                    <option value="">Select customer</option>
                    {(customersQuery.data ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </TaqSelect>
                </TaqField>
                <TaqField label="Event title">
                  <TaqInput value={title} onChange={(e) => setTitle(e.target.value)} />
                </TaqField>
                <TaqField label="Starts">
                  <TaqInput type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
                </TaqField>
                <TaqField label="Ends">
                  <TaqInput type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
                </TaqField>
                <TaqField label="Guests">
                  <TaqInput type="number" min={0} value={guestCount} onChange={(e) => setGuestCount(e.target.value)} />
                </TaqField>
                <TaqField label="Package name">
                  <TaqInput value={packageName} onChange={(e) => setPackageName(e.target.value)} placeholder="Gold wedding" />
                </TaqField>
                <TaqField label="Package PKR">
                  <TaqInput type="number" min={0} value={packageAmount} onChange={(e) => setPackageAmount(e.target.value)} />
                </TaqField>
                <TaqField label="Notes">
                  <TaqInput value={notes} onChange={(e) => setNotes(e.target.value)} />
                </TaqField>
                <TaqField label="Status">
                  <TaqSelect value={status} onChange={(e) => setStatus(e.target.value)}>
                    {taqreebBookingStatuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </TaqSelect>
                </TaqField>
                <TaqButton
                  disabled={
                    !branchId || !hallId || !customerId || !title.trim() || !startsAt || !endsAt || createMutation.isPending
                  }
                  onClick={() => {
                    setNotice(null);
                    createMutation.mutate();
                  }}
                >
                  Save booking
                </TaqButton>
              </div>
            </TaqPanel>
          </div>
        ) : null}
      </div>
    </TaqPageShell>
  );
}