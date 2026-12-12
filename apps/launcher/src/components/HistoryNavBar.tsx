import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useNavigationHistory } from "../hooks/useNavigationHistory";
import { businessLogoLetter } from "../lib/businessLogoLetter";
import { isSingleSystemEdition } from "../lib/edition";
import { isSuperAdminClaims } from "../lib/jwt";
import { SOFTWARE_VENDOR_NAME } from "../lib/productBrand";
import { fetchBusinessProfile } from "../pops/api/operations";
import {
  isPosFullscreenOpen,
  POS_FULLSCREEN_OPEN_EVENT,
} from "../pops/lib/posTopExperience";
import { useSessionStore } from "../stores/sessionStore";
import { useSystemStore } from "../stores/systemStore";
import { usePopsStore } from "../stores/popsStore";
import { UserProfileMenu } from "../pops/components/UserProfileMenu";
import { OnlineStatusDot } from "./OnlineStatusDot";
import { ThemeToggle } from "./ThemeToggle";

export function HistoryNavBar(): JSX.Element | null {
  const location = useLocation();
  const navigate = useNavigate();
  const accessToken = useSessionStore((s) => s.accessToken);
  const claims = useSessionStore((s) => s.claims);
  const clearSession = useSessionStore((s) => s.clear);
  const clearBranch = usePopsStore((s) => s.clearBranch);
  const clearSystem = useSystemStore((s) => s.clearSystem);
  const { canGoBack, canGoForward, goBack, goForward } = useNavigationHistory();
  const [posImmersive, setPosImmersive] = useState(() => isPosFullscreenOpen());

  useEffect(() => {
    function onFlag(event: Event): void {
      setPosImmersive(Boolean((event as CustomEvent<{ open?: boolean }>).detail?.open));
    }
    window.addEventListener(POS_FULLSCREEN_OPEN_EVENT, onFlag);
    return () => window.removeEventListener(POS_FULLSCREEN_OPEN_EVENT, onFlag);
  }, []);

  const isSuperAdminLogin =
    location.pathname === "/login" &&
    new URLSearchParams(location.search).get("role") === "super_admin";
  const isSuperAdminArea = location.pathname.startsWith("/super-admin");
  const superAdmin = isSuperAdminClaims(claims);

  const businessProfile = useQuery({
    queryKey: ["operations", "business-profile"],
    queryFn: fetchBusinessProfile,
    enabled: Boolean(accessToken) && !superAdmin && !isSuperAdminArea,
    staleTime: 60_000,
    retry: 1,
  });

  const businessName = businessProfile.data?.name?.trim() || "";
  const centerTitle = superAdmin || isSuperAdminArea ? "Super Admin" : businessName || null;
  const centerLetter = centerTitle ? businessLogoLetter(centerTitle) : null;

  // Locked editions (Restaurant / Store / Pharmacy EXE) never expose Super Admin.
  const showSuperAdminLogin =
    !isSingleSystemEdition() && !accessToken && !isSuperAdminLogin && !isSuperAdminArea;

  const inErpShell =
    Boolean(accessToken) &&
    !isSuperAdminArea &&
    (location.pathname.startsWith("/pops") ||
      location.pathname.startsWith("/pharmacy") ||
      location.pathname.startsWith("/store") ||
      location.pathname.startsWith("/distribution") ||
      location.pathname.startsWith("/education") ||
      location.pathname.startsWith("/mobizone") ||
      location.pathname.startsWith("/embroidery") ||
      location.pathname.startsWith("/taqreeb"));
  const canSwitchSystem = isSuperAdminClaims(claims);

  function switchSystem(): void {
    clearSession();
    clearBranch();
    clearSystem();
    navigate("/", { replace: true });
  }

  // After all hooks — true full-screen POS must cover light-mode top chrome.
  if (posImmersive) return null;
  // Customer QR menu page — no staff chrome.
  if (location.pathname.startsWith("/m/") || location.pathname.startsWith("/r/")) return null;

  return (
    <header className="shell-topbar">
      <div className="flex min-w-0 items-center gap-1 justify-self-start overflow-hidden sm:gap-1.5">
        <button
          type="button"
          className="shell-icon-btn !h-8 !w-auto gap-1 px-2 text-[11px] font-semibold disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:transform-none sm:!w-auto sm:px-2.5 sm:text-xs"
          onClick={goBack}
          disabled={!canGoBack}
          aria-label="Go back"
        >
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          <span className="shell-hide-xs">Back</span>
        </button>
        <button
          type="button"
          className="shell-icon-btn !h-8 !w-auto gap-1 px-2 text-[11px] font-semibold disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:transform-none sm:!w-auto sm:px-2.5 sm:text-xs"
          onClick={goForward}
          disabled={!canGoForward}
          aria-label="Go forward"
        >
          <span className="shell-hide-xs">Forward</span>
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      <div className="min-w-0 justify-self-center px-1 text-center sm:px-2">
        <div className="shell-topbar-brand mx-auto" title={centerTitle ?? SOFTWARE_VENDOR_NAME}>
          <span className="shell-topbar-mark" aria-hidden>
            {centerLetter ?? "Z"}
          </span>
          <span className="truncate text-[11px] font-extrabold tracking-tight text-[color:var(--ink,#0f172a)] sm:text-sm dark:text-amber-100">
            {centerTitle ?? SOFTWARE_VENDOR_NAME}
          </span>
        </div>
      </div>

      <div className="flex min-w-0 items-center justify-end gap-1.5 justify-self-end sm:gap-2">
        {showSuperAdminLogin ? (
          <button
            type="button"
            className="shell-icon-btn !h-8 !w-auto px-2 text-[10px] font-semibold text-[color:var(--brand,#b45309)] sm:px-2.5 sm:text-xs"
            onClick={() => navigate("/login?role=super_admin")}
          >
            <span className="shell-hide-xs">Super Admin</span>
            <span className="sm:hidden">SA</span>
          </button>
        ) : null}
        <OnlineStatusDot />
        <ThemeToggle compact />
        {inErpShell ? (
          <>
            <button
              type="button"
              className="shell-icon-btn !h-8 !w-auto px-2 text-[10px] font-semibold sm:px-2.5 sm:text-xs"
              onClick={() => navigate("/pops/branches")}
            >
              Switch branch
            </button>
            <UserProfileMenu
              showSwitchSystem={canSwitchSystem}
              onSwitchSystem={switchSystem}
            />
          </>
        ) : null}
      </div>
    </header>
  );
}
