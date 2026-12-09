import type { AccessTokenClaims } from "./jwt";
import { isSuperAdminClaims } from "./jwt";
import { resolveAssignedBusinessSystemId } from "./assignedSystem";
import {
  getErpEntryPath,
  type BusinessSystemId,
} from "./businessSystems";
import { getInstalledSystemId } from "./deviceInstall";
import { erpEntryPathForRole } from "../pops/lib/roleAccess";
import { isSingleSystemEdition } from "./edition";
import { roleSelectPath } from "./loginRoles";

/**
 * Where a live session must go instead of system/role/login pickers.
 * Super Admin always stays on the control plane; tenants resume their system.
 */
export function loggedInHomePath(opts: {
  claims: AccessTokenClaims | null | undefined;
  preferredSystemId?: BusinessSystemId | null;
  lockedSystemId?: BusinessSystemId | null;
  hasBranch: boolean;
  displayRole?: string | null;
}): string | null {
  if (isSuperAdminClaims(opts.claims)) {
    if (isSingleSystemEdition()) {
      const locked = opts.lockedSystemId ?? getInstalledSystemId();
      return locked ? roleSelectPath(locked) : "/";
    }
    return "/super-admin";
  }

  const activeId =
    resolveAssignedBusinessSystemId(opts.claims, {
      preferred: opts.preferredSystemId ?? getInstalledSystemId(),
    }) ??
    opts.preferredSystemId ??
    opts.lockedSystemId ??
    getInstalledSystemId() ??
    // Last resort for a live tenant JWT with missing systemType — keep them in ERP.
    "restaurant";

  if (!opts.hasBranch) return getErpEntryPath(activeId, false);
  return erpEntryPathForRole(activeId, opts.displayRole ?? undefined);
}
