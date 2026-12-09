import { Navigate } from "react-router-dom";
import { getEffectiveSystemLock } from "../lib/deviceInstall";
import { loggedInHomePath } from "../lib/loggedInHomePath";
import { useSessionReady } from "../hooks/useSessionReady";
import { useSystemReady } from "../hooks/useSystemReady";
import { useSessionStore } from "../stores/sessionStore";
import { usePopsStore } from "../stores/popsStore";
import { useSystemStore } from "../stores/systemStore";
import { SessionLoadingScreen } from "./SessionLoadingScreen";

/** Catch-all: logged-in users resume their home; guests go to system select. */
export function LoggedInHomeRedirect(): JSX.Element {
  const sessionReady = useSessionReady();
  const systemReady = useSystemReady();
  const accessToken = useSessionStore((s) => s.accessToken);
  const claims = useSessionStore((s) => s.claims);
  const branch = usePopsStore((s) => s.branch);
  const displayRole = usePopsStore((s) => s.displayRole);
  const systemId = useSystemStore((s) => s.systemId);

  if (!sessionReady || !systemReady) {
    return <SessionLoadingScreen />;
  }

  if (!accessToken) {
    return <Navigate to="/" replace />;
  }

  const home =
    loggedInHomePath({
      claims,
      preferredSystemId: systemId,
      lockedSystemId: getEffectiveSystemLock(),
      hasBranch: Boolean(branch),
      displayRole,
    }) ?? "/pops/branches";

  return <Navigate to={home} replace />;
}
