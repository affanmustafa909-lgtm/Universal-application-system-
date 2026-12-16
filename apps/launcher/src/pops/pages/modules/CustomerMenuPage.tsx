import { Button } from "@platform/ui";
import { canManageMenuCatalog } from "@platform/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useSessionStore } from "../../../stores/sessionStore";
import { usePopsStore } from "../../../stores/popsStore";
import {
  fetchCustomerMenuLinks,
  setPublicMenuEnabled,
  setPublicMenuShowBranding,
} from "../../api/menu";
import {
  fetchGuestSecuritySettings,
  fetchReservationQr,
  setReservationQrEnabled,
  updateGuestSecuritySettings,
} from "../../api/reservations";
import { setTableCustomerQrEnabled } from "../../api/tables";
import {
  restaurantCustomerLinkPublicUrl,
  restaurantCustomerLinkQrDataUrl,
  restaurantMenuPublicUrl,
  restaurantMenuQrDataUrl,
  restaurantReservationPublicUrl,
} from "../../lib/menuQr";
import { ModuleToolbar } from "../../ui/ModuleToolbar";
import { Badge } from "../../ui/Badge";

export function CustomerMenuPage(): JSX.Element {
  const queryClient = useQueryClient();
  const branch = usePopsStore((s) => s.branch);
  const claims = useSessionStore((s) => s.claims);
  const canEdit = canManageMenuCatalog(claims?.permissions ?? []);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [houseQr, setHouseQr] = useState<string | null>(null);
  const [reservationQr, setReservationQr] = useState<string | null>(null);
  const [previewPath, setPreviewPath] = useState<string | null>(null);
  const [previewQr, setPreviewQr] = useState<string | null>(null);
  const [qrFloorSection, setQrFloorSection] = useState<string>("__all__");
  const [pinDraft, setPinDraft] = useState("");
  const [geoRadius, setGeoRadius] = useState(100);
  const [cooldown, setCooldown] = useState(45);
  const [maxHour, setMaxHour] = useState(12);
  const [latDraft, setLatDraft] = useState("");
  const [lngDraft, setLngDraft] = useState("");

  const linksQuery = useQuery({
    queryKey: ["menu", "customer-links", branch?.code],
    enabled: Boolean(branch?.code && canEdit),
    queryFn: () => fetchCustomerMenuLinks(branch!.code),
  });

  const reservationQuery = useQuery({
    queryKey: ["reservations", "qr", branch?.code],
    enabled: Boolean(branch?.code && canEdit),
    queryFn: () => fetchReservationQr(branch!.code),
  });

  const securityQuery = useQuery({
    queryKey: ["reservations", "guest-security", branch?.code],
    enabled: Boolean(branch?.code && canEdit),
    queryFn: () => fetchGuestSecuritySettings(branch!.code),
  });

  useEffect(() => {
    let cancelled = false;
    const path = linksQuery.data?.house.path;
    if (!path) {
      setHouseQr(null);
      return;
    }
    void restaurantMenuQrDataUrl(path, 220).then((url) => {
      if (!cancelled) setHouseQr(url);
    });
    return () => {
      cancelled = true;
    };
  }, [linksQuery.data?.house.path]);

  useEffect(() => {
    let cancelled = false;
    if (!previewPath) {
      setPreviewQr(null);
      return;
    }
    void restaurantCustomerLinkQrDataUrl(previewPath, 240).then((url) => {
      if (!cancelled) setPreviewQr(url);
    });
    return () => {
      cancelled = true;
    };
  }, [previewPath]);

  function invalidate(): void {
    void queryClient.invalidateQueries({ queryKey: ["menu", "customer-links"] });
    void queryClient.invalidateQueries({ queryKey: ["menu", "public-qr"] });
    void queryClient.invalidateQueries({ queryKey: ["reservations", "qr"] });
    void queryClient.invalidateQueries({ queryKey: ["reservations", "guest-security"] });
    void queryClient.invalidateQueries({ queryKey: ["tables"] });
  }

  useEffect(() => {
    let cancelled = false;
    const path = reservationQuery.data?.path;
    if (!path) {
      setReservationQr(null);
      return;
    }
    void restaurantCustomerLinkQrDataUrl(path, 220).then((url) => {
      if (!cancelled) setReservationQr(url);
    });
    return () => {
      cancelled = true;
    };
  }, [reservationQuery.data?.path]);

  const houseToggle = useMutation({
    mutationFn: (enabled: boolean) => setPublicMenuEnabled(enabled),
    onSuccess: () => {
      setError(null);
      invalidate();
    },
    onError: (err: Error) => setError(err.message),
  });

  const brandingToggle = useMutation({
    mutationFn: (showBranding: boolean) => setPublicMenuShowBranding(showBranding),
    onSuccess: () => {
      setError(null);
      invalidate();
    },
    onError: (err: Error) => setError(err.message),
  });

  const tableToggle = useMutation({
    mutationFn: ({ tableId, enabled }: { tableId: string; enabled: boolean }) =>
      setTableCustomerQrEnabled(tableId, enabled),
    onSuccess: () => {
      setError(null);
      invalidate();
    },
    onError: (err: Error) => setError(err.message),
  });

  const reservationToggle = useMutation({
    mutationFn: (enabled: boolean) => setReservationQrEnabled(enabled),
    onSuccess: () => {
      setError(null);
      setNotice("Reservation QR updated");
      invalidate();
    },
    onError: (err: Error) => setError(err.message),
  });

  const securitySave = useMutation({
    mutationFn: () =>
      updateGuestSecuritySettings(branch!.code, {
        pin: pinDraft.trim() ? pinDraft.trim() : undefined,
        geoRadiusM: geoRadius,
        orderCooldownSec: cooldown,
        maxOrdersPerHour: maxHour,
        branchLatitude: latDraft.trim() || null,
        branchLongitude: lngDraft.trim() || null,
      }),
    onSuccess: () => {
      setError(null);
      setNotice(
        pinDraft.trim()
          ? "Security saved — today's PIN is active (hash only stored)"
          : "Security settings saved",
      );
      setPinDraft("");
      invalidate();
    },
    onError: (err: Error) => setError(err.message),
  });

  useEffect(() => {
    const sec = securityQuery.data ?? linksQuery.data?.guestSecurity;
    if (!sec) return;
    setGeoRadius(sec.geoRadiusM);
    setCooldown(sec.orderCooldownSec);
    setMaxHour(sec.maxOrdersPerHour);
    setLatDraft(sec.branchLatitude ?? "");
    setLngDraft(sec.branchLongitude ?? "");
  }, [securityQuery.data, linksQuery.data?.guestSecurity]);

  function useMyLocation(): void {
    if (!navigator.geolocation) {
      setError("Location is not available in this browser");
      return;
    }
    setNotice("Reading GPS…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatDraft(String(pos.coords.latitude));
        setLngDraft(String(pos.coords.longitude));
        setNotice("Branch location filled from this device — click Save security settings");
        setError(null);
      },
      () => setError("Could not read GPS. Allow location access and try again."),
      { enableHighAccuracy: true, timeout: 12_000 },
    );
  }

  if (!branch?.code) {
    return <p className="text-sm text-slate-500">Select a branch to manage customer menu links.</p>;
  }

  if (!canEdit) {
    return (
      <p className="text-sm text-slate-500">
        You need menu manage permission to control customer menu links.
      </p>
    );
  }

  const house = linksQuery.data?.house;
  const showBranding = linksQuery.data?.showBranding !== false;
  const tables = linksQuery.data?.tables ?? [];
  const reservation = reservationQuery.data ?? linksQuery.data?.reservation;
  const guestSecurity = securityQuery.data ?? linksQuery.data?.guestSecurity;
  const geoReady = Boolean(latDraft.trim() && lngDraft.trim() && geoRadius > 0);

  const qrFloorSections = useMemo(() => {
    const names = new Set<string>();
    for (const t of tables) {
      const name = (t.sectionName ?? "").trim() || "Unassigned";
      names.add(name);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [tables]);

  const tablesBySection = useMemo(() => {
    const map = new Map<string, typeof tables>();
    for (const t of tables) {
      const name = (t.sectionName ?? "").trim() || "Unassigned";
      const list = map.get(name) ?? [];
      list.push(t);
      map.set(name, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) =>
        a.tableNumber.localeCompare(b.tableNumber, undefined, { numeric: true, sensitivity: "base" }),
      );
    }
    return map;
  }, [tables]);

  const visibleQrSections = useMemo(() => {
    if (qrFloorSection === "__all__") return qrFloorSections;
    return qrFloorSections.filter((s) => s === qrFloorSection);
  }, [qrFloorSection, qrFloorSections]);

  useEffect(() => {
    if (qrFloorSection === "__all__") return;
    if (!qrFloorSections.includes(qrFloorSection)) setQrFloorSection("__all__");
  }, [qrFloorSection, qrFloorSections]);

  return (
    <div className="space-y-4">
      <ModuleToolbar
        title="Customer menu"
        subtitle="House menu, table ordering, reservation QR, and guest security (PIN + geofence)."
        trailing={
          <Button
            type="button"
            variant="ghost"
            className="h-8 px-2.5 text-xs"
            onClick={() => {
              void linksQuery.refetch();
              void reservationQuery.refetch();
              void securityQuery.refetch();
            }}
          >
            Refresh
          </Button>
        }
      />

      <p className="text-xs text-slate-500">
        Manage house and per-table customer QR links here. Turn a link off to block customer access
        without removing the table from POS. Security settings apply to table QR ordering and pay.
      </p>

      {error ? (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          {notice}
        </p>
      ) : null}
      {linksQuery.isLoading ? <p className="text-xs text-slate-500">Loading links…</p> : null}
      {linksQuery.isError ? (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {(linksQuery.error as Error).message}
        </p>
      ) : null}

      {house ? (
        <section className="rounded-lg border border-slate-800 bg-slate-900/30 p-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-white">House menu QR</h2>
                <Badge tone={house.enabled !== false ? "success" : "neutral"}>
                  {house.enabled !== false ? "Active" : "Inactive"}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                View-only menu for the whole restaurant. Same code for every walk-in.
                Restaurant name on customer links is{" "}
                <span className="text-slate-300">{showBranding ? "shown" : "hidden"}</span>.
              </p>
              <p className="mt-2 break-all text-[11px] text-slate-400">
                {restaurantMenuPublicUrl(house.path)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  className="h-8 text-xs"
                  disabled={houseToggle.isPending}
                  onClick={() => houseToggle.mutate(!(house.enabled !== false))}
                >
                  {house.enabled !== false ? "Turn off" : "Turn on"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-8 text-xs"
                  disabled={brandingToggle.isPending}
                  onClick={() => brandingToggle.mutate(!showBranding)}
                >
                  {showBranding ? "Hide restaurant name" : "Show restaurant name"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-8 text-xs"
                  onClick={() => void navigator.clipboard.writeText(restaurantMenuPublicUrl(house.path))}
                >
                  Copy link
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-8 text-xs"
                  onClick={() => setPreviewPath(house.path)}
                >
                  Show QR
                </Button>
              </div>
            </div>
            {houseQr ? (
              <img
                src={houseQr}
                alt="House menu QR"
                className={`h-[120px] w-[120px] rounded-md bg-white p-1 ${
                  house.enabled === false ? "opacity-35 grayscale" : ""
                }`}
              />
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="rounded-xl border border-amber-500/20 bg-gradient-to-br from-slate-900/80 to-slate-950 p-4 shadow-lg shadow-black/20">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-white">Reservation QR</h2>
              {reservation ? (
                <Badge tone={reservation.enabled !== false ? "success" : "neutral"}>
                  {reservation.enabled !== false ? "Active" : "Inactive"}
                </Badge>
              ) : (
                <Badge tone="warning">Loading…</Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Guest link <span className="font-mono text-amber-200/80">/r/…</span> — requests always
              start as <strong className="text-slate-200">Pending</strong>. Staff call, assign a
              table, then confirm on Reservations.
            </p>
            {reservation ? (
              <p className="mt-2 break-all text-[11px] text-slate-500">
                {restaurantReservationPublicUrl(reservation.path)}
              </p>
            ) : reservationQuery.isError ? (
              <p className="mt-2 text-xs text-rose-300">
                {(reservationQuery.error as Error).message}
              </p>
            ) : (
              <p className="mt-2 text-xs text-slate-500">Fetching reservation QR…</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                className="h-8 text-xs"
                disabled={!reservation || reservationToggle.isPending}
                onClick={() =>
                  reservation &&
                  reservationToggle.mutate(!(reservation.enabled !== false))
                }
              >
                {reservation?.enabled !== false ? "Turn off" : "Turn on"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-8 text-xs"
                disabled={!reservation}
                onClick={() =>
                  reservation &&
                  void navigator.clipboard.writeText(
                    restaurantReservationPublicUrl(reservation.path),
                  )
                }
              >
                Copy link
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-8 text-xs"
                disabled={!reservation}
                onClick={() => reservation && setPreviewPath(reservation.path)}
              >
                Show QR
              </Button>
            </div>
          </div>
          {reservationQr ? (
            <img
              src={reservationQr}
              alt="Reservation QR"
              className={`h-[120px] w-[120px] rounded-md bg-white p-1 ${
                reservation?.enabled === false ? "opacity-35 grayscale" : ""
              }`}
            />
          ) : null}
        </div>
      </section>

      <section className="rounded-xl border border-sky-500/25 bg-gradient-to-br from-slate-900/90 via-slate-900/60 to-slate-950 p-4 shadow-lg shadow-black/20">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-white">QR ordering security</h2>
          <Badge tone={guestSecurity?.pinSet ? "success" : "neutral"}>
            {guestSecurity?.pinSet ? `PIN on · ${guestSecurity.pinDate}` : "PIN off"}
          </Badge>
          <Badge tone={geoReady ? "success" : "warning"}>
            {geoReady ? `Geofence ${geoRadius}m` : "Geofence off / no GPS"}
          </Badge>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Controls table QR order + pay. Daily PIN is stored as a salted hash only and expires on
          the branch local date ({guestSecurity?.timezone ?? "Asia/Karachi"}). Set GPS to enforce
          the 100m (or custom) radius.
        </p>

        {securityQuery.isError ? (
          <p className="mt-2 text-xs text-rose-300">
            {(securityQuery.error as Error).message} — is the new API deployed?
          </p>
        ) : null}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs text-slate-400">
            Set / rotate daily PIN (4–8 digits)
            <input
              className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none ring-sky-500/40 focus:ring-2"
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, "").slice(0, 8))}
              placeholder={guestSecurity?.pinSet ? "Enter new PIN to rotate" : "e.g. 482917"}
              inputMode="numeric"
              autoComplete="off"
            />
          </label>
          <label className="text-xs text-slate-400">
            Geo radius (meters, 0 = off)
            <input
              type="number"
              min={0}
              max={5000}
              className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none ring-sky-500/40 focus:ring-2"
              value={geoRadius}
              onChange={(e) => setGeoRadius(Number(e.target.value) || 0)}
            />
          </label>
          <label className="text-xs text-slate-400">
            Order cooldown (seconds)
            <input
              type="number"
              min={0}
              max={3600}
              className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none ring-sky-500/40 focus:ring-2"
              value={cooldown}
              onChange={(e) => setCooldown(Number(e.target.value) || 0)}
            />
          </label>
          <label className="text-xs text-slate-400">
            Max new orders / hour / table
            <input
              type="number"
              min={1}
              max={100}
              className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none ring-sky-500/40 focus:ring-2"
              value={maxHour}
              onChange={(e) => setMaxHour(Number(e.target.value) || 1)}
            />
          </label>
          <label className="text-xs text-slate-400">
            Branch latitude
            <input
              className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none ring-sky-500/40 focus:ring-2"
              value={latDraft}
              onChange={(e) => setLatDraft(e.target.value)}
              placeholder="31.5204"
            />
          </label>
          <label className="text-xs text-slate-400">
            Branch longitude
            <input
              className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none ring-sky-500/40 focus:ring-2"
              value={lngDraft}
              onChange={(e) => setLngDraft(e.target.value)}
              placeholder="74.3587"
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            className="h-9 text-xs"
            disabled={securitySave.isPending || securityQuery.isLoading}
            onClick={() => securitySave.mutate()}
          >
            {securitySave.isPending ? "Saving…" : "Save security settings"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="h-9 text-xs"
            onClick={() => useMyLocation()}
          >
            Use my location
          </Button>
          {guestSecurity?.pinSet ? (
            <Button
              type="button"
              variant="secondary"
              className="h-9 text-xs"
              disabled={securitySave.isPending}
              onClick={() =>
                updateGuestSecuritySettings(branch.code, { pin: null })
                  .then(() => {
                    setNotice("Today's PIN cleared");
                    invalidate();
                  })
                  .catch((err: Error) => setError(err.message))
              }
            >
              Clear today's PIN
            </Button>
          ) : null}
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/30 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Table QR links</h2>
            <p className="mt-1 text-xs text-slate-500">
              Floor layout by seating section — same arrangement as restaurant tables. Tap a table for
              QR / copy / on-off.
            </p>
          </div>
          {tables.length > 0 ? (
            <p className="text-[11px] tabular-nums text-slate-500">
              {tables.filter((t) => t.enabled).length}/{tables.length} QR active
            </p>
          ) : null}
        </div>

        {tables.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No tables in this branch yet. Add tables first.</p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/50 p-1">
              <button
                type="button"
                onClick={() => setQrFloorSection("__all__")}
                className={`shrink-0 rounded-md px-2.5 py-1.5 text-[11px] font-medium transition ${
                  qrFloorSection === "__all__"
                    ? "bg-amber-500/20 text-amber-100 ring-1 ring-amber-500/40"
                    : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                }`}
              >
                All sections
              </button>
              {qrFloorSections.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setQrFloorSection(name)}
                  className={`shrink-0 rounded-md px-2.5 py-1.5 text-[11px] font-medium transition ${
                    qrFloorSection === name
                      ? "bg-amber-500/20 text-amber-100 ring-1 ring-amber-500/40"
                      : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                  }`}
                >
                  {name}
                  <span className="ml-1 tabular-nums opacity-70">
                    ({tablesBySection.get(name)?.length ?? 0})
                  </span>
                </button>
              ))}
            </div>

            {visibleQrSections.map((sectionName) => {
              const sectionTables = tablesBySection.get(sectionName) ?? [];
              return (
                <div
                  key={sectionName}
                  className="rounded-xl border border-slate-800/80 bg-gradient-to-b from-slate-950/80 to-slate-900/40 p-3"
                >
                  <div className="mb-3 flex items-center justify-between gap-2 border-b border-dashed border-slate-700/70 pb-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-300">
                      {sectionName}
                    </h3>
                    <span className="text-[10px] text-slate-500">
                      {sectionTables.length} table{sectionTables.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {sectionTables.map((t) => {
                      const url = t.path ? restaurantMenuPublicUrl(t.path) : null;
                      const active = t.enabled;
                      return (
                        <div
                          key={t.tableId}
                          className={`flex min-h-[7.5rem] flex-col rounded-2xl border p-2.5 shadow-sm transition ${
                            active
                              ? "border-emerald-500/35 bg-emerald-500/10 ring-1 ring-emerald-500/20"
                              : "border-slate-700/80 bg-slate-950/60"
                          } ${!t.isActive ? "opacity-60" : ""}`}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <div className="min-w-0">
                              <div className="font-mono text-base font-bold tracking-wide text-amber-200">
                                {t.tableNumber}
                              </div>
                              <div className="mt-0.5 text-[10px] text-slate-500">
                                {active ? "QR on" : "QR off"}
                                {!t.isActive ? " · hidden" : ""}
                              </div>
                            </div>
                            <span
                              className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${
                                active ? "bg-emerald-400" : "bg-slate-600"
                              }`}
                              aria-hidden
                            />
                          </div>

                          <div className="mt-auto grid grid-cols-3 gap-1 pt-2">
                            <button
                              type="button"
                              disabled={!url}
                              title={url ? "Show QR" : "Token not ready"}
                              onClick={() => url && setPreviewPath(t.path)}
                              className="rounded-lg border border-slate-600/80 bg-slate-900/80 px-1 py-1 text-[10px] font-medium text-slate-200 hover:border-amber-500/40 hover:text-amber-100 disabled:opacity-40"
                            >
                              QR
                            </button>
                            <button
                              type="button"
                              disabled={!url}
                              title="Copy link"
                              onClick={() => url && void navigator.clipboard.writeText(url)}
                              className="rounded-lg border border-slate-600/80 bg-slate-900/80 px-1 py-1 text-[10px] font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-100 disabled:opacity-40"
                            >
                              Copy
                            </button>
                            <button
                              type="button"
                              disabled={tableToggle.isPending}
                              title={active ? "Turn QR off" : "Turn QR on"}
                              onClick={() =>
                                tableToggle.mutate({ tableId: t.tableId, enabled: !t.enabled })
                              }
                              className={`rounded-lg border px-1 py-1 text-[10px] font-semibold disabled:opacity-40 ${
                                active
                                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25"
                                  : "border-slate-600/80 bg-slate-900/80 text-slate-300 hover:border-amber-500/40"
                              }`}
                            >
                              {active ? "On" : "Off"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {previewPath ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewPath(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-700 bg-slate-950 p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">Customer QR</h3>
              <button
                type="button"
                className="text-xs text-slate-400 hover:text-white"
                onClick={() => setPreviewPath(null)}
              >
                Close
              </button>
            </div>
            <div className="mt-4 flex flex-col items-center gap-3">
              {previewQr ? (
                <img src={previewQr} alt="Customer QR" className="h-[200px] w-[200px] rounded-lg bg-white p-2" />
              ) : (
                <p className="text-sm text-slate-500">Loading…</p>
              )}
              <p className="break-all text-center text-[11px] text-slate-500">
                {restaurantCustomerLinkPublicUrl(previewPath)}
              </p>
              <Button
                type="button"
                variant="ghost"
                className="h-8 text-xs"
                onClick={() => {
                  if (!previewQr) return;
                  const w = window.open("", "_blank", "noopener,noreferrer,width=480,height=640");
                  if (!w) return;
                  const url = restaurantCustomerLinkPublicUrl(previewPath);
                  w.document.write(`<!doctype html><html><head><title>Customer QR</title>
                    <style>body{font-family:system-ui;text-align:center;padding:24px}img{width:260px;height:260px}p{font-size:12px;color:#64748b;word-break:break-all}</style>
                    </head><body><h1>Customer QR</h1><img src="${previewQr}" alt="" /><p>${url}</p>
                    <script>window.onload=function(){window.print()}<\/script></body></html>`);
                  w.document.close();
                }}
              >
                Print
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
