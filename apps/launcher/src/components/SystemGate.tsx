import { useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { resolveAssignedBusinessSystemId } from "../lib/assignedSystem";
import { getEffectiveSystemLock, getInstalledSystemId } from "../lib/deviceInstall";
import { loggedInHomePath } from "../lib/loggedInHomePath";
import { useSystemReady } from "../hooks/useSystemReady";
import { SessionLoadingScreen } from "./SessionLoadingScreen";
import { useSessionStore } from "../stores/sessionStore";
import { useSystemStore } from "../stores/systemStore";
import { usePopsStore } from "../stores/popsStore";

/**
 * Ensures a business system is bound before ERP routes render.
 * Logged-in tenants must never bounce to the system picker (`/`) — that caused
 * the restaurant/pharmacy loop after paste of the home URL.
 */
export function SystemGate(): JSX.Element {
  const systemReady = useSystemReady();
  const systemId = useSystemStore((s) => s.systemId);
  const setSystem = useSystemStore((s) => s.setSystem);
  const accessToken = useSessionStore((s) => s.accessToken);
  const claims = useSessionStore((s) => s.claims);
  const branch = usePopsStore((s) => s.branch);
  const displayRole = usePopsStore((s) => s.displayRole);

  const assignedFromJwt = resolveAssignedBusinessSystemId(claims, {
    preferred: systemId ?? getInstalledSystemId(),
  });
  const effectiveSystemId =
    systemId ??
    assignedFromJwt ??
    getEffectiveSystemLock() ??
    getInstalledSystemId();

  useEffect(() => {
    if (!effectiveSystemId) return;
    if (systemId === effectiveSystemId) return;
    setSystem(effectiveSystemId);
  }, [effectiveSystemId, systemId, setSystem]);

  if (!systemReady) {
    return <SessionLoadingScreen label="Loading system…" />;
  }

  if (!effectiveSystemId) {
    if (accessToken) {
      // Still logged in but system unknown — stay inside ERP, never show picker.
      const home =
        loggedInHomePath({
          claims,
          preferredSystemId: null,
          lockedSystemId: getEffectiveSystemLock(),
          hasBranch: Boolean(branch),
          displayRole,
        }) ?? "/pops/branches";
      if (home === "/" || home.startsWith("/role") || home.startsWith("/login")) {
        return <Navigate to="/pops/branches" replace />;
      }
      return <Navigate to={home} replace />;
    }
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
