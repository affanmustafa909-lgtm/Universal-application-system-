import type { AiCameraFeatures } from "@platform/contracts";
import { useQuery } from "@tanstack/react-query";
import { fetchAiCameraFeatures } from "../api/aiCamera";
import { useSessionStore } from "../../stores/sessionStore";

/** Org-wide AI Camera Monitoring Allowed + Active flags. */
export function useAiCameraFeatures() {
  const accessToken = useSessionStore((s) => s.accessToken);
  const organizationId = useSessionStore((s) => s.claims?.organizationId);
  return useQuery({
    queryKey: ["ai-camera", "features", organizationId, accessToken],
    enabled: Boolean(accessToken && organizationId),
    queryFn: fetchAiCameraFeatures,
    staleTime: 10_000,
    refetchOnWindowFocus: true,
  });
}

/** Super Admin unlocked AI Camera Monitoring for this business. */
export function isAiCameraMonitoringAllowed(
  features: AiCameraFeatures | undefined | null,
): boolean {
  return Boolean(features?.allowed);
}

/**
 * Org Admin Active: monitoring is ON for the whole organization (all branches).
 * Requires Allowed; consumers should use this before any AI camera UI/actions.
 */
export function isAiCameraMonitoringActive(
  features: AiCameraFeatures | undefined | null,
): boolean {
  return Boolean(features?.allowed && features?.enabled);
}

/** Status label for Security / Settings badges. */
export function aiCameraMonitoringStatusLabel(
  features: AiCameraFeatures | undefined | null,
): "Locked" | "Inactive" | "Active" | "Unknown" {
  if (!features) return "Unknown";
  if (!features.allowed) return "Locked";
  return features.enabled ? "Active" : "Inactive";
}

/** Future AI Camera nav paths (settings toggle lives under Settings, not here). */
export function isAiCameraNavPath(path: string): boolean {
  return path === "ai" || path.startsWith("ai/") || path === "ai-camera" || path.startsWith("ai-camera/");
}
