import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { applyOrgModuleCeiling, canManageOrgUsers, permissionsForPopsRole } from "@platform/contracts";
import { fetchEducationModules } from "../../education/api/education";
import { getNavItemsForSystem } from "../../lib/businessSystems";
import { prefetchPopsPath } from "../../lib/routePrefetch";
import { useActiveSystemId } from "../../hooks/useActiveSystemId";
import { useSessionStore } from "../../stores/sessionStore";
import { usePopsStore } from "../../stores/popsStore";
import { amberPillActiveClass, pillInactiveClass } from "../lib/themeClasses";
import { isTaxAuthorityEnabled, useTaxAuthorityFeatures } from "../hooks/useTaxAuthorityFeatures";
import {
  isAiCameraMonitoringActive,
  isAiCameraNavPath,
  useAiCameraFeatures,
} from "../hooks/useAiCameraFeatures";
import { useOrgModuleCeiling } from "../hooks/useOrgModuleCeiling";
import { filterNavItemsByPermissions } from "../lib/roleAccess";
import { type PopsNavGroup, type PopsNavItem } from "../spec/modules";
import { PopsNavIcon } from "./popsNavIcons";

function warmLink(to: string): void {
  prefetchPopsPath(to);
}

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  [
    "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-semibold transition",
    isActive
      ? "bg-[var(--nav-active,var(--brand))] text-[color:var(--nav-active-fg,var(--brand-fg,var(--ink)))] shadow-sm"
      : "text-[color:var(--sidebar-fg,var(--ink))] hover:bg-[color-mix(in_srgb,var(--sidebar-fg,#172033)_10%,transparent)] dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:text-white",
  ].join(" ");

const childNavLinkClass = ({ isActive }: { isActive: boolean }) =>
  [
    "relative flex items-center gap-2 rounded-md py-1.5 pl-7 pr-2 text-[12px] font-medium transition",
    isActive
      ? "font-semibold text-[color:var(--nav-active,var(--brand-dark))] before:absolute before:left-2.5 before:h-1.5 before:w-1.5 before:rounded-full before:bg-[var(--pos-accent,var(--brand))] dark:text-amber-300"
      : "text-[color:var(--sidebar-muted,var(--muted))] hover:bg-[color-mix(in_srgb,var(--sidebar-fg,#172033)_10%,transparent)] hover:text-[color:var(--sidebar-fg,var(--ink))] before:absolute before:left-2.5 before:h-1 before:w-1 before:rounded-full before:bg-[var(--sidebar-line,var(--line))] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
  ].join(" ");

const mobilePillClass = ({ isActive }: { isActive: boolean }) =>
  [
    "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap",
    isActive
      ? "bg-[var(--nav-active,var(--brand))] text-[color:var(--nav-active-fg,var(--brand-fg,var(--ink)))]"
      : "bg-[var(--card,#ffffff)] text-[color:var(--ink)] ring-1 ring-[color:var(--line)] dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700",
  ].join(" ");

function groupPaths(group: PopsNavGroup): string[] {
  return group.children.map((c) => c.path);
}

function isGroupActive(group: PopsNavGroup, pathname: string): boolean {
  return groupPaths(group).some((p) => pathname === `/pops/${p}` || pathname.startsWith(`/pops/${p}/`));
}

function PopsNavGroupSidebar({
  group,
  onNavigate,
}: {
  group: PopsNavGroup;
  onNavigate?: () => void;
}): JSX.Element {
  const { pathname } = useLocation();
  const active = isGroupActive(group, pathname);
  const [open, setOpen] = useState(active);

  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);

  return (
    <div className="py-0.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={[
          "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-semibold transition",
          active
            ? "bg-[var(--nav-active,var(--bg))] text-[color:var(--nav-active-fg,var(--ink))] ring-1 ring-[color:var(--pos-accent,var(--brand))]/40 dark:bg-slate-800 dark:text-white dark:ring-slate-600"
            : "text-[color:var(--sidebar-fg,var(--ink))] hover:bg-[color-mix(in_srgb,var(--sidebar-fg,#172033)_10%,transparent)] dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:text-white",
        ].join(" ")}
        aria-expanded={open}
      >
        <PopsNavIcon label={group.label} className="h-4 w-4" />
        <span className="min-w-0 flex-1 truncate text-left">{group.label}</span>
        <svg
          className={`h-3.5 w-3.5 shrink-0 text-[color:var(--muted)] transition-transform ${open ? "rotate-180" : ""}`}
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>
      {open ? (
        <div className="ml-4 mt-0.5 space-y-0.5 border-l-2 border-[color:var(--line)] pl-1 dark:border-slate-600">
          {group.children.map((child) => (
            <NavLink
              key={child.path}
              to={`/pops/${child.path}`}
              end
              className={childNavLinkClass}
              onPointerEnter={() => warmLink(`/pops/${child.path}`)}
              onFocus={() => warmLink(`/pops/${child.path}`)}
              onClick={() => onNavigate?.()}
            >
              {child.label}
            </NavLink>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PopsNavGroupMobile({ group }: { group: PopsNavGroup }): JSX.Element {
  const { pathname } = useLocation();
  const active = isGroupActive(group, pathname);
  const [open, setOpen] = useState(active);

  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={[
          "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap",
          active || open ? amberPillActiveClass : pillInactiveClass,
        ].join(" ")}
        aria-expanded={open}
      >
        {group.label} ▾
      </button>
      {open
        ? group.children.map((child) => (
            <NavLink key={child.path} to={`/pops/${child.path}`} end className={mobilePillClass}>
              {child.label}
            </NavLink>
          ))
        : null}
    </>
  );
}

function renderSidebarItem(item: PopsNavItem, onNavigate?: () => void): JSX.Element {
  if (item.type === "link") {
    const to = `/pops/${item.path}`;
    return (
      <NavLink
        key={item.path}
        to={to}
        className={navLinkClass}
        onPointerEnter={() => warmLink(to)}
        onFocus={() => warmLink(to)}
        onClick={() => onNavigate?.()}
      >
        <PopsNavIcon label={item.label} className="h-4 w-4" />
        <span className="truncate">{item.label}</span>
      </NavLink>
    );
  }
  return <PopsNavGroupSidebar key={item.label} group={item} onNavigate={onNavigate} />;
}

function renderMobileItem(item: PopsNavItem): JSX.Element {
  if (item.type === "link") {
    return (
      <NavLink key={item.path} to={`/pops/${item.path}`} className={mobilePillClass}>
        {item.label}
      </NavLink>
    );
  }
  return <PopsNavGroupMobile key={item.label} group={item} />;
}

function isTaxNavPath(path: string): boolean {
  return path === "tax" || path.startsWith("tax/");
}

function stripTaxNavItems(items: PopsNavItem[]): PopsNavItem[] {
  return items
    .map((item) => {
      if (item.type === "link") return isTaxNavPath(item.path) ? null : item;
      const children = item.children.filter((c) => !isTaxNavPath(c.path));
      if (children.length === 0) return null;
      return { ...item, children };
    })
    .filter((item): item is PopsNavItem => item != null);
}

function stripAiCameraNavItems(items: PopsNavItem[]): PopsNavItem[] {
  return items
    .map((item) => {
      if (item.type === "link") return isAiCameraNavPath(item.path) ? null : item;
      const children = item.children.filter((c) => !isAiCameraNavPath(c.path));
      if (children.length === 0) return null;
      return { ...item, children };
    })
    .filter((item): item is PopsNavItem => item != null);
}

function useSystemNavItems(): PopsNavItem[] {
  const systemId = useActiveSystemId();
  const jwtPermissions = useSessionStore((s) => s.claims?.permissions ?? []);
  const navAllowlist = useSessionStore((s) => s.claims?.navAllowlist);
  const displayRole = usePopsStore((s) => s.displayRole);
  const taxFeatures = useTaxAuthorityFeatures();
  const taxEnabled = isTaxAuthorityEnabled(taxFeatures.data);
  const aiCameraFeatures = useAiCameraFeatures();
  const aiCameraActive = isAiCameraMonitoringActive(aiCameraFeatures.data);
  const orgCeiling = useOrgModuleCeiling();

  const educationModulesQuery = useQuery({
    queryKey: ["education", "modules"],
    queryFn: fetchEducationModules,
    enabled: systemId === "education",
    staleTime: 60_000,
  });

  return useMemo(() => {
    const items = getNavItemsForSystem(systemId, {
      educationModules:
        systemId === "education" && educationModulesQuery.data
          ? educationModulesQuery.data
          : null,
    });
    // Admins can preview another role's workspace; everyone else is locked to JWT permissions.
    const isAdminPreview = jwtPermissions.includes("*") || canManageOrgUsers(jwtPermissions);
    const roleOrJwt = isAdminPreview ? permissionsForPopsRole(displayRole) : jwtPermissions;
    // Prefer live Super Admin ceiling so module hide/show applies without waiting for re-login.
    // Fallback: clamp with JWT permissions (baked in at login/refresh).
    const ceiling =
      orgCeiling.status === "ok"
        ? orgCeiling.enabledModules
        : jwtPermissions.includes("*")
          ? null
          : jwtPermissions;
    const permissions = applyOrgModuleCeiling(roleOrJwt, ceiling);
    // Path allowlist only applies to the signed-in membership (not admin role preview).
    const allowlist = isAdminPreview ? null : navAllowlist;
    let filtered = filterNavItemsByPermissions(items, permissions, allowlist);
    // Tax nav only when Super Admin enabled FBR and/or PRA for this business.
    if (!taxEnabled) filtered = stripTaxNavItems(filtered);
    // AI Camera nav only when org-wide monitoring is Active (Allowed + Enabled).
    if (!aiCameraActive) filtered = stripAiCameraNavItems(filtered);
    return filtered;
  }, [
    systemId,
    jwtPermissions,
    displayRole,
    navAllowlist,
    taxEnabled,
    aiCameraActive,
    orgCeiling,
    educationModulesQuery.data,
  ]);
}

export function PopsSidebarNav(props: { onNavigate?: () => void } = {}): JSX.Element {
  const { onNavigate } = props;
  const navItems = useSystemNavItems();
  return (
    <div className="space-y-0.5">{navItems.map((item) => renderSidebarItem(item, onNavigate))}</div>
  );
}

/** @deprecated Prefer drawer sidebar on phone; kept for rare top-level shortcuts. */
export function PopsMobileNav(): JSX.Element {
  const navItems = useSystemNavItems();
  return <>{navItems.map(renderMobileItem)}</>;
}
