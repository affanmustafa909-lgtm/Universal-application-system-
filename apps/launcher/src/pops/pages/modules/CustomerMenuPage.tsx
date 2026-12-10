import { Button } from "@platform/ui";
import { canManageMenuCatalog } from "@platform/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useSessionStore } from "../../../stores/sessionStore";
import { usePopsStore } from "../../../stores/popsStore";
import {
  fetchCustomerMenuLinks,
  setPublicMenuEnabled,
  setPublicMenuShowBranding,
} from "../../api/menu";
import {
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
  const [houseQr, setHouseQr] = useState<string | null>(null);
  const [previewPath, setPreviewPath] = useState<string | null>(null);
  const [previewQr, setPreviewQr] = useState<string | null>(null);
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
    void queryClient.invalidateQueries({ queryKey: ["tables"] });
  }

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
      setPinDraft("");
      invalidate();
    },
    onError: (err: Error) => setError(err.message),
  });

  useEffect(() => {
    const sec = linksQuery.data?.guestSecurity;
    if (!sec) return;
    setGeoRadius(sec.geoRadiusM);
    setCooldown(sec.orderCooldownSec);
    setMaxHour(sec.maxOrdersPerHour);
    setLatDraft(sec.branchLatitude ?? "");
    setLngDraft(sec.branchLongitude ?? "");
  }, [linksQuery.data?.guestSecurity]);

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
  const reservation = linksQuery.data?.reservation;
  const guestSecurity = linksQuery.data?.guestSecurity;

  return (
    <div className="space-y-4">
      <ModuleToolbar
        title="Customer menu"
        trailing={
          <Button
            type="button"
            variant="ghost"
            className="h-8 px-2.5 text-xs"
            onClick={() => void linksQuery.refetch()}
          >
            Refresh
          </Button>
        }
      />

      <p className="text-xs text-slate-500">
        Manage house and per-table customer QR links here. Turn a link off to block customer access
        without removing the table from POS.
      </p>

      {error ? (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          {error}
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

      {reservation ? (
        <section className="rounded-lg border border-slate-800 bg-slate-900/30 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-white">Reservation QR</h2>
            <Badge tone={reservation.enabled !== false ? "success" : "neutral"}>
              {reservation.enabled !== false ? "Active" : "Inactive"}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Guests submit pending requests only. Staff must call, assign a table, and confirm.
          </p>
          <p className="mt-2 break-all text-[11px] text-slate-400">
            {restaurantReservationPublicUrl(reservation.path)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              className="h-8 text-xs"
              disabled={reservationToggle.isPending}
              onClick={() => reservationToggle.mutate(!(reservation.enabled !== false))}
            >
              {reservation.enabled !== false ? "Turn off" : "Turn on"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="h-8 text-xs"
              onClick={() =>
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
              onClick={() => setPreviewPath(reservation.path)}
            >
              Show QR
            </Button>
          </div>
        </section>
      ) : null}

      <section className="rounded-lg border border-slate-800 bg-slate-900/30 p-4">
        <h2 className="text-sm font-semibold text-white">QR ordering security</h2>
        <p className="mt-1 text-xs text-slate-500">
          Daily PIN is stored as a salted hash only and expires on the branch local date
          ({guestSecurity?.timezone ?? "Asia/Karachi"}). Set branch GPS to enforce the geofence.
        </p>
        <p className="mt-2 text-xs text-slate-400">
          PIN today:{" "}
          {guestSecurity?.pinSet
            ? `Set for ${guestSecurity.pinDate}`
            : "Not set (ordering open without PIN)"}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs text-slate-400">
            New daily PIN (4–8 digits)
            <input
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value)}
              placeholder="Leave blank to keep"
              inputMode="numeric"
            />
          </label>
          <label className="text-xs text-slate-400">
            Geo radius (m, 0 = off)
            <input
              type="number"
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
              value={geoRadius}
              onChange={(e) => setGeoRadius(Number(e.target.value) || 0)}
            />
          </label>
          <label className="text-xs text-slate-400">
            Order cooldown (sec)
            <input
              type="number"
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
              value={cooldown}
              onChange={(e) => setCooldown(Number(e.target.value) || 0)}
            />
          </label>
          <label className="text-xs text-slate-400">
            Max new orders / hour / table
            <input
              type="number"
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
              value={maxHour}
              onChange={(e) => setMaxHour(Number(e.target.value) || 1)}
            />
          </label>
          <label className="text-xs text-slate-400">
            Branch latitude
            <input
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
              value={latDraft}
              onChange={(e) => setLatDraft(e.target.value)}
              placeholder="31.5204"
            />
          </label>
          <label className="text-xs text-slate-400">
            Branch longitude
            <input
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-slate-100"
              value={lngDraft}
              onChange={(e) => setLngDraft(e.target.value)}
              placeholder="74.3587"
            />
          </label>
        </div>
        <Button
          type="button"
          className="mt-3 h-8 text-xs"
          disabled={securitySave.isPending}
          onClick={() => securitySave.mutate()}
        >
          {securitySave.isPending ? "Saving…" : "Save security settings"}
        </Button>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/30 p-4">
        <h2 className="text-sm font-semibold text-white">Table QR links</h2>
        <p className="mt-1 text-xs text-slate-500">
          Each table has its own customer ordering link. Toggle Active / Inactive per table.
        </p>

        {tables.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No tables in this branch yet. Add tables first.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-800 overflow-hidden rounded-lg border border-slate-800">
            {tables.map((t) => {
              const url = t.path ? restaurantMenuPublicUrl(t.path) : null;
              return (
                <li
                  key={t.tableId}
                  className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/40 px-3 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-amber-200/90">
                        Table {t.tableNumber}
                      </span>
                      {t.sectionName ? (
                        <span className="text-[11px] text-slate-500">{t.sectionName}</span>
                      ) : null}
                      <Badge tone={t.enabled ? "success" : "neutral"}>
                        {t.enabled ? "Active" : "Inactive"}
                      </Badge>
                      {!t.isActive ? (
                        <Badge tone="neutral">Hidden on floor</Badge>
                      ) : null}
                    </div>
                    {url ? (
                      <p className="mt-1 max-w-xl truncate text-[11px] text-slate-500" title={url}>
                        {url}
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] text-slate-600">Token not ready</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-8 text-xs"
                      disabled={!url}
                      onClick={() => url && setPreviewPath(t.path)}
                    >
                      QR
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-8 text-xs"
                      disabled={!url}
                      onClick={() => url && void navigator.clipboard.writeText(url)}
                    >
                      Copy
                    </Button>
                    <Button
                      type="button"
                      className="h-8 text-xs"
                      disabled={tableToggle.isPending}
                      onClick={() =>
                        tableToggle.mutate({ tableId: t.tableId, enabled: !t.enabled })
                      }
                    >
                      {t.enabled ? "Turn off" : "Turn on"}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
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
