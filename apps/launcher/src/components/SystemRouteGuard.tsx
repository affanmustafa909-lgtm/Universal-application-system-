import { Navigate, Outlet, useLocation } from "react-router-dom";
import {
  getErpEntryPath,
  isEmbroideryForbiddenSharedPath,
  isTaqreebForbiddenSharedPath,
  isRestaurantExclusivePath,
  isRestaurantFamilySystem,
  resolveBusinessSystemFromPath,
} from "../lib/businessSystems";
import { resolveAssignedBusinessSystemId } from "../lib/assignedSystem";
import { useSystemStore } from "../stores/systemStore";
import { getEffectiveSystemLock, getInstalledSystemId, recordDeviceInstall } from "../lib/deviceInstall";
import { useActiveSystemId } from "../hooks/useActiveSystemId";
import { erpEntryPathForRole } from "../pops/lib/roleAccess";
import { usePopsStore } from "../stores/popsStore";
import { useSessionStore } from "../stores/sessionStore";
import { useEffect } from "react";

/**
 * Blocks routes that don't belong to the active / assigned system.
 * JWT `systemType` permanently locks tenant users; installers add a build-time lock.
 */
export function SystemRouteGuard(): JSX.Element {
  const { pathname } = useLocation();
  const systemId = useActiveSystemId();
  const lockedSystemId = getEffectiveSystemLock();
  const branch = usePopsStore((s) => s.branch);
  const displayRole = usePopsStore((s) => s.displayRole);
  const claims = useSessionStore((s) => s.claims);
  const setSystem = useSystemStore((s) => s.setSystem);
  const persistedSystemId = useSystemStore((s) => s.systemId);
  const assignedSystemId = resolveAssignedBusinessSystemId(claims, {
    preferred: persistedSystemId ?? getInstalledSystemId(),
  });
  const effectiveLock = lockedSystemId ?? assignedSystemId;
  const hasBranch = Boolean(branch);

  useEffect(() => {
    if (!assignedSystemId) return;
    const persisted = useSystemStore.getState().systemId;
    if (assignedSystemId === "restaurant" && persisted === "ice-cream-bar") {
      recordDeviceInstall(claims?.systemType ?? assignedSystemId, "ice-cream-bar");
      return;
    }
    // Never downgrade an embroidery session back to restaurant when the live
    // API still maps embroidery orgs to systemType=restaurant.
    if (assignedSystemId === "embroidery") {
      setSystem("embroidery");
      recordDeviceInstall("embroidery", "embroidery");
      return;
    }
    if (assignedSystemId === "taqreeb") {
      setSystem("taqreeb");
      recordDeviceInstall("taqreeb", "taqreeb");
      return;
    }
    setSystem(assignedSystemId);
    recordDeviceInstall(claims?.systemType ?? assignedSystemId, assignedSystemId);
  }, [assignedSystemId, claims?.systemType, setSystem]);

  function homePath(targetSystemId: typeof systemId): string {
    if (!hasBranch) return getErpEntryPath(targetSystemId, false);
    return erpEntryPathForRole(targetSystemId, displayRole);
  }

  if (effectiveLock) {
    const routeSystem = resolveBusinessSystemFromPath(pathname);
    const crossSystem = routeSystem && routeSystem !== effectiveLock;
    const restaurantLeak =
      !isRestaurantFamilySystem(effectiveLock) && isRestaurantExclusivePath(pathname);
    const factoryLeak =
      effectiveLock === "embroidery" && isEmbroideryForbiddenSharedPath(pathname);
    const taqreebLeak = effectiveLock === "taqreeb" && isTaqreebForbiddenSharedPath(pathname);
    if (crossSystem || restaurantLeak || factoryLeak || taqreebLeak) {
      const dest = homePath(effectiveLock);
      if (dest === pathname) {
        return <Navigate to={getErpEntryPath(effectiveLock, hasBranch)} replace />;
      }
      return <Navigate to={dest} replace />;
    }
    return <Outlet />;
  }

  if (!isRestaurantFamilySystem(systemId) && isRestaurantExclusivePath(pathname)) {
    return <Navigate to={homePath(systemId)} replace />;
  }

  if (systemId === "embroidery" && isEmbroideryForbiddenSharedPath(pathname)) {
    return <Navigate to={homePath(systemId)} replace />;
  }

  if (systemId === "taqreeb" && isTaqreebForbiddenSharedPath(pathname)) {
    return <Navigate to={homePath(systemId)} replace />;
  }

  return <Outlet />;
}
