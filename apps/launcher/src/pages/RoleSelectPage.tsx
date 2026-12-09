import { useEffect } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { SessionLoadingScreen } from "../components/SessionLoadingScreen";
import { ThemeToggle } from "../components/ThemeToggle";
import { useSessionReady } from "../hooks/useSessionReady";
import { useSystemReady } from "../hooks/useSystemReady";
import {
  getBusinessSystem,
  getErpEntryPath,
  isBusinessSystemId,
} from "../lib/businessSystems";
import { resolveAssignedBusinessSystemId } from "../lib/assignedSystem";
import {
  clearDeviceInstall,
  getEffectiveSystemLock,
  getInstalledSystemId,
} from "../lib/deviceInstall";
import { isSingleSystemEdition } from "../lib/edition";
import { loginPathForRole, loginRolesForSystem } from "../lib/loginRoles";
import { erpEntryPathForRole } from "../pops/lib/roleAccess";
import { mutedClass } from "../pops/lib/themeClasses";
import { useSystemStore } from "../stores/systemStore";
import { useSessionStore } from "../stores/sessionStore";
import { usePopsStore } from "../stores/popsStore";
import type { PopsRole } from "../stores/popsStore";

export function RoleSelectPage(): JSX.Element {
  const [params] = useSearchParams();
  const sessionReady = useSessionReady();
  const systemReady = useSystemReady();
  const accessToken = useSessionStore((s) => s.accessToken);
  const claims = useSessionStore((s) => s.claims);
  const branch = usePopsStore((s) => s.branch);
  const displayRole = usePopsStore((s) => s.displayRole);
  const setSystem = useSystemStore((s) => s.setSystem);
  const persistedSystemId = useSystemStore((s) => s.systemId);
  const querySystem = params.get("system");
  const lockedId = getEffectiveSystemLock();
  const queryId = querySystem && isBusinessSystemId(querySystem) ? querySystem : null;
  const systemId = isSingleSystemEdition()
    ? (lockedId ?? queryId ?? persistedSystemId)
    : (queryId ?? lockedId ?? persistedSystemId);
  const system = systemId ? getBusinessSystem(systemId) : null;

  useEffect(() => {
    if (querySystem && isBusinessSystemId(querySystem) && querySystem !== persistedSystemId) {
      setSystem(querySystem);
    }
  }, [querySystem, persistedSystemId, setSystem]);

  if (!sessionReady || !systemReady) {
    return <SessionLoadingScreen />;
  }

  // Already signed in — send them back to their active system (picker is blocked while logged in).
  if (accessToken) {
    const activeId =
      resolveAssignedBusinessSystemId(claims, {
        preferred: persistedSystemId ?? getInstalledSystemId(),
      }) ??
      persistedSystemId ??
      systemId;
    if (!activeId) return <Navigate to="/" replace />;
    const dest = branch ? erpEntryPathForRole(activeId, displayRole) : getErpEntryPath(activeId, false);
    return <Navigate to={dest} replace />;
  }

  if (!systemId || !system) {
    return <Navigate to="/" replace />;
  }

  const { admin, staff } = loginRolesForSystem(systemId);

  function choose(role: PopsRole): void {
    if (systemId) setSystem(systemId);
    window.location.assign(loginPathForRole(role, systemId));
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] px-6 py-10 dark:bg-slate-950">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              clearDeviceInstall();
              useSystemStore.getState().clearSystem();
              useSessionStore.getState().clear();
              window.location.assign("/?reset-install=1");
            }}
            className="text-xs font-medium text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            ← Change system
          </button>
          <ThemeToggle />
        </div>

        <header className="text-center">
          <p className={`text-xs font-semibold uppercase tracking-[0.2em] ${system.accentClass}`}>
            {system.shortName}
          </p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">Choose how you sign in</h1>
          <p className={`mt-2 text-sm ${mutedClass}`}>
            Select your role first. You will sign in on a login screen for that role and only receive its modules.
          </p>
        </header>

        <section className="mt-10">
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Administration</h2>
          <button
            type="button"
            onClick={() => choose(admin.id)}
            className="mt-3 flex w-full items-start gap-4 rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-500/15 to-slate-900/5 p-5 text-left transition hover:border-amber-400/70 dark:from-amber-500/20 dark:to-slate-900/40"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-lg font-bold text-slate-950">
              A
            </span>
            <span className="min-w-0">
              <span className="block text-lg font-semibold text-slate-900 dark:text-white">{admin.label}</span>
              <span className={`mt-1 block text-sm ${mutedClass}`}>{admin.description}</span>
              <span className="mt-3 inline-flex text-xs font-medium text-amber-700 dark:text-amber-300">
                Continue to Admin login →
              </span>
            </span>
          </button>
        </section>

        <section className="mt-10">
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Staff &amp; operations</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {staff.map((role) => (
              <button
                key={role.id}
                type="button"
                onClick={() => choose(role.id)}
                className="rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-slate-700"
              >
                <span className="block text-sm font-semibold text-slate-900 dark:text-white">{role.label}</span>
                <span className={`mt-1 block text-xs ${mutedClass}`}>{role.description}</span>
                <span className="mt-3 inline-flex text-xs font-medium text-sky-700 dark:text-sky-300">
                  Continue to {role.label} login →
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
