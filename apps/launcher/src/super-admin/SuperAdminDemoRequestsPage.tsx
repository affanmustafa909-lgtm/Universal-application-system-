import type { DemoSignup, DemoSignupStatus } from "@platform/contracts";
import { AZRA_MARKETING_SETTINGS_KEYS } from "@platform/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchDemoSignups,
  markDemoSignupsSeen,
  updateDemoSignup,
  updatePlatformSettings,
} from "../lib/platformApi";
import {
  saBtnGhostClass,
  saBtnPrimaryClass,
  saCardClass,
  saHeadingClass,
  saMutedClass,
  saTableHeadClass,
  saTableWrapClass,
} from "./superAdminTheme";

const STATUSES: DemoSignupStatus[] = ["new", "contacted", "converted", "closed"];

export function SuperAdminDemoRequestsPage(): JSX.Element {
  const qc = useQueryClient();
  const [filter, setFilter] = useState("");
  const list = useQuery({
    queryKey: ["platform", "demo-signups"],
    queryFn: fetchDemoSignups,
    refetchInterval: 20_000,
  });

  const toggleMut = useMutation({
    mutationFn: (enabled: boolean) =>
      updatePlatformSettings({
        entries: { [AZRA_MARKETING_SETTINGS_KEYS.enabled]: enabled },
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["platform", "demo-signups"] });
      await qc.invalidateQueries({ queryKey: ["platform", "settings"] });
      await qc.invalidateQueries({ queryKey: ["platform", "public-info"] });
    },
  });

  const staffLinksMut = useMutation({
    mutationFn: (enabled: boolean) =>
      updatePlatformSettings({
        entries: { [AZRA_MARKETING_SETTINGS_KEYS.staffLinks]: enabled },
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["platform", "demo-signups"] });
      await qc.invalidateQueries({ queryKey: ["platform", "settings"] });
      await qc.invalidateQueries({ queryKey: ["platform", "public-info"] });
    },
  });

  const seenMut = useMutation({
    mutationFn: markDemoSignupsSeen,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["platform", "demo-signups"] });
    },
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: DemoSignupStatus }) =>
      updateDemoSignup(id, { status, seen: true }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["platform", "demo-signups"] });
    },
  });

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const items = list.data?.items ?? [];
    if (!q) return items;
    return items.filter((row) =>
      [
        row.fullName,
        row.restaurantName,
        row.email,
        row.phone,
        row.city ?? "",
        row.country ?? "",
        row.address ?? "",
        row.roleTitle ?? "",
        row.restaurantType ?? "",
        row.currentSystem ?? "",
        row.interests ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [filter, list.data?.items]);

  const enabled = Boolean(list.data?.marketingEnabled);
  const staffLinksEnabled = Boolean(list.data?.staffLinksEnabled);

  return (
    <div className="space-y-5">
      <div className={`${saCardClass} flex flex-wrap items-start justify-between gap-4`}>
        <div>
          <h2 className={saHeadingClass}>Azra OS public demo</h2>
          <p className={saMutedClass}>
            Temporary marketing site. When this is on, the Vercel home page shows the Azra OS landing
            and Book Demo creates a restaurant account with a temporary password.
          </p>
        </div>
        <button
          type="button"
          className={enabled ? saBtnGhostClass : saBtnPrimaryClass}
          disabled={toggleMut.isPending || list.isLoading}
          onClick={() => toggleMut.mutate(!enabled)}
        >
          {toggleMut.isPending ? "Saving…" : enabled ? "Turn marketing OFF" : "Turn marketing ON"}
        </button>
      </div>

      <div className={`${saCardClass} flex flex-wrap items-start justify-between gap-4`}>
        <div>
          <h2 className={saHeadingClass}>Staff systems / Super Admin links</h2>
          <p className={saMutedClass}>
            These links sit on the public landing top bar. Keep them off for visitors. Turn them on
            only when staff need a shortcut from the marketing page.
          </p>
        </div>
        <button
          type="button"
          className={staffLinksEnabled ? saBtnGhostClass : saBtnPrimaryClass}
          disabled={staffLinksMut.isPending || list.isLoading}
          onClick={() => staffLinksMut.mutate(!staffLinksEnabled)}
        >
          {staffLinksMut.isPending
            ? "Saving…"
            : staffLinksEnabled
              ? "Hide staff links"
              : "Show staff links"}
        </button>
      </div>

      <div className={`${saCardClass} flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            {list.data?.unreadCount ?? 0} new notification{(list.data?.unreadCount ?? 0) === 1 ? "" : "s"}
          </p>
          <p className={saMutedClass}>Each Book Demo stores the lead, restaurant, and temp password here.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-white/10 dark:bg-transparent"
            placeholder="Search name, restaurant, email, phone"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <button
            type="button"
            className={saBtnGhostClass}
            disabled={seenMut.isPending || !(list.data?.unreadCount ?? 0)}
            onClick={() => seenMut.mutate()}
          >
            Mark all seen
          </button>
        </div>
      </div>

      <div className={saTableWrapClass}>
        <table className="min-w-full text-sm">
          <thead className={saTableHeadClass}>
            <tr>
              <th className="px-3 py-2">When</th>
              <th className="px-3 py-2">Restaurant / person</th>
              <th className="px-3 py-2">Contact</th>
              <th className="px-3 py-2">Temp password</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Account</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <DemoRow
                key={row.id}
                row={row}
                onStatus={(status) => statusMut.mutate({ id: row.id, status })}
              />
            ))}
            {!list.isLoading && rows.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-slate-500" colSpan={6}>
                  No demo requests yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DemoRow({
  row,
  onStatus,
}: {
  row: DemoSignup;
  onStatus: (status: DemoSignupStatus) => void;
}): JSX.Element {
  return (
    <tr className={`border-t border-slate-100 dark:border-white/10 ${row.seenAt ? "" : "bg-amber-50/70 dark:bg-amber-500/10"}`}>
      <td className="px-3 py-3 align-top text-xs text-slate-500">
        {new Date(row.createdAt).toLocaleString()}
        {!row.seenAt ? <div className="mt-1 font-semibold text-amber-700">New</div> : null}
      </td>
      <td className="px-3 py-3 align-top">
        <div className="font-semibold text-slate-900 dark:text-white">{row.restaurantName}</div>
        <div className="text-slate-500">
          {row.fullName}
          {row.roleTitle ? ` · ${row.roleTitle}` : ""}
        </div>
        <div className="text-xs text-slate-400">
          {[row.restaurantType, row.city, row.country].filter(Boolean).join(" · ")}
        </div>
        {row.address ? <div className="text-xs text-slate-400">{row.address}</div> : null}
        <div className="mt-1 text-xs text-slate-500">
          {[
            row.branchCount != null ? `${row.branchCount} branch${row.branchCount === 1 ? "" : "es"}` : null,
            row.tableCount != null ? `${row.tableCount} tables` : null,
            row.staffCount != null ? `${row.staffCount} staff` : null,
            row.currentSystem,
          ]
            .filter(Boolean)
            .join(" · ")}
        </div>
        {row.interests ? <div className="mt-1 text-xs text-slate-500">Wants: {row.interests}</div> : null}
        {row.message ? <div className="mt-1 text-xs text-slate-500">{row.message}</div> : null}
      </td>
      <td className="px-3 py-3 align-top">
        <div>{row.email}</div>
        <div className="text-slate-500">{row.phone}</div>
        {row.preferredContact ? (
          <div className="text-xs text-slate-400">Prefers {row.preferredContact}</div>
        ) : null}
      </td>
      <td className="px-3 py-3 align-top">
        <code className="rounded bg-slate-100 px-2 py-1 text-xs dark:bg-white/10">
          {row.tempPassword ?? "—"}
        </code>
      </td>
      <td className="px-3 py-3 align-top">
        <select
          className="rounded-lg border border-slate-200 px-2 py-1 text-xs dark:border-white/10 dark:bg-transparent"
          value={row.status}
          onChange={(e) => onStatus(e.target.value as DemoSignupStatus)}
        >
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </td>
      <td className="px-3 py-3 align-top">
        {row.organizationId ? (
          <Link className="text-teal-700 underline dark:text-teal-300" to={`/super-admin/businesses/${row.organizationId}`}>
            Open business
          </Link>
        ) : (
          "—"
        )}
      </td>
    </tr>
  );
}
