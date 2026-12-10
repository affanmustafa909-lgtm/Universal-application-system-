import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  createPublicReservation,
  fetchPublicReservationInfo,
  fetchPublicReservationStatus,
} from "../pops/api/reservations";
import "./publicMenu.css";

function tomorrowLocalDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function PublicReservationPage(): JSX.Element {
  const { reservationToken = "" } = useParams<{ reservationToken: string }>();
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestCount, setGuestCount] = useState(2);
  const [date, setDate] = useState(tomorrowLocalDate());
  const [time, setTime] = useState("19:00");
  const [notes, setNotes] = useState("");
  const [reference, setReference] = useState<string | null>(null);
  const [lookupRef, setLookupRef] = useState("");
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const infoQuery = useQuery({
    queryKey: ["public-reservation", reservationToken],
    enabled: Boolean(reservationToken.trim()),
    queryFn: () => fetchPublicReservationInfo(reservationToken),
    retry: 1,
  });

  const preferredAt = useMemo(() => {
    if (!date || !time) return "";
    const iso = new Date(`${date}T${time}:00`);
    return Number.isNaN(iso.getTime()) ? "" : iso.toISOString();
  }, [date, time]);

  const createMutation = useMutation({
    mutationFn: () =>
      createPublicReservation({
        reservationToken,
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        guestCount,
        preferredAt,
        durationMinutes: infoQuery.data?.defaultDurationMinutes ?? 90,
        partyNotes: notes.trim() || undefined,
      }),
    onSuccess: (res) => {
      setReference(res.reference);
      setActionMsg(null);
    },
    onError: (err: Error) => setActionMsg(err.message),
  });

  const statusQuery = useQuery({
    queryKey: ["public-reservation-status", reservationToken, lookupRef || reference],
    enabled: Boolean(reservationToken.trim() && (lookupRef.trim() || reference)),
    queryFn: () =>
      fetchPublicReservationStatus(reservationToken, lookupRef.trim() || reference!),
    refetchInterval: 15_000,
  });

  if (!reservationToken.trim()) {
    return (
      <div className="public-menu-state">
        <div>
          <h1>Reservation link invalid</h1>
          <p>This URL is missing a restaurant reservation code.</p>
        </div>
      </div>
    );
  }

  if (infoQuery.isLoading) {
    return (
      <div className="public-menu-state">
        <div>
          <h1>Loading reservation</h1>
          <p>Fetching this restaurant&apos;s booking details…</p>
        </div>
      </div>
    );
  }

  if (infoQuery.isError || !infoQuery.data) {
    return (
      <div className="public-menu-state">
        <div>
          <h1>Reservation unavailable</h1>
          <p>
            {infoQuery.error instanceof Error
              ? infoQuery.error.message
              : "This reservation link could not be loaded."}
          </p>
        </div>
      </div>
    );
  }

  const info = infoQuery.data;
  const bookingOpen = info.enabled !== false;

  return (
    <div className="public-menu">
      <header className="public-menu-hero">
        <div className="public-menu-hero-inner">
          <span className="public-menu-view-badge">Table reservation</span>
          <h1 className="public-menu-title">{info.restaurantName}</h1>
          <p className="public-menu-sub">
            Submit a request only — this is not an instant confirmation. Our staff will call you
            to verify availability, assign a table, and confirm your booking.
          </p>
          <p className="public-menu-branch">{info.branchName}</p>
        </div>
      </header>

      {!bookingOpen ? (
        <p className="public-menu-toast public-menu-toast-warn">
          Online reservations are paused. Please call the restaurant directly.
        </p>
      ) : null}

      {actionMsg ? <p className="public-menu-toast public-menu-toast-warn">{actionMsg}</p> : null}

      {reference ? (
        <section className="public-menu-panel">
          <h2>Request submitted</h2>
          <p className="public-menu-panel-lead">
            Your booking is <strong>pending</strong> — not confirmed yet. Keep your phone handy;
            the restaurant will call you shortly.
          </p>
          <p>
            Reference: <strong>{reference}</strong>
          </p>
          {statusQuery.data ? (
            <p className="public-menu-panel-lead">
              Status: <strong>{statusQuery.data.status}</strong>
              {statusQuery.data.message ? ` — ${statusQuery.data.message}` : ""}
              {statusQuery.data.tableNumber
                ? ` · Table ${statusQuery.data.tableNumber}`
                : ""}
            </p>
          ) : null}
          {createMutation.data?.message ? (
            <p className="public-menu-panel-lead">{createMutation.data.message}</p>
          ) : null}
        </section>
      ) : bookingOpen ? (
        <section className="public-menu-panel">
          <h2>Request a table</h2>
          <p className="public-menu-panel-lead">
            Up to {info.maxGuests} guests per request. Preferred duration about{" "}
            {info.defaultDurationMinutes} minutes.
          </p>
          <div className="public-menu-order-block">
            <label className="public-menu-mode-hint" style={{ display: "block" }}>
              Your name
              <input
                className="public-menu-notes"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                autoComplete="name"
              />
            </label>
            <label className="public-menu-mode-hint" style={{ display: "block" }}>
              Mobile phone
              <input
                className="public-menu-notes"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                autoComplete="tel"
                inputMode="tel"
              />
            </label>
            <label className="public-menu-mode-hint" style={{ display: "block" }}>
              Number of guests
              <input
                type="number"
                min={1}
                max={info.maxGuests}
                className="public-menu-notes"
                value={guestCount}
                onChange={(e) => setGuestCount(Number(e.target.value) || 1)}
              />
            </label>
            <label className="public-menu-mode-hint" style={{ display: "block" }}>
              Date
              <input
                type="date"
                className="public-menu-notes"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <label className="public-menu-mode-hint" style={{ display: "block" }}>
              Preferred time
              <input
                type="time"
                className="public-menu-notes"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </label>
            <label className="public-menu-mode-hint" style={{ display: "block" }}>
              Notes (optional)
              <textarea
                className="public-menu-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="Birthday, high chair, outdoor seating…"
              />
            </label>
            <button
              type="button"
              className="public-menu-btn"
              disabled={
                createMutation.isPending ||
                !guestName.trim() ||
                !guestPhone.trim() ||
                !preferredAt
              }
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? "Submitting…" : "Submit request (pending confirmation)"}
            </button>
          </div>
        </section>
      ) : null}

      <section className="public-menu-panel">
        <h2>Check request status</h2>
        <p className="public-menu-panel-lead">
          Enter the reference from your submission email or SMS.
        </p>
        <input
          className="public-menu-notes"
          value={lookupRef}
          onChange={(e) => setLookupRef(e.target.value)}
          placeholder="e.g. R-AB12CD34"
        />
        {statusQuery.data && (lookupRef.trim() || reference) ? (
          <p className="public-menu-panel-lead" style={{ marginTop: "0.75rem" }}>
            {statusQuery.data.status}: {statusQuery.data.message ?? "—"}
            {statusQuery.data.tableNumber ? ` · Table ${statusQuery.data.tableNumber}` : ""}
          </p>
        ) : null}
        {statusQuery.isError ? (
          <p className="public-menu-toast public-menu-toast-warn">
            {(statusQuery.error as Error).message}
          </p>
        ) : null}
      </section>
    </div>
  );
}