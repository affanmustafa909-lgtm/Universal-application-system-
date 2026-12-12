import { Button } from "@platform/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { uploadMenuImage } from "../api/menu";
import { fetchBusinessProfile } from "../api/operations";
import {
  BUSINESS_PROFILE_CHANGED_EVENT,
  loadBusinessProfile,
  saveBusinessProfile,
  type BusinessProfile,
} from "../lib/businessProfileSettings";
import {
  loadBillPrintSettings,
  saveBillPrintSettings,
  type BillPrintSettings,
} from "../lib/billPrintSettings";
import { fieldInputClass, modalBackdropClass, modalPanelClass } from "../lib/themeClasses";
import { prettyNameFromEmail, resolveSessionPrintName } from "../lib/printTicket";
import { MenuImagePicker } from "../ui/MenuImagePicker";
import { loadUserDisplayName, saveUserDisplayName } from "../../lib/userDisplayName";
import { isSuperAdminClaims } from "../../lib/jwt";
import { useSessionStore } from "../../stores/sessionStore";
import { usePopsStore } from "../../stores/popsStore";
import { useSystemStore } from "../../stores/systemStore";
import { getEffectiveSystemLock } from "../../lib/deviceInstall";
import { roleSelectPath } from "../../lib/loginRoles";
import { useActiveSystemId } from "../../hooks/useActiveSystemId";

type ProfileTab = "account" | "business" | "receipt";

const TABS: { id: ProfileTab; label: string }[] = [
  { id: "account", label: "Account" },
  { id: "business", label: "Business" },
  { id: "receipt", label: "Receipt" },
];

export function UserProfileMenu({
  onSwitchSystem,
  showSwitchSystem,
}: {
  onSwitchSystem?: () => void;
  showSwitchSystem?: boolean;
}): JSX.Element {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const claims = useSessionStore((s) => s.claims);
  const email = useSessionStore((s) => s.email);
  const clearSession = useSessionStore((s) => s.clear);
  const clearBranch = usePopsStore((s) => s.clearBranch);
  const branch = usePopsStore((s) => s.branch);
  const displayRole = usePopsStore((s) => s.displayRole);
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
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>("account");
  const [displayName, setDisplayName] = useState(() => loadUserDisplayName(userId) || fallbackName);
  const [profile, setProfile] = useState<BusinessProfile>(() => loadBusinessProfile(branch?.code));
  const [billSettings, setBillSettings] = useState<BillPrintSettings>(() =>
    loadBillPrintSettings(branch?.code),
  );
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const businessQuery = useQuery({
    queryKey: ["operations", "business-profile"],
    queryFn: fetchBusinessProfile,
    staleTime: 60_000,
  });
  const apiBusinessName = businessQuery.data?.name?.trim() || "";

  useEffect(() => {
    setDisplayName(loadUserDisplayName(userId) || fallbackName);
  }, [userId, fallbackName]);

  useEffect(() => {
    setProfile(loadBusinessProfile(branch?.code));
    setBillSettings(loadBillPrintSettings(branch?.code));
    setLogoFile(null);
  }, [branch?.code]);

  useEffect(() => {
    if (!menuOpen) return;
    function onDoc(e: MouseEvent): void {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [menuOpen]);

  function openProfile(tab: ProfileTab = "account"): void {
    setActiveTab(tab);
    setMenuOpen(false);
    setModalOpen(true);
    setNotice(null);
    setError(null);
  }

  function signOut(): void {
    const returnTo = getEffectiveSystemLock() ?? systemId;
    clearSession();
    clearBranch();
    navigate(roleSelectPath(returnTo), { replace: true });
  }

  function saveAccount(): void {
    if (!userId) return;
    saveUserDisplayName(userId, displayName);
    if (email) saveUserDisplayName(email, displayName);
    setNotice("Display name saved.");
  }

  async function handleLogoSelect(file: File | null): Promise<void> {
    if (!file || !branch?.code) return;
    setLogoFile(file);
    setUploading(true);
    setError(null);
    try {
      const imageUrl = await uploadMenuImage(file);
      setProfile((prev) => ({ ...prev, logoUrl: imageUrl }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logo upload failed");
      setLogoFile(null);
    } finally {
      setUploading(false);
    }
  }

  function saveBusinessAndReceipt(): void {
    if (!branch?.code) {
      setError("Select a branch first.");
      return;
    }
    saveBusinessProfile(branch.code, profile);
    saveBillPrintSettings(branch.code, billSettings);
    window.dispatchEvent(new CustomEvent(BUSINESS_PROFILE_CHANGED_EVENT));
    void queryClient.invalidateQueries({ queryKey: ["operations", "business-profile"] });
    setNotice("Business & receipt details saved for this branch.");
  }

  return (
    <>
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

        {menuOpen ? (
          <div
            role="menu"
            className="absolute right-0 z-50 mt-1 w-56 overflow-hidden rounded-xl border border-[color:var(--line)] bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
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
          </div>
        ) : null}
      </div>

      {modalOpen ? (
        <div className={modalBackdropClass} role="presentation" onClick={() => setModalOpen(false)}>
          <div
            className={`${modalPanelClass} max-w-lg`}
            role="dialog"
            aria-modal="true"
            aria-label="User profile"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[color:var(--line)] px-4 py-3 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-[color:var(--ink)] dark:text-white">
                  Profile
                </h2>
                <p className="mt-0.5 text-xs text-[color:var(--muted)]">
                  Account, business, and receipt details
                </p>
              </div>
              <button
                type="button"
                className="rounded-md border border-[color:var(--line)] px-2 py-1 text-xs font-medium text-[color:var(--ink)] hover:bg-[var(--brand-cream)] dark:border-slate-600 dark:text-slate-200"
                onClick={() => setModalOpen(false)}
              >
                Close
              </button>
            </div>

            <div className="flex gap-1 border-b border-[color:var(--line)] px-3 pt-2 dark:border-slate-800">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setNotice(null);
                    setError(null);
                  }}
                  className={
                    activeTab === tab.id
                      ? "rounded-t-md border border-b-0 border-[color:var(--line)] bg-white px-3 py-1.5 text-xs font-semibold text-[color:var(--ink)] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      : "px-3 py-1.5 text-xs font-medium text-[color:var(--muted)] hover:text-[color:var(--ink)]"
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="max-h-[min(70vh,32rem)] overflow-y-auto px-4 py-3">
              {notice ? (
                <p className="mb-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
                  {notice}
                </p>
              ) : null}
              {error ? (
                <p className="mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
                  {error}
                </p>
              ) : null}

              {activeTab === "account" ? (
                <div className="space-y-3">
                  <dl className="grid gap-2 text-xs">
                    <div>
                      <dt className="text-[color:var(--muted)]">Email</dt>
                      <dd className="font-medium text-[color:var(--ink)] dark:text-white">
                        {email || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[color:var(--muted)]">Role</dt>
                      <dd className="font-medium text-[color:var(--ink)] dark:text-white">
                        {displayRole || claims?.role || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[color:var(--muted)]">Branch</dt>
                      <dd className="font-medium text-[color:var(--ink)] dark:text-white">
                        {branch?.name ?? "—"}
                        {branch?.code ? ` (${branch.code})` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[color:var(--muted)]">Organization</dt>
                      <dd className="font-mono text-[11px] text-[color:var(--ink)] dark:text-slate-200">
                        {claims?.organizationId || "—"}
                      </dd>
                    </div>
                  </dl>
                  <label className="block text-xs text-[color:var(--muted)]">
                    Display name (receipts & header)
                    <input
                      className={`${fieldInputClass} mt-1`}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your name"
                    />
                  </label>
                  <Button type="button" onClick={saveAccount}>
                    Save account
                  </Button>
                </div>
              ) : null}

              {activeTab === "business" || activeTab === "receipt" ? (
                <div className="space-y-3">
                  {!branch?.code ? (
                    <p className="text-xs text-amber-800 dark:text-amber-200">
                      Select a branch to edit business / receipt details.
                    </p>
                  ) : (
                    <>
                      <p className="text-[11px] text-[color:var(--muted)]">
                        {activeTab === "receipt"
                          ? "Logo and header text print on customer receipts for this branch."
                          : "Updates apply to this branch. Company name from server is shown below."}
                      </p>
                      <label className="block text-xs text-[color:var(--muted)]">
                        Business name (from server)
                        <input
                          className={`${fieldInputClass} mt-1`}
                          value={apiBusinessName}
                          disabled
                          readOnly
                        />
                      </label>
                      <label className="block text-xs text-[color:var(--muted)]">
                        Receipt header name
                        <input
                          className={`${fieldInputClass} mt-1`}
                          value={billSettings.headerBusinessName}
                          onChange={(e) =>
                            setBillSettings((prev) => ({
                              ...prev,
                              headerBusinessName: e.target.value,
                            }))
                          }
                          placeholder={apiBusinessName || branch.name || "Business name on receipt"}
                        />
                      </label>
                      <label className="block text-xs text-[color:var(--muted)]">
                        Receipt subtitle
                        <input
                          className={`${fieldInputClass} mt-1`}
                          value={billSettings.headerSubtitle}
                          onChange={(e) =>
                            setBillSettings((prev) => ({
                              ...prev,
                              headerSubtitle: e.target.value,
                            }))
                          }
                          placeholder="e.g. Fine dining · Est. 2020"
                        />
                      </label>
                      <MenuImagePicker
                        label="Receipt / business logo"
                        value={profile.logoUrl}
                        previewFile={logoFile}
                        onFileSelect={handleLogoSelect}
                        onClear={() => setProfile((prev) => ({ ...prev, logoUrl: null }))}
                        disabled={uploading}
                      />
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block text-xs text-[color:var(--muted)]">
                          Phone
                          <input
                            className={`${fieldInputClass} mt-1`}
                            value={profile.phone}
                            onChange={(e) =>
                              setProfile((prev) => ({ ...prev, phone: e.target.value }))
                            }
                          />
                        </label>
                        <label className="block text-xs text-[color:var(--muted)]">
                          Tax / NTN
                          <input
                            className={`${fieldInputClass} mt-1`}
                            value={profile.taxId}
                            onChange={(e) =>
                              setProfile((prev) => ({ ...prev, taxId: e.target.value }))
                            }
                          />
                        </label>
                      </div>
                      <label className="block text-xs text-[color:var(--muted)]">
                        Address
                        <input
                          className={`${fieldInputClass} mt-1`}
                          value={profile.address}
                          onChange={(e) =>
                            setProfile((prev) => ({ ...prev, address: e.target.value }))
                          }
                        />
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          onClick={saveBusinessAndReceipt}
                          disabled={uploading}
                        >
                          {uploading ? "Uploading…" : "Save"}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            setModalOpen(false);
                            navigate("/pops/content");
                          }}
                        >
                          Open Content Updation
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            setModalOpen(false);
                            navigate("/pops/settings?tab=printer");
                          }}
                        >
                          Printer / customize
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[color:var(--line)] px-4 py-3 dark:border-slate-800">
              <Button type="button" variant="ghost" className="text-rose-600" onClick={signOut}>
                Sign out
              </Button>
              <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
