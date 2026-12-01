import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  createTaqreebDayMarkApi,
  deleteTaqreebDayMarkApi,
  fetchTaqreebBookings,
  fetchTaqreebDayMarks,
  fetchTaqreebHalls,
  fetchTaqreebPayments,
  fetchTaqreebSchedule,
  formatPkr,
  type TaqreebBooking,
  type TaqreebDayMark,
  type TaqreebDayMarkKind,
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
} from "../ui/TaqUi";

type ViewMode = "week" | "month";

const MARK_KINDS: { kind: TaqreebDayMarkKind; label: string }[] = [
  { kind: "blocked", label: "Blocked" },
  { kind: "hold", label: "Hold" },
  { kind: "payment_due", label: "Pay due" },
  { kind: "paid", label: "Paid" },
];

function weekRange(anchor: string): { from: string; to: string; days: Date[]; label: string } {
  const d = anchor ? new Date(anchor + "T12:00:00") : new Date();
  const day = d.getDay();
  const start = new Date(d);
  start.setDate(d.getDate() - day);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const x = new Date(start);
    x.setDate(start.getDate() + i);
    days.push(x);
  }
  return {
    from: start.toISOString(),
    to: end.toISOString(),
    days,
    label: `${start.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${end.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`,
  };
}

function monthMatrix(anchor: string): {
  from: string;
  to: string;
  cells: Array<{ date: Date; inMonth: boolean }>;
  label: string;
} {
  const d = anchor ? new Date(anchor + "T12:00:00") : new Date();
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - first.getDay());
  const cells: Array<{ date: Date; inMonth: boolean }> = [];
  for (let i = 0; i < 42; i++) {
    const x = new Date(gridStart);
    x.setDate(gridStart.getDate() + i);
    cells.push({
      date: x,
      inMonth: x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear(),
    });
  }
  return {
    from: first.toISOString(),
    to: new Date(last.getFullYear(), last.getMonth(), last.getDate(), 23, 59, 59).toISOString(),
    cells,
    label: first.toLocaleDateString(undefined, { month: "long", year: "numeric" }),
  };
}

function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Local calendar day from ISO timestamp (avoids UTC slice mismatch). */
function bookingLocalYmd(startsAt?: string | null): string {
  if (!startsAt) return "";
  const d = new Date(startsAt);
  if (Number.isNaN(d.getTime())) return String(startsAt).slice(0, 10);
  return ymd(d);
}

function bookingsOnDay(bookings: TaqreebBooking[], day: Date): TaqreebBooking[] {
  const key = ymd(day);
  return bookings.filter((b) => bookingLocalYmd(b.startsAt) === key);
}

function marksOnDay(marks: TaqreebDayMark[], day: Date, hallId?: string): TaqreebDayMark[] {
  const key = ymd(day);
  return marks.filter(
    (m) => m.markDate.slice(0, 10) === key && (!hallId || !m.hallId || m.hallId === hallId),
  );
}

function hasOverlap(bookings: TaqreebBooking[]): boolean {
  const sorted = [...bookings].sort((a, b) => String(a.startsAt).localeCompare(String(b.startsAt)));
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].startsAt < sorted[i - 1].endsAt) return true;
  }
  return false;
}

const HOURS = Array.from({ length: 12 }, (_, i) => i + 9);

export function TaqreebCalendarPage(): JSX.Element {
  const { branchId, canManage } = useTaqreebAccess();
  const invalidate = useInvalidateTaqreeb();
  const navigate = useNavigate();
  const [view, setView] = useState<ViewMode>("month");
  const [anchor, setAnchor] = useState(() => new Date().toISOString().slice(0, 10));
  const [hallFilter, setHallFilter] = useState("");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [markKind, setMarkKind] = useState<TaqreebDayMarkKind>("blocked");
  const [markNote, setMarkNote] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const week = useMemo(() => weekRange(anchor), [anchor]);
  const month = useMemo(() => monthMatrix(anchor), [anchor]);
  const range = view === "week" ? week : month;

  const hallsQuery = useQuery({
    queryKey: ["taqreeb", "halls", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebHalls(branchId),
  });

  const scheduleQuery = useQuery({
    queryKey: ["taqreeb", "schedule", range.from, range.to, hallFilter],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebSchedule(range.from, range.to, hallFilter || undefined),
  });

  const bookingsQuery = useQuery({
    queryKey: ["taqreeb", "bookings", "calendar", branchId, range.from, range.to, hallFilter],
    enabled: Boolean(branchId),
    queryFn: () =>
      fetchTaqreebBookings({
        branchId,
        hallId: hallFilter || undefined,
        from: range.from,
        to: range.to,
      }),
  });

  const marksQuery = useQuery({
    queryKey: ["taqreeb", "day-marks", range.from, range.to, hallFilter, branchId],
    enabled: Boolean(branchId),
    retry: false,
    queryFn: async () => {
      try {
        return await fetchTaqreebDayMarks({
          from: range.from.slice(0, 10),
          to: range.to.slice(0, 10),
          hallId: hallFilter || undefined,
          branchId,
        });
      } catch {
        // API may still be deploying day-marks routes
        return [] as TaqreebDayMark[];
      }
    },
  });

  const paymentsQuery = useQuery({
    queryKey: ["taqreeb", "payments", "calendar"],
    queryFn: () => fetchTaqreebPayments(),
  });

  const markMutation = useMutation({
    mutationFn: () =>
      createTaqreebDayMarkApi({
        markDate: selectedDay!,
        kind: markKind,
        hallId: hallFilter || null,
        branchId,
        note: markNote.trim() || null,
      }),
    onSuccess: () => {
      invalidate(["day-marks"]);
      setMarkNote("");
      setNotice(`Marked ${selectedDay} as ${markKind.replace("_", " ")}`);
    },
  });

  const unmarkMutation = useMutation({
    mutationFn: (id: string) => deleteTaqreebDayMarkApi(id),
    onSuccess: () => {
      invalidate(["day-marks"]);
      setNotice("Mark removed");
    },
  });

  const rawSlots = scheduleQuery.data ?? [];
  const listBookings = bookingsQuery.data ?? [];
  const halls = hallsQuery.data ?? [];

  const allBookings = useMemo(() => {
    // Support both hall-slot responses and flat booking rows from older APIs.
    const fromSlots = rawSlots.flatMap((s) => {
      if (Array.isArray((s as { bookings?: TaqreebBooking[] }).bookings)) {
        return (s as { bookings: TaqreebBooking[] }).bookings;
      }
      if ((s as TaqreebBooking).startsAt && (s as TaqreebBooking).id) {
        return [s as unknown as TaqreebBooking];
      }
      return [] as TaqreebBooking[];
    });
    const map = new Map<string, TaqreebBooking>();
    for (const b of [...fromSlots, ...listBookings]) {
      if (b?.id) map.set(b.id, b);
    }
    const merged = [...map.values()];
    return hallFilter ? merged.filter((b) => b.hallId === hallFilter) : merged;
  }, [rawSlots, listBookings, hallFilter]);

  const slots = useMemo(() => {
    const looksLikeSlots = rawSlots.some((s) => Array.isArray((s as { bookings?: unknown }).bookings));
    if (looksLikeSlots && rawSlots.length > 0) {
      return hallFilter
        ? rawSlots.filter((s) => s.hallId === hallFilter)
        : rawSlots;
    }
    const sourceHalls = hallFilter ? halls.filter((h) => h.id === hallFilter) : halls;
    if (sourceHalls.length > 0) {
      return sourceHalls.map((h) => ({
        hallId: h.id,
        hallName: h.name,
        bookings: allBookings.filter((b) => b.hallId === h.id),
      }));
    }
    // Halls not loaded yet — still show bookings grouped by hallId.
    const byHall = new Map<string, TaqreebBooking[]>();
    for (const b of allBookings) {
      const list = byHall.get(b.hallId) ?? [];
      list.push(b);
      byHall.set(b.hallId, list);
    }
    return [...byHall.entries()].map(([id, bookings]) => ({
      hallId: id,
      hallName: bookings[0]?.hallName ?? id,
      bookings,
    }));
  }, [rawSlots, halls, hallFilter, allBookings]);

  const marks = marksQuery.data ?? [];
  const selectedDate = selectedDay ? new Date(selectedDay + "T12:00:00") : null;
  const selectedBookings = selectedDate ? bookingsOnDay(allBookings, selectedDate) : [];
  const selectedMarks = selectedDate ? marksOnDay(marks, selectedDate, hallFilter || undefined) : [];
  const selectedPayments = selectedBookings.flatMap((b) =>
    (paymentsQuery.data ?? []).filter((p) => p.bookingId === b.id),
  );

  function shiftMonth(delta: number): void {
    const d = new Date(anchor + "T12:00:00");
    d.setMonth(d.getMonth() + delta);
    setAnchor(ymd(d));
  }

  function jumpCreate(day: string): void {
    const start = new Date(day + "T18:00:00");
    const end = new Date(day + "T23:00:00");
    const q = new URLSearchParams({ start: start.toISOString(), end: end.toISOString() });
    if (hallFilter) q.set("hallId", hallFilter);
    navigate(`/pops/taqreeb/bookings?${q.toString()}`);
  }

  function markClass(dayMarks: TaqreebDayMark[]): string {
    if (dayMarks.some((m) => m.kind === "blocked")) return "taq-cal-cell--blocked";
    if (dayMarks.some((m) => m.kind === "hold")) return "taq-cal-cell--hold";
    if (dayMarks.some((m) => m.kind === "payment_due")) return "taq-cal-cell--paydue";
    if (dayMarks.some((m) => m.kind === "paid")) return "taq-cal-cell--paid";
    return "";
  }

  return (
    <TaqPageShell
      eyebrow="Taqreeb Hall"
      title="Digital calendar"
      subtitle="Detailed hall schedule — open a day for bookings, payments, and mark / unmark."
      error={
        (scheduleQuery.error instanceof Error ? scheduleQuery.error.message : null) ??
        (markMutation.error instanceof Error ? markMutation.error.message : null)
      }
      actions={
        <span style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
          <TaqButton variant="secondary" onClick={() => shiftMonth(-1)}>
            ← Prev
          </TaqButton>
          <TaqButton variant="ghost" onClick={() => setAnchor(new Date().toISOString().slice(0, 10))}>
            Today
          </TaqButton>
          <TaqButton variant="secondary" onClick={() => shiftMonth(1)}>
            Next →
          </TaqButton>
          <TaqButton variant={view === "month" ? "primary" : "secondary"} onClick={() => setView("month")}>
            Month
          </TaqButton>
          <TaqButton variant={view === "week" ? "primary" : "secondary"} onClick={() => setView("week")}>
            Week
          </TaqButton>
        </span>
      }
    >
      {notice ? (
        <TaqNotice variant="success">
          {notice}{" "}
          <button type="button" className="taq-btn taq-btn--ghost" style={{ marginLeft: 8 }} onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </TaqNotice>
      ) : null}

      <div className="taq-cal-toolbar">
        <TaqField label={view === "week" ? "Week around" : "Month"}>
          <TaqInput type="date" value={anchor} onChange={(e) => setAnchor(e.target.value)} />
        </TaqField>
        <TaqField label="Hall filter">
          <TaqSelect value={hallFilter} onChange={(e) => setHallFilter(e.target.value)} style={{ minWidth: "12rem" }}>
            <option value="">All halls</option>
            {(hallsQuery.data ?? []).map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </TaqSelect>
        </TaqField>
        <div className="taq-cal-legend">
          <span>
            <i className="taq-dot taq-dot--booked" /> Booked
          </span>
          <span>
            <i className="taq-dot taq-dot--blocked" /> Blocked
          </span>
          <span>
            <i className="taq-dot taq-dot--hold" /> Hold
          </span>
          <span>
            <i className="taq-dot taq-dot--paydue" /> Pay due
          </span>
          <span>
            <i className="taq-dot taq-dot--paid" /> Paid
          </span>
        </div>
      </div>

      <TaqPanel label="Schedule grid" title={range.label} bodyClassName="taq-cal-panel-body">
        {view === "month" ? (
          <div className="taq-cal-grid taq-cal-grid--month">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="taq-cal-cell taq-cal-cell--head">
                {d}
              </div>
            ))}
            {month.cells.map(({ date, inMonth }) => {
              const key = ymd(date);
              const dayBookings = bookingsOnDay(allBookings, date);
              const dayMarks = marksOnDay(marks, date, hallFilter || undefined);
              const selected = selectedDay === key;
              const isToday = key === new Date().toISOString().slice(0, 10);
              return (
                <button
                  type="button"
                  key={`${key}-${inMonth ? "m" : "o"}`}
                  className={[
                    "taq-cal-cell",
                    "taq-cal-cell--interactive",
                    !inMonth ? "taq-cal-cell--muted" : "",
                    selected ? "taq-cal-cell--selected" : "",
                    isToday ? "taq-cal-cell--today" : "",
                    dayBookings.length ? "taq-cal-cell--booked" : "",
                    markClass(dayMarks),
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => setSelectedDay(key)}
                >
                  <div className="taq-cal-daynum">{date.getDate()}</div>
                  <div className="taq-cal-meta">
                    {dayBookings.length > 0 ? (
                      <span className="taq-cal-chip taq-cal-chip--book">{dayBookings.length} evt</span>
                    ) : null}
                    {dayMarks.slice(0, 2).map((m) => (
                      <span key={m.id} className={`taq-cal-chip taq-cal-chip--${m.kind}`}>
                        {m.kind === "payment_due" ? "due" : m.kind}
                      </span>
                    ))}
                    {hasOverlap(dayBookings) ? <span className="taq-cal-chip taq-cal-chip--conflict">!</span> : null}
                  </div>
                  {dayBookings.length > 0 ? (
                    <ul className="taq-cal-titles">
                      {dayBookings.slice(0, 2).map((b) => (
                        <li key={b.id} title={b.title}>
                          {b.title}
                        </li>
                      ))}
                      {dayBookings.length > 2 ? <li>+{dayBookings.length - 2} more</li> : null}
                    </ul>
                  ) : inMonth && dayMarks.length === 0 ? (
                    <p className="taq-cal-empty-slot">Open</p>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="taq-cal-week">
            {week.days.map((day) => {
              const key = ymd(day);
              const dayBookings = bookingsOnDay(allBookings, day);
              const dayMarks = marksOnDay(marks, day, hallFilter || undefined);
              return (
                <button
                  type="button"
                  key={key}
                  className={[
                    "taq-cal-week-col",
                    selectedDay === key ? "taq-cal-week-col--selected" : "",
                    markClass(dayMarks),
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => setSelectedDay(key)}
                >
                  <div className="taq-cal-week-head">
                    <strong>{day.toLocaleDateString(undefined, { weekday: "short" })}</strong>
                    <span>{day.getDate()}</span>
                  </div>
                  {dayMarks.map((m) => (
                    <span key={m.id} className={`taq-cal-chip taq-cal-chip--${m.kind}`}>
                      {m.kind.replace("_", " ")}
                    </span>
                  ))}
                  {dayBookings.map((b) => (
                    <div key={b.id} className="taq-cal-week-event">
                      <strong>{b.title}</strong>
                      <small>
                        {b.startsAt?.slice(11, 16)}–{b.endsAt?.slice(11, 16)} · {b.hallName ?? "Hall"}
                      </small>
                      <TaqBadge status={b.status} />
                    </div>
                  ))}
                  {dayBookings.length === 0 ? <p className="taq-cal-empty">Free</p> : null}
                </button>
              );
            })}
          </div>
        )}
      </TaqPanel>

      {selectedDay ? (
        <TaqPanel
          title={`Day detail · ${selectedDay}`}
          action={
            <span style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
              <TaqButton variant="gold" onClick={() => jumpCreate(selectedDay)}>
                New booking
              </TaqButton>
              <TaqButton variant="ghost" onClick={() => setSelectedDay(null)}>
                Close
              </TaqButton>
            </span>
          }
        >
          <div className="taq-cal-detail-grid">
            <div>
              <h3 className="taq-cal-section-title">Events</h3>
              {selectedBookings.length === 0 ? (
                <p style={{ color: "var(--taq-muted)", fontSize: "0.85rem" }}>No bookings this day.</p>
              ) : (
                <ul className="taq-cal-detail-list">
                  {selectedBookings.map((b) => (
                    <li key={b.id}>
                      <div>
                        <strong>{b.title}</strong>
                        <div style={{ fontSize: "0.75rem", color: "var(--taq-muted)" }}>
                          {b.startsAt?.slice(0, 16).replace("T", " ")} → {b.endsAt?.slice(11, 16)}
                          {b.hallName ? ` · ${b.hallName}` : ""}
                          {b.customerName ? ` · ${b.customerName}` : ""}
                          {b.guestCount ? ` · ${b.guestCount} guests` : ""}
                          {b.packageAmountPkr != null ? ` · ${formatPkr(b.packageAmountPkr)}` : ""}
                        </div>
                      </div>
                      <TaqBadge status={b.status} />
                    </li>
                  ))}
                </ul>
              )}

              <h3 className="taq-cal-section-title">Payments on these events</h3>
              {selectedPayments.length === 0 ? (
                <p style={{ color: "var(--taq-muted)", fontSize: "0.85rem" }}>No payments linked.</p>
              ) : (
                <ul className="taq-cal-detail-list">
                  {selectedPayments.map((p) => (
                    <li key={p.id}>
                      <span>
                        {formatPkr(p.amountPkr)} · {p.method}
                      </span>
                      <TaqBadge status={p.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="taq-cal-section-title">Mark / unmark day</h3>
              {canManage ? (
                <div className="taq-cal-mark-form">
                  <TaqField label="Mark type">
                    <TaqSelect
                      value={markKind}
                      onChange={(e) => setMarkKind(e.target.value as TaqreebDayMarkKind)}
                    >
                      {MARK_KINDS.map((k) => (
                        <option key={k.kind} value={k.kind}>
                          {k.label}
                        </option>
                      ))}
                    </TaqSelect>
                  </TaqField>
                  <TaqField label="Note (optional)">
                    <TaqInput
                      value={markNote}
                      onChange={(e) => setMarkNote(e.target.value)}
                      placeholder="e.g. Advance pending / hall closed"
                    />
                  </TaqField>
                  <TaqButton
                    disabled={markMutation.isPending}
                    onClick={() => markMutation.mutate()}
                  >
                    {markMutation.isPending ? "Saving…" : "Mark day"}
                  </TaqButton>
                  <p style={{ fontSize: "0.75rem", color: "var(--taq-muted)", margin: 0 }}>
                    Applies to {hallFilter ? "selected hall" : "all halls (org-wide mark)"}.
                  </p>
                </div>
              ) : (
                <p style={{ fontSize: "0.85rem", color: "var(--taq-muted)" }}>Admin access needed to mark days.</p>
              )}

              <h3 className="taq-cal-section-title">Current marks</h3>
              {selectedMarks.length === 0 ? (
                <p style={{ color: "var(--taq-muted)", fontSize: "0.85rem" }}>No marks on this day.</p>
              ) : (
                <ul className="taq-cal-detail-list">
                  {selectedMarks.map((m) => (
                    <li key={m.id}>
                      <div>
                        <TaqBadge status={m.kind} />
                        {m.note ? (
                          <div style={{ fontSize: "0.75rem", color: "var(--taq-muted)", marginTop: 4 }}>{m.note}</div>
                        ) : null}
                      </div>
                      {canManage ? (
                        <TaqButton
                          variant="ghost"
                          disabled={unmarkMutation.isPending}
                          onClick={() => unmarkMutation.mutate(m.id)}
                        >
                          Unmark
                        </TaqButton>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </TaqPanel>
      ) : (
        <TaqNotice variant="info">Select a day on the calendar to see details and mark / unmark.</TaqNotice>
      )}

      {view === "week" ? (
        <TaqPanel title="Hourly hall timeline (9:00–20:00)">
          {scheduleQuery.isLoading ? (
            <p style={{ color: "var(--taq-muted)" }}>Loading…</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="taq-table" style={{ minWidth: "36rem" }}>
                <thead>
                  <tr>
                    <th>Hall</th>
                    {HOURS.map((h) => (
                      <th key={h} style={{ fontSize: "0.65rem" }}>
                        {h}:00
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {slots.map((slot) => (
                    <tr key={slot.hallId}>
                      <td>
                        <strong>{slot.hallName ?? slot.hallId}</strong>
                      </td>
                      {HOURS.map((h) => {
                        const cellBookings = (slot.bookings ?? []).filter((b) => {
                          const sh = new Date(b.startsAt).getHours();
                          const eh = new Date(b.endsAt).getHours();
                          return sh <= h && eh >= h;
                        });
                        return (
                          <td
                            key={h}
                            style={{
                              background: cellBookings.length ? "rgba(198,161,91,0.18)" : undefined,
                              fontSize: "0.65rem",
                              verticalAlign: "top",
                            }}
                          >
                            {cellBookings.map((b) => (
                              <div key={b.id}>{b.title.slice(0, 14)}</div>
                            ))}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TaqPanel>
      ) : null}

      <p style={{ fontSize: "0.8rem", color: "var(--taq-muted)" }}>
        Payments desk:{" "}
        <Link to="/pops/taqreeb/finance" style={{ color: "var(--taq-emerald-mid)", fontWeight: 600 }}>
          Finance
        </Link>
      </p>
    </TaqPageShell>
  );
}
