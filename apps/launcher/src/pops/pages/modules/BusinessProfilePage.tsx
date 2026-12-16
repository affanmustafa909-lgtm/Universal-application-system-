import { Button } from "@platform/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { uploadMenuImage } from "../../api/menu";
import { fetchBusinessProfile } from "../../api/operations";
import {
  BUSINESS_PROFILE_CHANGED_EVENT,
  loadBusinessProfile,
  saveBusinessProfile,
  type BusinessProfile,
} from "../../lib/businessProfileSettings";
import {
  loadBillPrintSettings,
  saveBillPrintSettings,
  type BillPrintSettings,
} from "../../lib/billPrintSettings";
import { fieldInputClass, panelClass } from "../../lib/themeClasses";
import { prettyNameFromEmail, resolveSessionPrintName } from "../../lib/printTicket";
import { MenuImagePicker } from "../../ui/MenuImagePicker";
import { PageHeader } from "../../ui/PageHeader";
import { loadUserDisplayName, saveUserDisplayName } from "../../../lib/userDisplayName";
import { useSessionStore } from "../../../stores/sessionStore";
import { usePopsStore } from "../../../stores/popsStore";
import { getEffectiveSystemLock } from "../../../lib/deviceInstall";
import { roleSelectPath } from "../../../lib/loginRoles";
import { useActiveSystemId } from "../../../hooks/useActiveSystemId";

type ProfileTab = "account" | "business" | "receipt";

const TABS: { id: ProfileTab; label: string; hint: string }[] = [
  { id: "account", label: "Account", hint: "Your name on receipts and the header" },
  { id: "business", label: "Business info", hint: "Phone, address, and tax ID for this branch" },
  { id: "receipt", label: "Receipt logo & info", hint: "Logo and header text printed on bills" },
];

function parseTab(raw: string | null): ProfileTab {
  if (raw === "business" || raw === "receipt" || raw === "account") return raw;
  return "account";
}

export function BusinessProfilePage(): JSX.Element {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const claims = useSessionStore((s) => s.claims);
  const email = useSessionStore((s) => s.email);
  const clearSession = useSessionStore((s) => s.clear);
  const clearBranch = usePopsStore((s) => s.clearBranch);
  const branch = usePopsStore((s) => s.branch);
  const displayRole = usePopsStore((s) => s.displayRole);
  const systemId = useActiveSystemId();

  const activeTab = parseTab(searchParams.get("tab"));
  const userId = claims?.sub?.trim() || "";
  const fallbackName =
    resolveSessionPrintName(userId) ||
    (email ? prettyNameFromEmail(email) : "") ||
    "User";

  const [displayName, setDisplayName] = useState(() => loadUserDisplayName(userId) || fallbackName);
  const [profile, setProfile] = useState<BusinessProfile>(() => loadBusinessProfile(branch?.code));
  const [billSettings, setBillSettings] = useState<BillPrintSettings>(() =>
    loadBillPrintSettings(branch?.code),
  );
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const businessQuery = useQuery({
    queryKey: ["operations", "business-profile"],
    queryFn: fetchBusinessProfile,
    staleTime: 60_000,
  });
  const apiBusinessName = businessQuery.data?.name?.trim() || "";

  const tabMeta = useMemo(
    () => TABS.find((t) => t.id === activeTab) ?? TABS[0]!,
    [activeTab],
  );

  useEffect(() => {
    setDisplayName(loadUserDisplayName(userId) || fallbackName);
  }, [userId, fallbackName]);

  useEffect(() => {
    setProfile(loadBusinessProfile(branch?.code));
    setBillSettings(loadBillPrintSettings(branch?.code));
    setLogoFile(null);
  }, [branch?.code]);

  function setActiveTab(id: ProfileTab): void {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", id);
        return next;
      },
      { replace: true },
    );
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
    setError(null);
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
    setNotice(
      activeTab === "receipt"
        ? "Receipt logo & info saved for this branch."
        : "Business info saved for this branch.",
    );
    setError(null);
  }

  return (
    <div className="erp-page-stack mx-auto w-full max-w-3xl">
      <PageHeader
        title="Business profile"
        subtitle="Account, business details, and receipt logo for this branch."
        actions={
          <Button type="button" variant="ghost" className="text-rose-600" onClick={signOut}>
            Sign out
          </Button>
        }
      />

      <div className="flex flex-wrap gap-1 rounded-xl border border-[color:var(--line)] bg-[var(--brand-cream)] p-1 dark:border-slate-800 dark:bg-slate-950/50">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={
              activeTab === tab.id
                ? "rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[color:var(--ink)] shadow-sm dark:bg-slate-900 dark:text-white"
                : "rounded-lg px-3 py-2 text-xs font-medium text-[color:var(--muted)] hover:text-[color:var(--ink)] dark:hover:text-white"
            }
          >
            {tab.label}
          </button>
        ))}
      </div>

      <p className="text-xs text-[color:var(--muted)]">{tabMeta.hint}</p>

      {notice ? (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
          {error}
        </p>
      ) : null}

      {activeTab === "account" ? (
        <section className={`${panelClass} space-y-4 p-4 sm:p-5`}>
          <h2 className="text-sm font-semibold text-[color:var(--ink)] dark:text-white">Account</h2>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-[color:var(--muted)]">Email</dt>
              <dd className="mt-0.5 font-medium text-[color:var(--ink)] dark:text-white">
                {email || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[color:var(--muted)]">Role</dt>
              <dd className="mt-0.5 font-medium text-[color:var(--ink)] dark:text-white">
                {displayRole || claims?.role || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[color:var(--muted)]">Branch</dt>
              <dd className="mt-0.5 font-medium text-[color:var(--ink)] dark:text-white">
                {branch?.name ?? "—"}
                {branch?.code ? ` (${branch.code})` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[color:var(--muted)]">Organization</dt>
              <dd className="mt-0.5 break-all font-mono text-[11px] text-[color:var(--ink)] dark:text-slate-200">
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
        </section>
      ) : null}

      {activeTab === "business" || activeTab === "receipt" ? (
        <section className={`${panelClass} space-y-4 p-4 sm:p-5`}>
          <h2 className="text-sm font-semibold text-[color:var(--ink)] dark:text-white">
            {activeTab === "receipt" ? "Receipt logo & info" : "Business info"}
          </h2>

          {!branch?.code ? (
            <p className="text-sm text-amber-800 dark:text-amber-200">
              Select a branch to edit business / receipt details.
            </p>
          ) : (
            <>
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

              {activeTab === "receipt" ? (
                <MenuImagePicker
                  label="Receipt / business logo"
                  value={profile.logoUrl}
                  previewFile={logoFile}
                  onFileSelect={handleLogoSelect}
                  onClear={() => setProfile((prev) => ({ ...prev, logoUrl: null }))}
                  disabled={uploading}
                />
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs text-[color:var(--muted)]">
                  Phone
                  <input
                    className={`${fieldInputClass} mt-1`}
                    value={profile.phone}
                    onChange={(e) => setProfile((prev) => ({ ...prev, phone: e.target.value }))}
                  />
                </label>
                <label className="block text-xs text-[color:var(--muted)]">
                  Tax / NTN
                  <input
                    className={`${fieldInputClass} mt-1`}
                    value={profile.taxId}
                    onChange={(e) => setProfile((prev) => ({ ...prev, taxId: e.target.value }))}
                  />
                </label>
              </div>
              <label className="block text-xs text-[color:var(--muted)]">
                Address
                <input
                  className={`${fieldInputClass} mt-1`}
                  value={profile.address}
                  onChange={(e) => setProfile((prev) => ({ ...prev, address: e.target.value }))}
                />
              </label>

              {activeTab === "business" ? (
                <MenuImagePicker
                  label="Business logo (also used on receipts)"
                  value={profile.logoUrl}
                  previewFile={logoFile}
                  onFileSelect={handleLogoSelect}
                  onClear={() => setProfile((prev) => ({ ...prev, logoUrl: null }))}
                  disabled={uploading}
                />
              ) : null}

              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="button" onClick={saveBusinessAndReceipt} disabled={uploading}>
                  {uploading ? "Uploading…" : "Save"}
                </Button>
                <Link
                  to="/pops/content"
                  className="inline-flex items-center rounded-lg px-3 py-2 text-xs font-medium text-[color:var(--ink)] hover:bg-[var(--brand-cream)] dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Open Content Updation
                </Link>
                <Link
                  to="/pops/settings?tab=printer"
                  className="inline-flex items-center rounded-lg px-3 py-2 text-xs font-medium text-[color:var(--ink)] hover:bg-[var(--brand-cream)] dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Printer / customize
                </Link>
              </div>
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
