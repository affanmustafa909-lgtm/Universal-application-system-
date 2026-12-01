import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import {
  resolveBusinessSystemFromPath,
  type BusinessSystemId,
} from "../lib/businessSystems";
import { getInstalledSystemId } from "../lib/deviceInstall";
import { useSystemStore } from "../stores/systemStore";

/** Active ERP system — prefers the route prefix, then persisted / installed selection. */
export function useActiveSystemId(): BusinessSystemId {
  const { pathname } = useLocation();
  const systemId = useSystemStore((s) => s.systemId);
  const setSystem = useSystemStore((s) => s.setSystem);
  const fromPath = resolveBusinessSystemFromPath(pathname);
  const installed = getInstalledSystemId();

  useEffect(() => {
    if (fromPath && fromPath !== systemId) {
      setSystem(fromPath);
    }
  }, [fromPath, systemId, setSystem]);

  // Never fall back to restaurant when this device is locked to embroidery / taqreeb.
  return fromPath ?? systemId ?? installed ?? "restaurant";
}
