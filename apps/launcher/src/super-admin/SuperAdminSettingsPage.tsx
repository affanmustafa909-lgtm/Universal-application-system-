import {
  LICENCE_PLANS,
  LICENCE_PLAN_META,
  LICENCE_PLAN_META_SETTINGS_KEY,
  resolveLicencePlanMeta,
  serializeLicencePlanMeta,
  type LicencePlan,
  type LicencePlanMeta,
} from "@platform/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { fetchPlatformSettings, updatePlatformSettings } from "../lib/platformApi";
import {
  DEFAULT_RECEIPT_POWERED_BY,
  loadReceiptPoweredBy,
  saveReceiptBranding,
} from "../pops/lib/receiptBranding";
import { SuperAdminAuthenticatorCard } from "./SuperAdminAuthenticatorCard";
import {
  saBtnGhostClass,
  saBtnPrimaryClass,
  saCardClass,
  saHeadingClass,
  saInputClass,
  saLabelClass,
  saMutedClass,
  saWarnPanelClass,
} from "./superAdminTheme";

const DEFAULT_KEYS = [
  {
    key: "support_email",
    label: "Support email",
    placeholder: "support@example.com",
    help: "Shown on login screens when maintenance mode is on.",
  },
  {
    key: "maintenance_message",
    label: "Maintenance message",
    placeholder: "Optional banner text shown on all login screens",
    help: "Leave empty to hide the banner. Non-empty text is shown globally.",
  },
  {
    key: "default_licence_plan",
    label: "Default licence plan",
    placeholder: "standard",
    help: "Applied when creating a new business if no plan is chosen.",
  },
  {
    key: "session_policy",
    label: "Session policy note",
    placeholder: "e.g. 15m access tokens",
    help: "Internal note for operators (not enforced automatically).",
  },
] as const;

export function SuperAdminSettingsPage(): JSX.Element {
  const qc = useQueryClient();
  const settings = useQuery({ queryKey: ["platform", "settings"], queryFn: fetchPlatformSettings });
  const [entries, setEntries] = useState<Record<string, string>>({});
  const [planMeta, setPlanMeta] = useState<Record<LicencePlan, LicencePlanMeta>>(() => ({
    ...LICENCE_PLAN_META,
  }));
  const [poweredBy, setPoweredBy] = useState(DEFAULT_RECEIPT_POWERED_BY);
  const [message, setMessage] = useState<string | null>(null);
  const [planMessage, setPlanMessage] = useState<string | null>(null);
  const [brandingMessage, setBrandingMessage] = useState<string | null>(null);

  useEffect(() => {
    setPoweredBy(loadReceiptPoweredBy());
  }, []);

  useEffect(() => {
    if (!settings.data) return;
    const next: Record<string, string> = {};
    for (const row of DEFAULT_KEYS) {
      const value = settings.data.entries[row.key];
      next[row.key] = typeof value === "string" ? value : value != null ? String(value) : "";
    }
    setEntries(next);
    setPlanMeta(resolveLicencePlanMeta(settings.data.entries));
  }, [settings.data]);

  const saveMut = useMutation({
    mutationFn: () => updatePlatformSettings({ entries }),
    onSuccess: async () => {
      setMessage("Global settings saved. Maintenance banner and default plan take effect immediately.");
      await qc.invalidateQueries({ queryKey: ["platform", "settings"] });
      await qc.invalidateQueries({ queryKey: ["platform", "public-info"] });
    },
    onError: (err) => setMessage(err instanceof Error ? err.message : "Save failed"),
  });

  const savePlansMut = useMutation({
    mutationFn: () =>
      updatePlatformSettings({
        entries: {
          [LICENCE_PLAN_META_SETTINGS_KEY]: serializeLicencePlanMeta(planMeta),
        },
      }),
    onSuccess: async () => {
      setPlanMessage("Licence packages saved. New business form will use these labels, days, and prices.");
      await qc.invalidateQueries({ queryKey: ["platform", "settings"] });
    },
    onError: (err) => setPlanMessage(err instanceof Error ? err.message : "Save failed"),
  });

  function savePoweredBy(): void {
    const next = saveReceiptBranding({ poweredBy });
    setPoweredBy(next.poweredBy);
    setBrandingMessage("Receipt powered-by line saved. Prints above Thank you on every bill.");
  }

  function updatePlan(plan: LicencePlan, patch: Partial<LicencePlanMeta>): void {
    setPlanMeta((prev) => ({
      ...prev,
      [plan]: {
        ...prev[plan],
        ...patch,
        days: plan === "custom" ? null : patch.days !== undefined ? patch.days : prev[plan].days,
      },
    }));
    setPlanMessage(null);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className={saHeadingClass}>Global settings</h2>
        <p className={`mt-1 text-sm ${saMutedClass}`}>
          Platform-wide configuration applied to every installation.
        </p>
      </div>

      <SuperAdminAuthenticatorCard />

      <section className={`${saWarnPanelClass} space-y-3`}>
        <div>
          <h3 className={saHeadingClass}>Receipt powered-by line</h3>
          <p className={`mt-1 text-xs ${saMutedClass}`}>
            Prints above “Thank you — visit again” on every receipt. Restaurant admins cannot edit this —
            only Super Admin.
          </p>
        </div>
        <label className="block text-sm">
          <span className={saLabelClass}>Text</span>
          <input
            className={saInputClass}
            value={poweredBy}
            onChange={(e) => setPoweredBy(e.target.value)}
            placeholder={DEFAULT_RECEIPT_POWERED_BY}
          />
        </label>
        {brandingMessage ? (
          <p className="text-sm text-emerald-700 dark:text-emerald-300">{brandingMessage}</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={saBtnPrimaryClass} onClick={savePoweredBy}>
            Save powered-by
          </button>
          <button
            type="button"
            className={saBtnGhostClass}
            onClick={() => {
              setPoweredBy(DEFAULT_RECEIPT_POWERED_BY);
              saveReceiptBranding({ poweredBy: DEFAULT_RECEIPT_POWERED_BY });
              setBrandingMessage("Reset to default powered-by line.");
            }}
          >
            Reset default
          </button>
        </div>
      </section>

      <section className={`${saCardClass} space-y-4`}>
        <div>
          <h3 className={saHeadingClass}>Licence packages (editable)</h3>
          <p className={`mt-1 text-xs ${saMutedClass}`}>
            Edit what Super Admin sees on “New business” plan cards: name, days, suggested PKR, and
            description. Plan ids stay the same (trial_5, monthly_30, …). Suggested PKR is display-only.
          </p>
        </div>
        {settings.isLoading ? (
          <p className={saMutedClass}>Loading…</p>
        ) : (
          <div className="space-y-4">
            {LICENCE_PLANS.map((plan) => {
              const row = planMeta[plan];
              return (
                <div
                  key={plan}
                  className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-3 dark:border-white/10 dark:bg-white/5"
                >
                  <p className={`mb-2 text-[11px] font-semibold uppercase tracking-wider ${saMutedClass}`}>
                    {plan}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm sm:col-span-2">
                      <span className={saLabelClass}>Label</span>
                      <input
                        className={saInputClass}
                        value={row.label}
                        onChange={(e) => updatePlan(plan, { label: e.target.value })}
                      />
                    </label>
                    <label className="block text-sm">
                      <span className={saLabelClass}>
                        Days {plan === "custom" ? "(fixed: pick on create)" : ""}
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={3660}
                        className={saInputClass}
                        disabled={plan === "custom"}
                        value={plan === "custom" ? "" : row.days ?? ""}
                        placeholder={plan === "custom" ? "—" : "30"}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          updatePlan(plan, {
                            days: Number.isFinite(n) && n > 0 ? Math.floor(n) : null,
                          });
                        }}
                      />
                    </label>
                    <label className="block text-sm">
                      <span className={saLabelClass}>Suggested PKR (empty = “Set yourself”)</span>
                      <input
                        type="number"
                        min={0}
                        className={saInputClass}
                        value={row.suggestedPkr ?? ""}
                        placeholder="e.g. 15000"
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          if (raw === "") {
                            updatePlan(plan, { suggestedPkr: null });
                            return;
                          }
                          const n = Number(raw);
                          updatePlan(plan, {
                            suggestedPkr: Number.isFinite(n) && n >= 0 ? Math.floor(n) : null,
                          });
                        }}
                      />
                    </label>
                    <label className="block text-sm sm:col-span-2">
                      <span className={saLabelClass}>Description</span>
                      <textarea
                        className={`${saInputClass} min-h-[4rem]`}
                        value={row.blurb}
                        onChange={(e) => updatePlan(plan, { blurb: e.target.value })}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
            {planMessage ? (
              <p
                className={`text-sm ${
                  /fail|error/i.test(planMessage)
                    ? "text-red-600 dark:text-red-300"
                    : "text-emerald-700 dark:text-emerald-300"
                }`}
              >
                {planMessage}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={saBtnPrimaryClass}
                disabled={savePlansMut.isPending}
                onClick={() => savePlansMut.mutate()}
              >
                {savePlansMut.isPending ? "Saving…" : "Save licence packages"}
              </button>
              <button
                type="button"
                className={saBtnGhostClass}
                onClick={() => {
                  setPlanMeta({ ...LICENCE_PLAN_META });
                  setPlanMessage("Reset to built-in defaults (click Save to persist).");
                }}
              >
                Reset defaults
              </button>
            </div>
          </div>
        )}
      </section>

      {settings.isLoading ? (
        <p className={saMutedClass}>Loading…</p>
      ) : (
        <form
          className={`${saCardClass} space-y-4`}
          onSubmit={(e) => {
            e.preventDefault();
            setMessage(null);
            saveMut.mutate();
          }}
        >
          {DEFAULT_KEYS.map((row) => (
            <label key={row.key} className="block text-sm">
              <span className={saLabelClass}>{row.label}</span>
              {row.key === "default_licence_plan" ? (
                <select
                  className={saInputClass}
                  value={entries[row.key] || "standard"}
                  onChange={(e) => setEntries((prev) => ({ ...prev, [row.key]: e.target.value }))}
                >
                  {LICENCE_PLANS.map((plan) => (
                    <option key={plan} value={plan}>
                      {planMeta[plan].label} ({plan})
                    </option>
                  ))}
                  {entries[row.key] &&
                  !LICENCE_PLANS.includes(entries[row.key] as (typeof LICENCE_PLANS)[number]) ? (
                    <option value={entries[row.key]}>{entries[row.key]}</option>
                  ) : null}
                </select>
              ) : row.key === "maintenance_message" ? (
                <textarea
                  className={`${saInputClass} min-h-[5rem]`}
                  placeholder={row.placeholder}
                  value={entries[row.key] ?? ""}
                  onChange={(e) => setEntries((prev) => ({ ...prev, [row.key]: e.target.value }))}
                />
              ) : (
                <input
                  className={saInputClass}
                  placeholder={row.placeholder}
                  value={entries[row.key] ?? ""}
                  onChange={(e) => setEntries((prev) => ({ ...prev, [row.key]: e.target.value }))}
                />
              )}
              <span className={`mt-1 block text-xs ${saMutedClass}`}>{row.help}</span>
            </label>
          ))}
          {message ? <p className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p> : null}
          <button type="submit" className={saBtnPrimaryClass} disabled={saveMut.isPending}>
            {saveMut.isPending ? "Saving…" : "Save settings"}
          </button>
        </form>
      )}
    </div>
  );
}
