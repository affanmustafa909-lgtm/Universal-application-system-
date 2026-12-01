import type { AccessTokenClaims } from "./jwt";
import { businessSystemIdFromSystemType, type BusinessSystemId } from "./businessSystems";
import { getInstalledSystemId } from "./deviceInstall";

/** True when membership carries embroidery factory permissions (not bare `*`). */
export function claimsSuggestEmbroidery(
  claims: Pick<AccessTokenClaims, "permissions"> | null | undefined,
): boolean {
  const perms = claims?.permissions ?? [];
  return perms.some((p) => typeof p === "string" && p.startsWith("embroidery."));
}

export function claimsSuggestTaqreeb(
  claims: Pick<AccessTokenClaims, "permissions"> | null | undefined,
): boolean {
  const perms = claims?.permissions ?? [];
  return perms.some((p) => typeof p === "string" && p.startsWith("taqreeb."));
}

/**
 * Resolve the business system for a session.
 *
 * Live API may still emit `systemType: "restaurant"` for embroidery orgs until
 * SYSTEM_TYPES is deployed. Prefer installed/preferred embroidery when the JWT
 * carries embroidery permissions.
 */
export function resolveAssignedBusinessSystemId(
  claims: Pick<AccessTokenClaims, "systemType" | "permissions"> | null | undefined,
  opts?: { preferred?: BusinessSystemId | null },
): BusinessSystemId | null {
  const fromJwt = businessSystemIdFromSystemType(claims?.systemType ?? null);
  const installed = getInstalledSystemId();
  const preferred = opts?.preferred ?? null;

  if (
    fromJwt === "restaurant" &&
    claimsSuggestEmbroidery(claims) &&
    (preferred === "embroidery" || installed === "embroidery")
  ) {
    return "embroidery";
  }

  if (
    fromJwt === "restaurant" &&
    claimsSuggestTaqreeb(claims) &&
    (preferred === "taqreeb" || installed === "taqreeb")
  ) {
    return "taqreeb";
  }

  return fromJwt;
}
