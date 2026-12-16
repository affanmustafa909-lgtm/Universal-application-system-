import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { prettyNameFromEmail, resolveSessionPrintName } from "../lib/printTicket";
import { isSuperAdminClaims } from "../../lib/jwt";
import { useSessionStore } from "../../stores/sessionStore";
import { usePopsStore } from "../../stores/popsStore";
import { useSystemStore } from "../../stores/systemStore";
import { getEffectiveSystemLock } from "../../lib/deviceInstall";
import { roleSelectPath } from "../../lib/loginRoles";
import { useActiveSystemId } from "../../hooks/useActiveSystemId";

type ProfileTab = "account" | "business" | "receipt";

export function UserProfileMenu({
  onSwitchSystem,
  showSwitchSystem,
}: {
  onSwitchSystem?: () => void;
  showSwitchSystem?: boolean;
}): JSX.Element {
  const navigate = useNavigate();
  const claims = useSessionStore((s) => s.claims);
  const email = useSessionStore((s) => s.email);
  const clearSession = useSessionStore((s) => s.clear);
  const clearBranch = usePopsStore((s) => s.clearBranch);
  const systemId = useActiveSystemId();
  const clearSystem = useSystemStore((s) => s.clearSystem);

  const userId = claims?.sub?.trim() || "";
  const fallbackName =
    resolveSessionPrintName(userId) ||
    (email ? prettyNameFromEmail(email) : "") ||
    "User";
  const initials = useMemo(() => {
    const parts = fallbackName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
    return (fallbackName.slice(0, 2) || "U").toUpperCase();
  }, [fallbackName]);

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function place(): void {
      const btn = rootRef.current?.querySelector("button");
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      const width = 224;
      const right = Math.max(8, window.innerWidth - r.right);
      const top = Math.min(r.bottom + 6, window.innerHeight - 8);
      setMenuPos({ top, right: Math.min(right, window.innerWidth - width - 8) });
    }
    place();
    function onDoc(e: MouseEvent): void {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setMenuOpen(false);
    }
    function onKey(e: KeyboardEvent): void {
      if (e.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  function openProfile(tab: ProfileTab = "account"): void {
    setMenuOpen(false);
    navigate(`/pops/profile?tab=${tab}`);
  }

  function signOut(): void {
    const returnTo = getEffectiveSystemLock() ?? systemId;
    clearSession();
    clearBranch();
    navigate(roleSelectPath(returnTo), { replace: true });
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[color:var(--line)] bg-white pl-0.5 pr-2 text-xs font-semibold text-[color:var(--ink)] transition hover:border-[color:var(--brand)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        title="Profile"
        onClick={() => setMenuOpen((v) => !v)}
      >
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[color:var(--brand)] text-[10px] font-bold text-[color:var(--brand-fg,var(--ink))]">
          {initials}
        </span>
        <span className="hidden max-w-[7rem] truncate sm:inline">{fallbackName}</span>
      </button>

      {menuOpen && menuPos
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              style={{ top: menuPos.top, right: menuPos.right }}
              className="fixed z-[400] w-56 overflow-hidden rounded-xl border border-[color:var(--line)] bg-white py-1 shadow-xl dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="border-b border-[color:var(--line)] px-3 py-2 dark:border-slate-800">
                <div className="truncate text-xs font-semibold text-[color:var(--ink)] dark:text-white">
                  {fallbackName}
                </div>
                <div className="truncate text-[10px] text-[color:var(--muted)]">{email || "—"}</div>
              </div>
              <button
                type="button"
                role="menuitem"
                className="block w-full px-3 py-2 text-left text-xs font-medium text-[color:var(--ink)] hover:bg-[var(--bg)] dark:text-slate-100 dark:hover:bg-slate-800"
                onClick={() => openProfile("account")}
              >
                My profile
              </button>
              <button
                type="button"
                role="menuitem"
                className="block w-full px-3 py-2 text-left text-xs font-medium text-[color:var(--ink)] hover:bg-[var(--bg)] dark:text-slate-100 dark:hover:bg-slate-800"
                onClick={() => openProfile("business")}
              >
                Business info
              </button>
              <button
                type="button"
                role="menuitem"
                className="block w-full px-3 py-2 text-left text-xs font-medium text-[color:var(--ink)] hover:bg-[var(--bg)] dark:text-slate-100 dark:hover:bg-slate-800"
                onClick={() => openProfile("receipt")}
              >
                Receipt logo & info
              </button>
              {showSwitchSystem && onSwitchSystem ? (
                <button
                  type="button"
                  role="menuitem"
                  className="block w-full px-3 py-2 text-left text-xs font-medium text-[color:var(--ink)] hover:bg-[var(--bg)] dark:text-slate-100 dark:hover:bg-slate-800"
                  onClick={() => {
                    setMenuOpen(false);
                    onSwitchSystem();
                  }}
                >
                  Switch system
                </button>
              ) : null}
              {isSuperAdminClaims(claims) ? (
                <button
                  type="button"
                  role="menuitem"
                  className="block w-full px-3 py-2 text-left text-xs font-medium text-[color:var(--ink)] hover:bg-[var(--bg)] dark:text-slate-100 dark:hover:bg-slate-800"
                  onClick={() => {
                    setMenuOpen(false);
                    clearSystem();
                    navigate("/super-admin");
                  }}
                >
                  Super Admin
                </button>
              ) : null}
              <button
                type="button"
                role="menuitem"
                className="block w-full px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-[var(--bg)] dark:text-rose-400 dark:hover:bg-slate-800"
                onClick={() => {
                  setMenuOpen(false);
                  signOut();
                }}
              >
                Sign out
              </button>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
