import { Button } from "@platform/ui";
import { useQuery } from "@tanstack/react-query";
import { Suspense, useEffect, useState, startTransition } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { RouteFallback } from "../../components/RouteFallback";
import { getBusinessSystem, isRestaurantFamilySystem } from "../../lib/businessSystems";
import { canAccessNavPath } from "../lib/roleAccess";
import { businessLogoLetter } from "../../lib/businessLogoLetter";
import { SOFTWARE_VENDOR_NAME } from "../../lib/productBrand";
import {
  loadUiZoomIndex,
  UI_ZOOM_CHANGED_EVENT,
  UI_ZOOM_DEFAULT_INDEX,
  uiZoomScale,
  type UiZoomChangedDetail,
} from "../../lib/uiZoom";
import { useActiveSystemId } from "../../hooks/useActiveSystemId";
import { SystemRouteGuard } from "../../components/SystemRouteGuard";
import { UiZoomControls } from "../../components/UiZoomControls";
import { VendorBrandMark } from "../../components/VendorBrandMark";
import { useSessionStore } from "../../stores/sessionStore";
import { usePopsStore } from "../../stores/popsStore";
import { useSystemStore } from "../../stores/systemStore";
import { OnlineStatusDot } from "../../components/OnlineStatusDot";
import { ThemeToggle } from "../../components/ThemeToggle";
import { useNavigationHistory } from "../../hooks/useNavigationHistory";
import { PopsAlertCenter } from "../components/PopsAlertCenter";
import { LicencePaymentAlertBanner } from "../components/LicencePaymentAlertBanner";
import { BranchAutoConnect } from "../components/BranchAutoConnect";
import { BranchPrintBootstrap } from "../components/BranchPrintBootstrap";
import { RestaurantAiFloatingWidget } from "../components/RestaurantAiFloatingWidget";
import { UserProfileMenu } from "../components/UserProfileMenu";
import { IconSparkles } from "../components/restaurantAiIcons";
import { fetchBusinessProfile } from "../api/operations";
import { isSuperAdminClaims } from "../../lib/jwt";
import {
  loadPosHeaderVisible,
  POS_HEADER_VISIBLE_EVENT,
} from "../lib/posTopExperience";
import { DistGlobalSearch } from "../../distribution/components/DistGlobalSearch";
import { PopsSidebarNav } from "./PopsNavMenu";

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

function useIsNarrow(maxPx: number): boolean {
  const [narrow, setNarrow] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(`(max-width: ${maxPx}px)`).matches : false,
  );
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${maxPx}px)`);
    const onChange = () => setNarrow(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [maxPx]);
  return narrow;
}

export function PopsShell(): JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const clearSession = useSessionStore((s) => s.clear);
  const claims = useSessionStore((s) => s.claims);
  const clearBranch = usePopsStore((s) => s.clearBranch);
  const branch = usePopsStore((s) => s.branch);
  const displayRole = usePopsStore((s) => s.displayRole);
  const { canGoBack, canGoForward, goBack, goForward } = useNavigationHistory();
  const systemId = useActiveSystemId();
  const system = getBusinessSystem(systemId);
  /** Switch system is Super Admin only — never show inside ERP for tenant users (even universal builds). */
  const canSwitchSystem = isSuperAdminClaims(claims);
  const [sidebarOpen, setSidebarOpen] = useState(readSidebarVisible);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [posHeaderVisible, setPosHeaderVisibleState] = useState(loadPosHeaderVisible);
  const [uiZoomIndex, setUiZoomIndexState] = useState(loadUiZoomIndex);
  const isPhone = useIsNarrow(639);
  const isPosRoute = /\/pos(?:\/|$)/.test(location.pathname);
  const isAssistantRoute = /\/assistant(?:\/|$)/.test(location.pathname);
  /** POS + AI Assistant fill the main pane (less outer chrome padding). */
  const isFillMainRoute = isPosRoute || isAssistantRoute;
  const showHeader = !isPosRoute || posHeaderVisible;
  const effectiveZoomIndex = isPhone ? Math.min(uiZoomIndex, UI_ZOOM_DEFAULT_INDEX) : uiZoomIndex;
  const uiZoom = uiZoomScale(effectiveZoomIndex);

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
    setMobileOpen(false);
  }, [location.pathname]);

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

  function go(to: string, opts?: { replace?: boolean }): void {
    startTransition(() => {
      navigate(to, opts);
    });
  }

  /** Clears the session so `/` shows the system picker instead of bouncing back in. */
  function switchSystem(): void {
    clearSession();
    clearBranch();
    useSystemStore.getState().clearSystem();
    startTransition(() => {
      navigate("/", { replace: true });
    });
  }

  /** Size against the app shell (full content pane), not the window — avoids clipping under the taskbar. */
  const shellBox = {
    zoom: uiZoom,
    width: `${100 / uiZoom}%`,
    height: `${100 / uiZoom}%`,
    maxWidth: `${100 / uiZoom}%`,
    maxHeight: `${100 / uiZoom}%`,
  } as const;

  const brandBlock = (
    <div className="flex min-w-0 items-center gap-3">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br ${system.gradientClass} text-base font-extrabold text-[#F5F0E1] shadow-md`}
        title={brandTitle}
        aria-hidden
      >
        {system.id === "restaurant" ? (
          <img src="/azra-brand/azra-icon.png" alt="" className="h-full w-full object-cover" />
        ) : (
          brandLetter
        )}
      </div>
      <div className="min-w-0">
        <div
          className="truncate text-sm font-extrabold leading-tight text-[color:var(--sidebar-fg,var(--ink))] dark:text-white"
          title={brandTitle}
        >
          {brandTitle}
        </div>
        <div className={`mt-0.5 truncate text-[10px] font-semibold uppercase tracking-[0.14em] ${system.accentClass}`}>
          {system.name}
        </div>
        <div className="mt-0.5 truncate text-[10px] font-bold uppercase tracking-[0.18em] text-[#8E6F43] dark:text-[#C8A45D]">
          {SOFTWARE_VENDOR_NAME}
        </div>
      </div>
    </div>
  );

  const sidebarInner = (opts: { closeable: boolean; onNavigate?: () => void }) => (
    <>
      <div className="shrink-0 border-b border-[color:var(--sidebar-line,var(--line))] bg-[var(--sidebar,#ffffff)] px-4 py-4 dark:border-slate-800 dark:bg-slate-800">
        <div className="flex items-start justify-between gap-2">
          {brandBlock}
          {opts.closeable ? (
            <button
              type="button"
              className="shrink-0 rounded-lg p-1.5 text-[color:var(--sidebar-muted,var(--muted))] transition hover:bg-[var(--nav-active,white)] hover:text-[color:var(--nav-active-fg,var(--ink))] dark:hover:bg-slate-700 dark:hover:text-white"
              aria-label="Close sidebar"
              title="Close sidebar"
              onClick={() => {
                setSidebarOpen(false);
                setMobileOpen(false);
              }}
            >
              <CloseIcon />
            </button>
          ) : null}
        </div>
      </div>
      <nav
        className="pops-sidebar-scroll min-h-0 flex-1 overflow-y-scroll overscroll-contain px-3 py-3"
        aria-label="Module navigation"
      >
        <PopsSidebarNav onNavigate={opts.onNavigate} />
      </nav>
      <div className="shrink-0 border-t border-[color:var(--sidebar-line,var(--line))] bg-[var(--sidebar,#ffffff)] px-4 py-3 dark:border-slate-800 dark:bg-slate-800">
        <VendorBrandMark className="px-1" />
      </div>
    </>
  );

  return (
    <div
      className="flex h-full min-h-0 overflow-hidden bg-[var(--bg)] text-[color:var(--ink)] dark:bg-slate-950 dark:text-slate-100"
      style={shellBox}
    >
      <BranchAutoConnect />
      <BranchPrintBootstrap />
      {sidebarOpen ? (
        <aside className="hidden h-full min-h-0 w-60 shrink-0 flex-col overflow-hidden border-r border-[color:var(--sidebar-line,var(--line))] bg-[var(--sidebar,#ffffff)] text-[color:var(--sidebar-fg,var(--ink))] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 sm:flex">
          {sidebarInner({ closeable: false })}
        </aside>
      ) : null}

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex sm:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="shell-mobile-drawer relative z-10 flex h-full w-[min(18rem,88vw)] flex-col overflow-hidden border-r border-[color:var(--sidebar-line,var(--line))] bg-[var(--sidebar,#ffffff)] text-[color:var(--sidebar-fg,var(--ink))] shadow-2xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
            {sidebarInner({
              closeable: true,
              onNavigate: () => setMobileOpen(false),
            })}
          </aside>
        </div>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {showHeader ? (
          <header className="shell-app-header">
            <div className="shell-app-header-left">
              {isPhone || !sidebarOpen ? (
                <button
                  type="button"
                  className="shell-icon-btn"
                  aria-label={isPhone ? "Open menu" : "Open sidebar"}
                  title={isPhone ? "Open menu" : "Open sidebar"}
                  onClick={() => {
                    if (isPhone) setMobileOpen(true);
                    else setSidebarOpen(true);
                  }}
                >
                  <MenuIcon />
                </button>
              ) : (
                <button
                  type="button"
                  className="shell-icon-btn"
                  aria-label="Close sidebar"
                  title="Close sidebar"
                  onClick={() => setSidebarOpen(false)}
                >
                  <CloseIcon />
                </button>
              )}
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  className="shell-icon-btn disabled:cursor-not-allowed disabled:opacity-40"
                  onClick={goBack}
                  disabled={!canGoBack}
                  aria-label="Go back"
                  title="Back"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="shell-icon-btn disabled:cursor-not-allowed disabled:opacity-40"
                  onClick={goForward}
                  disabled={!canGoForward}
                  aria-label="Go forward"
                  title="Forward"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
              <div className="shell-app-header-meta min-w-0">
                <div className="shell-app-header-title">{branch?.name ?? "—"}</div>
                <div className="shell-app-header-sub">
                  {branch?.city} · Role:{" "}
                  <span className="text-[color:var(--ink)] dark:text-slate-200">{displayRole}</span>
                </div>
              </div>
            </div>

            <div className="shell-app-header-right">
              <VendorBrandMark compact className="hidden lg:block" />
              {systemId === "distribution" ? (
                <div className="hidden min-w-0 max-w-[12rem] lg:block xl:max-w-[16rem]">
                  <DistGlobalSearch />
                </div>
              ) : null}
              <span className="hidden sm:inline-flex">
                <OnlineStatusDot />
              </span>
              <ThemeToggle compact />
              <div className="hidden md:block">
                <UiZoomControls compact />
              </div>
              <PopsAlertCenter />
              {branch ? (
                <button
                  type="button"
                  className="shell-icon-btn !h-8 !w-auto px-2 text-[10px] font-semibold max-sm:hidden sm:px-2.5 sm:text-xs"
                  onClick={() => go("/pops/branches")}
                  title="Switch branch"
                >
                  Switch branch
                </button>
              ) : null}
              {isRestaurantFamilySystem(systemId) &&
              canAccessNavPath("assistant", claims?.permissions ?? []) ? (
                <Button
                  variant="ghost"
                  className="hidden h-8 gap-1 px-2 text-xs md:inline-flex"
                  onClick={() => go("/pops/assistant")}
                >
                  <IconSparkles className="h-3.5 w-3.5" />
                  AZRA AI
                </Button>
              ) : null}
              <UserProfileMenu
                showSwitchSystem={canSwitchSystem}
                onSwitchSystem={switchSystem}
              />
            </div>
          </header>
        ) : isPosRoute ? (
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[color:var(--line)] bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900/30">
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="shell-icon-btn !h-8 !w-auto gap-1 px-2 text-[11px] font-semibold disabled:opacity-40"
                onClick={goBack}
                disabled={!canGoBack}
                aria-label="Go back"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                type="button"
                className="shell-icon-btn !h-8 !w-auto gap-1 px-2 text-[11px] font-semibold disabled:opacity-40"
                onClick={goForward}
                disabled={!canGoForward}
                aria-label="Go forward"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
              <button
                type="button"
                className="inline-flex rounded-lg border border-[color:var(--line)] bg-white p-1.5 text-[color:var(--muted)] sm:hidden dark:border-slate-700"
                aria-label="Open menu"
                onClick={() => setMobileOpen(true)}
              >
                <MenuIcon />
              </button>
              <VendorBrandMark compact />
            </div>
            <div className="flex items-center gap-2">
              <OnlineStatusDot />
              <ThemeToggle compact />
              <div className="hidden sm:block">
                <UiZoomControls compact />
              </div>
              <UserProfileMenu
                showSwitchSystem={canSwitchSystem}
                onSwitchSystem={switchSystem}
              />
            </div>
          </div>
        ) : null}

        <div className="shrink-0">
          <LicencePaymentAlertBanner />
        </div>

        <main
          className={
            isPosRoute
              ? "pops-erp-main pops-erp-main--fill flex min-h-0 flex-1 flex-col overflow-hidden px-0 py-0 md:px-0 md:py-0"
              : isAssistantRoute
                ? "pops-erp-main pops-erp-main--fill flex min-h-0 flex-1 flex-col overflow-hidden px-2 py-2 sm:px-3 sm:py-2.5"
                : "pops-erp-main flex min-h-0 flex-1 flex-col overflow-hidden px-3 py-3 sm:px-4 sm:py-4 md:px-6 md:py-5"
          }
        >
          <div
            className={
              isFillMainRoute
                ? "pops-main-scroll flex min-h-0 flex-1 flex-col overflow-hidden overscroll-contain"
                : "pops-main-scroll flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
            }
          >
            <div
              className={
                isFillMainRoute
                  ? "pops-main-scroll-inner flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
                  : "pops-main-scroll-inner flex min-h-0 min-w-0 flex-1 flex-col pb-[max(5.5rem,calc(env(safe-area-inset-bottom,0px)+4.75rem))]"
              }
            >
              <Suspense fallback={<RouteFallback />}>
                <SystemRouteGuard />
              </Suspense>
            </div>
          </div>
        </main>
      </div>
      {isRestaurantFamilySystem(systemId) ? <RestaurantAiFloatingWidget /> : null}
    </div>
  );
}
