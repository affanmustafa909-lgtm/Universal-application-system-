import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import {
  confirmSuperAdminMfa,
  disableSuperAdminMfa,
  fetchSuperAdminMfaStatus,
  setupSuperAdminMfa,
} from "../lib/platformApi";
import {
  saBtnDangerClass,
  saBtnGhostClass,
  saBtnPrimaryClass,
  saCardClass,
  saHeadingClass,
  saInputClass,
  saLabelClass,
  saMutedClass,
} from "./superAdminTheme";

export function SuperAdminAuthenticatorCard(): JSX.Element {
  const qc = useQueryClient();
  const status = useQuery({
    queryKey: ["auth", "mfa", "status"],
    queryFn: fetchSuperAdminMfaStatus,
  });
  const [setupSecret, setSetupSecret] = useState<string | null>(null);
  const [otpauthUrl, setOtpauthUrl] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [confirmCode, setConfirmCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [disablePassword, setDisablePassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!otpauthUrl) {
      setQrDataUrl(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(otpauthUrl, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 220,
      color: { dark: "#0f172a", light: "#ffffff" },
    }).then((url) => {
      if (!cancelled) setQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [otpauthUrl]);

  const setupMut = useMutation({
    mutationFn: setupSuperAdminMfa,
    onSuccess: (data) => {
      setSetupSecret(data.secret);
      setOtpauthUrl(data.otpauthUrl);
      setConfirmCode("");
      setMessage("Scan the QR code in Google Authenticator, then enter the 6-digit code below.");
      setError(null);
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Could not start authenticator setup");
      setMessage(null);
    },
  });

  const confirmMut = useMutation({
    mutationFn: () => confirmSuperAdminMfa(confirmCode.trim()),
    onSuccess: async () => {
      setSetupSecret(null);
      setOtpauthUrl(null);
      setConfirmCode("");
      setMessage("Google Authenticator is now required at Super Admin login.");
      setError(null);
      await qc.invalidateQueries({ queryKey: ["auth", "mfa", "status"] });
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Invalid code");
      setMessage(null);
    },
  });

  const disableMut = useMutation({
    mutationFn: () =>
      disableSuperAdminMfa({
        code: disableCode.trim(),
        password: disablePassword,
      }),
    onSuccess: async () => {
      setDisableCode("");
      setDisablePassword("");
      setMessage("Google Authenticator disabled for this Super Admin account.");
      setError(null);
      await qc.invalidateQueries({ queryKey: ["auth", "mfa", "status"] });
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Could not disable authenticator");
      setMessage(null);
    },
  });

  const enabled = Boolean(status.data?.enabled);

  return (
    <section
      className={`${saCardClass} space-y-4 border-teal-200/80 dark:border-teal-500/30`}
    >
      <div>
        <h3 className={saHeadingClass}>Google Authenticator (Super Admin)</h3>
        <p className={`mt-1 text-xs ${saMutedClass}`}>
          Protect the Super Admin console with a time-based code from Google Authenticator / Authy.
          After you enable it here, Super Admin login asks for password + authenticator code.
        </p>
      </div>

      {status.isLoading ? (
        <p className={`text-sm ${saMutedClass}`}>Checking authenticator status…</p>
      ) : (
        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
          Status:{" "}
          <span
            className={
              enabled ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"
            }
          >
            {enabled
              ? `Enabled${status.data?.enabledAt ? ` · since ${new Date(status.data.enabledAt).toLocaleString()}` : ""}`
              : "Not enabled"}
          </span>
        </p>
      )}

      {message ? <p className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p> : null}
      {error ? <p className="text-sm text-red-600 dark:text-red-300">{error}</p> : null}

      {!enabled && !setupSecret ? (
        <button
          type="button"
          className={saBtnPrimaryClass}
          onClick={() => setupMut.mutate()}
          disabled={setupMut.isPending}
        >
          {setupMut.isPending ? "Preparing…" : "Set up Google Authenticator"}
        </button>
      ) : null}

      {!enabled && setupSecret ? (
        <div className="space-y-3">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Google Authenticator QR code"
              className="mx-auto rounded-xl border border-slate-200 bg-white p-2 dark:border-white/15"
              width={220}
              height={220}
            />
          ) : (
            <p className={`text-sm ${saMutedClass}`}>Generating QR…</p>
          )}
          <label className="block text-sm">
            <span className={saLabelClass}>Manual secret (if you cannot scan)</span>
            <input className={`${saInputClass} font-mono text-xs`} readOnly value={setupSecret} />
          </label>
          <label className="block text-sm">
            <span className={saLabelClass}>Confirm with 6-digit code</span>
            <input
              className={`${saInputClass} tracking-[0.35em]`}
              value={confirmCode}
              onChange={(e) => setConfirmCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              maxLength={6}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={saBtnPrimaryClass}
              onClick={() => confirmMut.mutate()}
              disabled={confirmMut.isPending || confirmCode.length !== 6}
            >
              {confirmMut.isPending ? "Enabling…" : "Enable authenticator"}
            </button>
            <button
              type="button"
              className={saBtnGhostClass}
              onClick={() => {
                setSetupSecret(null);
                setOtpauthUrl(null);
                setConfirmCode("");
                setMessage(null);
                setError(null);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {enabled ? (
        <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-white/10">
          <p className={`text-xs ${saMutedClass}`}>
            To turn it off, enter your Super Admin password and a current authenticator code.
          </p>
          <label className="block text-sm">
            <span className={saLabelClass}>Password</span>
            <input
              className={saInputClass}
              type="password"
              value={disablePassword}
              onChange={(e) => setDisablePassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>
          <label className="block text-sm">
            <span className={saLabelClass}>Authenticator code</span>
            <input
              className={`${saInputClass} tracking-[0.35em]`}
              value={disableCode}
              onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              maxLength={6}
            />
          </label>
          <button
            type="button"
            className={saBtnDangerClass}
            onClick={() => disableMut.mutate()}
            disabled={disableMut.isPending || disableCode.length !== 6 || !disablePassword}
          >
            {disableMut.isPending ? "Disabling…" : "Disable Google Authenticator"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
