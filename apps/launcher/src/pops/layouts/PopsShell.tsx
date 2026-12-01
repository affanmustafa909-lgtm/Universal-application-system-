import { Button } from "@platform/ui";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getBusinessSystem } from "../../lib/businessSystems";
import { resolveAssignedBusinessSystemId } from "../../lib/assignedSystem";
import { businessLogoLetter } from "../../lib/businessLogoLetter";
import { getEffectiveSystemLock, getInstalledSystemId } from "../../lib/deviceInstall";
import { roleSelectPath } from "../../lib/loginRoles";
import { SOFTWARE_VENDOR_NAME } from "../../lib/productBrand";
import {
  loadUiZoomIndex,
  UI_ZOOM_CHANGED_EVENT,
  uiZoomScale,
  type UiZoomChangedDetail,
} from "../../lib/uiZoom";
import { useActiveSystemId } from "../../hooks/useActiveSystemId";
import { SystemRouteGuard } from "../../components/SystemRouteGuard";
import { UiZoomControls } from "../../components/UiZoomControls";
import { VendorBrandMark } from "../../components/VendorBrandMark";
import { useSessionStore } from "../../stores/sessionStore";
import { usePopsStore } from "../../stores/popsStore";
import { ThemeToggle } from "../../components/ThemeToggle";
import { LiveServerBadge } from "../../components/LiveServerBadge";
import { PopsAlertCenter } from "../components/PopsAlertCenter";
import { LicencePaymentAlertBanner } from "../components/LicencePaymentAlertBanner";
import { BranchAutoConnect } from "../components/BranchAutoConnect";
import { BranchPrintBootstrap } from "../components/BranchPrintBootstrap";
import { fetchBusinessProfile } from "../api/operations";
import {
  loadPosHeaderVisible,
  POS_HEADER_VISIBLE_EVENT,
} from "../lib/posTopExperience";
import { DistGlobalSearch } from "../../distribution/components/DistGlobalSearch";
import { useConnectivity } from "../../hooks/useConnectivity";
import { useDataModeStore } from "../../stores/dataModeStore";
import { PopsMobileNav, PopsSidebarNav } from "./PopsNavMenu";

const SIDEBAR_STORAGE_KEY = "pops-sidebar-visible";

function CloseIcon(): JSX.Element {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

function MenuIcon(): JSX.Element {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

function readSidebarVisible(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

export function PopsShell(): JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const clearSession = useSessionStore((s) => s.clear);
  const claims = useSessionStore((s) => s.claims);
  const clearBranch = usePopsStore((s) => s.clearBranch);
  const branch = usePopsStore((s) => s.branch);
  const displayRole = usePopsStore((s) => s.displayRole);
  const offlineSession = useSessionStore((s) => s.offlineSession);
  const connectionMode = useDataModeStore((s) => s.connectionMode);
  const online = useConnectivity();
  const showOffline =
    !online || offlineSession || connectionMode === "local_only";
  const systemId = useActiveSystemId();
  const system = getBusinessSystem(systemId);
  const assignedSystemId = resolveAssignedBusinessSystemId(claims, {
    preferred: systemId ?? getInstalledSystemId(),
  });
  const systemLocked =
    assignedSystemId != null
      ? assignedSystemId !== "restaurant"
      : Boolean(getEffectiveSystemLock());
  const [sidebarOpen, setSidebarOpen] = useState(readSidebarVisible);
  const [posHeaderVisible, setPosHeaderVisibleState] = useState(loadPosHeaderVisible);
  const [uiZoomIndex, setUiZoomIndexState] = useState(loadUiZoomIndex);
  const isPosRoute = /\/pos(?:\/|$)/.test(location.pathname);
  const showHeader = !isPosRoute || posHeaderVisible;
  const uiZoom = uiZoomScale(uiZoomIndex);

  const businessProfile = useQuery({
    queryKey: ["operations", "business-profile"],
    queryFn: fetchBusinessProfile,
    staleTime: 60_000,
    retry: 1,
  });
  const businessName = businessProfile.data?.name?.trim() || "";
  const brandTitle = businessName || system.name;
  const brandLetter = businessName ? businessLogoLetter(businessName) : system.iconLetter;

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarOpen));
    } catch {
      // ignore storage errors
    }
  }, [sidebarOpen]);

  useEffect(() => {
    function onHeaderVisible(event: Event): void {
      const visible = Boolean((event as CustomEvent<{ visible?: boolean }>).detail?.visible);
      setPosHeaderVisibleState(visible);
    }
    window.addEventListener(POS_HEADER_VISIBLE_EVENT, onHeaderVisible);
    return () => window.removeEventListener(POS_HEADER_VISIBLE_EVENT, onHeaderVisible);
  }, []);

  useEffect(() => {
    function onZoomChanged(event: Event): void {
      const detail = (event as CustomEvent<UiZoomChangedDetail>).detail;
      if (typeof detail?.index === "number") setUiZoomIndexState(detail.index);
      else setUiZoomIndexState(loadUiZoomIndex());
    }
    window.addEventListener(UI_ZOOM_CHANGED_EVENT, onZoomChanged);
    return () => window.removeEventListener(UI_ZOOM_CHANGED_EVENT, onZoomChanged);
  }, []);

  // Lock document scroll so only sidebar + main panes scroll (avoids a 2nd browser scrollbar).
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prev = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      htmlHeight: html.style.height,
      bodyHeight: body.style.height,
    };
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.height = "100%";
    body.style.height = "100%";
    return () => {
      html.style.overflow = prev.htmlOverflow;
      body.style.overflow = prev.bodyOverflow;
      html.style.height = prev.htmlHeight;
      body.style.height = prev.bodyHeight;
    };
  }, []);

  function signOut(): void {
    // The device stays bound to its installed system, so sign-out returns to
    // this system's role/login screen — never the picker or Super Admin login.
    const returnTo = getEffectiveSystemLock() ?? systemId;
    clearSession();
    clearBranch();
    navigate(roleSelectPath(returnTo), { replace: true });
  }

  // CSS `zoom` scales layout size; compensate so the shell still fits one viewport
  // (otherwise the browser gets a second scrollbar that moves with the main pane).
  const shellBox = {
    zoom: uiZoom,
    width: `${100 / uiZoom}dvw`,
    height: `${100 / uiZoom}dvh`,
    maxWidth: `${100 / uiZoom}dvw`,
    maxHeight: `${100 / uiZoom}dvh`,
  } as const;

  return (
    <div
      className="flex overflow-hidden bg-[var(--bg)] text-[color:var(--ink)] dark:bg-slate-950 dark:text-slate-100"
      style={shellBox}
    >
      <BranchAutoConnect />
      <BranchPrintBootstrap />
      {sidebarOpen ? (
        <aside className="hidden h-full min-h-0 w-60 shrink-0 flex-col overflow-hidden border-r border-[color:var(--sidebar-line,var(--line))] bg-[var(--sidebar,#ffffff)] text-[color:var(--sidebar-fg,var(--ink))] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 sm:flex">
          <div className="shrink-0 border-b border-[color:var(--sidebar-line,var(--line))] bg-[var(--sidebar,#ffffff)] px-4 py-4 dark:border-slate-800 dark:bg-slate-800">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${system.gradientClass} text-base font-extrabold text-slate-950 shadow-md`}
                  title={brandTitle}
                  aria-hidden
                >
                  {brandLetter}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-extrabold leading-tight text-[color:var(--sidebar-fg,var(--ink))] dark:text-white" title={brandTitle}>
                    {brandTitle}
                  </div>
                  <div className={`mt-0.5 truncate text-[10px] font-semibold uppercase tracking-[0.14em] ${system.accentClass}`}>
                    {system.name}
                  </div>
                  <div className="mt-0.5 truncate text-[10px] font-bold uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300">
                    {SOFTWARE_VENDOR_NAME}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="shrink-0 rounded-lg p-1.5 text-[color:var(--sidebar-muted,var(--muted))] transition hover:bg-[var(--nav-active,white)] hover:text-[color:var(--nav-active-fg,var(--ink))] dark:hover:bg-slate-700 dark:hover:text-white"
                aria-label="Close sidebar"
                title="Close sidebar"
                onClick={() => setSidebarOpen(false)}
              >
                <CloseIcon />
              </button>
            </div>
          </div>
          <nav
            className="pops-sidebar-scroll min-h-0 flex-1 overflow-y-scroll overscroll-contain px-3 py-3"
            aria-label="Module navigation"
          >
            <PopsSidebarNav />
          </nav>
          <div className="shrink-0 border-t border-[color:var(--sidebar-line,var(--line))] bg-[var(--sidebar,#ffffff)] px-4 py-3 dark:border-slate-800 dark:bg-slate-800">
            <VendorBrandMark className="mb-2 px-1" />
            <button
              type="button"
              onClick={() => navigate("/pops/sync")}
              className="w-full rounded-lg border border-[color:var(--sidebar-line,var(--line))] bg-[var(--card,#ffffff)] px-3 py-2 text-left transition hover:border-[color:var(--brand)] dark:border-slate-600 dark:bg-slate-700"
              title="Open Connection & Sync"
            >
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  {showOffline ? null : (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--success)] opacity-40" />
                  )}
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      showOffline ? "bg-amber-500" : "bg-[var(--success)]"
                    }`}
                  />
                </span>
                <span className="text-[11px] font-semibold text-[color:var(--ink)] dark:text-slate-100">
                  {showOffline ? "Offline" : "Online"}
                </span>
              </div>
              <p className="mt-1 text-[10px] font-medium leading-relaxed text-[color:var(--muted)] dark:text-slate-300">
                {showOffline
                  ? connectionMode === "local_only"
                    ? "Local only · SQLite queue"
                    : "SQLite · sync when online"
                  : "SQLite · sync outbox"}
              </p>
            </button>
          </div>
        </aside>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {showHeader ? (
          <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--line)] bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900/30 md:px-6">
            <div className="flex min-w-0 items-center gap-3">
              {!sidebarOpen ? (
                <button
                  type="button"
                  className="hidden rounded-lg border border-[color:var(--line)] bg-white p-2 text-[color:var(--muted)] transition hover:border-[color:var(--brand)] hover:bg-[var(--bg)] hover:text-[color:var(--ink)] dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-white sm:inline-flex"
                  aria-label="Open sidebar"
                  title="Open sidebar"
                  onClick={() => setSidebarOpen(true)}
                >
                  <MenuIcon />
                </button>
              ) : null}
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-[color:var(--ink)] dark:text-white">{branch?.name ?? "—"}</div>
                <div className="text-xs text-[color:var(--muted)] dark:text-slate-400">
                  {branch?.city} · Role: <span className="text-[color:var(--ink)] dark:text-slate-200">{displayRole}</span>
                </div>
              </div>
            </div>
            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2">
              <VendorBrandMark compact className="mr-1 hidden sm:block" />
              {systemId === "distribution" ? <DistGlobalSearch /> : null}
              <LiveServerBadge compact />
              <UiZoomControls compact />
              <ThemeToggle compact />
              <PopsAlertCenter />
              <Button variant="ghost" className="text-xs" onClick={() => navigate("/pops/branches")}>
                Switch branch
              </Button>
              {systemLocked ? null : (
                <Button variant="ghost" className="text-xs" onClick={() => navigate("/")}>
                  Switch system
                </Button>
              )}
              <Button variant="ghost" className="text-xs" onClick={() => navigate("/platform")}>
                Module runtime
              </Button>
              <Button variant="ghost" className="text-xs" onClick={signOut}>
                Sign out
              </Button>
            </div>
          </header>
        ) : isPosRoute ? (
          /* POS can hide the full header — keep zoom reachable in a slim strip. */
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[color:var(--line)] bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900/30">
            <VendorBrandMark compact />
            <div className="flex items-center gap-2">
              <LiveServerBadge compact />
              <UiZoomControls compact />
            </div>
          </div>
        ) : null}

        <div className="shrink-0">
          <LicencePaymentAlertBanner />
        </div>

        <div className="shrink-0 border-b border-[color:var(--line)] bg-[var(--bg)] px-2 py-2 sm:hidden dark:border-slate-800 dark:bg-slate-900/50">
          <div className="flex gap-1 overflow-x-auto pb-1">
            <PopsMobileNav />
          </div>
        </div>

        <main
          className={
            isPosRoute
              ? "flex min-h-0 flex-1 flex-col overflow-hidden px-0 py-0 md:px-0 md:py-0"
              : "flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-4 md:px-6 md:py-5"
          }
        >
          <div className="pops-main-scroll flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
            <div className="pops-main-scroll-inner flex min-h-0 min-w-0 flex-1 flex-col">
              <SystemRouteGuard />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
