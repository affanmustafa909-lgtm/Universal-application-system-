import { Button } from "@platform/ui";
import type { ReservationStatus, StaffReservation } from "@platform/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { usePopsStore } from "../../../stores/popsStore";
import { fetchBranchFloor } from "../../api/tables";
import {
  fetchStaffReservations,
  updateStaffReservation,
} from "../../api/reservations";
import { ModuleToolbar } from "../../ui/ModuleToolbar";
import { Badge } from "../../ui/Badge";

const STATUS_FILTERS: Array<ReservationStatus | "all"> = [
  "all",
  "pending",
  "contacted",
  "confirmed",
  "checked_in",
  "seated",
  "completed",
  "cancelled",
  "rejected",
  "no_show",
];

export function ReservationsPage(): JSX.Element {
  const branch = usePopsStore((s) => s.branch);
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<ReservationStatus | "all">("pending");
  const [error, setError] = useState<string | null>(null);
  const [tablePick, setTablePick] = useState<Record<string, string>>({});
  const [rescheduleAt, setRescheduleAt] = useState<Record<string, string>>({});

  const listQuery = useQuery({
    queryKey: ["reservations", branch?.code, statusFilter],
    enabled: Boolean(branch?.code),
    queryFn: () =>
      fetchStaffReservations(
        branch!.code,
        statusFilter === "all" ? undefined : statusFilter,
      ),
    refetchInterval: 10_000,
  });

  const tablesQuery = useQuery({
    queryKey: ["tables", branch?.code],
    enabled: Boolean(branch?.code),
    queryFn: () => fetchBranchFloor(branch!.code),
  });

  const flatTables = useMemo(() => {
    return (tablesQuery.data?.tables ?? []).map((t) => ({
      id: t.id,
      tableNumber: t.tableNumber,
      seats: t.seats,
    }));
  }, [tablesQuery.data]);

  const mutate = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: Parameters<typeof updateStaffReservation>[1];
    }) => updateStaffReservation(id, body),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["reservations"] });
    },
    onError: (err: Error) => setError(err.message),
  });

  function rescheduleIso(rowId: string): string | undefined {
    const raw = rescheduleAt[rowId];
    if (!raw?.trim()) return undefined;
    const d = new Date(raw);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  }

  function act(row: StaffReservation, status: ReservationStatus, extra?: { seatAndOpenOrder?: boolean }) {
    const tableId = tablePick[row.id] || row.tableId || undefined;
    mutate.mutate({
      id: row.id,
      body: {
        status,
        tableId: tableId || null,
        preferredAt: rescheduleIso(row.id),
        seatAndOpenOrder: extra?.seatAndOpenOrder,
      },
    });
  }

  if (!branch?.code) {
    return <p className="text-sm text-slate-500">Select a branch to manage reservations.</p>;
  }

  return (
    <div className="space-y-4">
      <ModuleToolbar
        title="Reservations"
        subtitle="Call guests, confirm tables, check in and seat — requests stay pending until staff confirm."
      />

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            type="button"
            className={`rounded px-3 py-1 text-sm ${
              statusFilter === s ? "bg-amber-500/20 text-amber-100" : "bg-slate-800 text-slate-300"
            }`}
            onClick={() => setStatusFilter(s)}
          >
            {s}
          </button>
        ))}
      </div>

      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      {listQuery.isLoading ? <p className="text-sm text-slate-500">Loading…</p> : null}

      <div className="space-y-3">
        {(listQuery.data ?? []).map((row) => (
          <article
            key={row.id}
            className="rounded-xl border border-slate-700/80 bg-slate-900/60 p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-slate-100">{row.guestName}</h3>
                  <Badge>{row.status}</Badge>
                  <span className="text-xs text-slate-400">{row.reference}</span>
                </div>
                <p className="text-sm text-slate-400">
                  {row.guestPhone} · {row.guestCount} guests ·{" "}
                  {new Date(row.preferredAt).toLocaleString()}
                  {row.tableNumber ? ` · Table ${row.tableNumber}` : ""}
                </p>
                {row.partyNotes ? (
                  <p className="mt-1 text-sm text-slate-500">Guest: {row.partyNotes}</p>
                ) : null}
                {row.lines?.length ? (
                  <ul className="mt-2 space-y-0.5 text-sm text-amber-100/90">
                    <li className="text-xs uppercase tracking-wide text-slate-500">
                      Pre-order dishes
                    </li>
                    {row.lines.map((line, idx) => (
                      <li key={`${row.id}-${idx}`}>
                        {line.label} ×{line.qty}
                        {line.unitPrice > 0
                          ? ` · Rs ${line.unitPrice.toLocaleString("en-PK")}`
                          : ""}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-end gap-2">
              <label className="text-xs text-slate-400">
                Assign table
                <select
                  className="ml-2 rounded border border-slate-600 bg-slate-950 px-2 py-1 text-sm text-slate-100"
                  value={tablePick[row.id] ?? row.tableId ?? ""}
                  onChange={(e) =>
                    setTablePick((prev) => ({ ...prev, [row.id]: e.target.value }))
                  }
                >
                  <option value="">Select…</option>
                  {flatTables.map((t) => (
                    <option key={t.id} value={t.id}>
                      Table {t.tableNumber} ({t.seats} seats)
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-slate-400">
                Reschedule
                <input
                  type="datetime-local"
                  className="ml-2 rounded border border-slate-600 bg-slate-950 px-2 py-1 text-sm text-slate-100"
                  value={rescheduleAt[row.id] ?? ""}
                  onChange={(e) =>
                    setRescheduleAt((prev) => ({ ...prev, [row.id]: e.target.value }))
                  }
                />
              </label>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button className="h-8" variant="secondary" onClick={() => act(row, "contacted")}>
                Contacted
              </Button>
              <Button className="h-8" onClick={() => act(row, "confirmed")}>
                Confirm
              </Button>
              <Button className="h-8" variant="secondary" onClick={() => act(row, "checked_in")}>
                Check-in
              </Button>
              <Button className="h-8" onClick={() => act(row, "seated")}>
                Seat
              </Button>
              <Button
                className="h-8"
                onClick={() => act(row, "seated", { seatAndOpenOrder: true })}
              >
                Seat + open order
              </Button>
              <Button className="h-8" variant="secondary" onClick={() => act(row, "completed")}>
                Complete
              </Button>
              <Button className="h-8" variant="secondary" onClick={() => act(row, "rejected")}>
                Reject
              </Button>
              <Button className="h-8" variant="secondary" onClick={() => act(row, "cancelled")}>
                Cancel
              </Button>
              <Button className="h-8" variant="secondary" onClick={() => act(row, "no_show")}>
                No-show
              </Button>
              {rescheduleAt[row.id] ? (
                <Button
                  className="h-8"
                  variant="secondary"
                  onClick={() =>
                    mutate.mutate({
                      id: row.id,
                      body: {
                        preferredAt: rescheduleIso(row.id),
                        tableId: tablePick[row.id] || row.tableId || null,
                      },
                    })
                  }
                >
                  Save reschedule
                </Button>
              ) : null}
            </div>
          </article>
        ))}
        {!listQuery.isLoading && (listQuery.data?.length ?? 0) === 0 ? (
          <p className="text-sm text-slate-500">No reservations in this filter.</p>
        ) : null}
      </div>
    </div>
  );
}
