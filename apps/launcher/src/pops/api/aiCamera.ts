import {
  aiCameraFeaturesSchema,
  setAiCameraFeaturesSchema,
  type AiCameraFeatures,
  type SetAiCameraFeatures,
} from "@platform/contracts";
import { authFetch } from "../../lib/authFetch";

async function readError(res: Response): Promise<string> {
  const err = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
  if (!err?.message) return `Request failed: ${res.status}`;
  return Array.isArray(err.message) ? err.message.join(", ") : err.message;
}

export async function fetchAiCameraFeatures(): Promise<AiCameraFeatures> {
  const res = await authFetch("/v1/ai-camera/features");
  // Older hosted APIs omit this route — treat as locked/off.
  if (res.status === 404) {
    return { allowed: false, enabled: false };
  }
  if (!res.ok) throw new Error(await readError(res));
  const raw = await res.json();
  return aiCameraFeaturesSchema.parse({
    allowed: Boolean(raw?.allowed) || Boolean(raw?.enabled),
    enabled: Boolean(raw?.enabled),
  });
}

export async function updateAiCameraFeatures(
  input: SetAiCameraFeatures,
): Promise<AiCameraFeatures> {
  const body = setAiCameraFeaturesSchema.parse(input);
  const res = await authFetch("/v1/ai-camera/features", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  const raw = await res.json();
  return aiCameraFeaturesSchema.parse({
    allowed: Boolean(raw?.allowed) || Boolean(raw?.enabled),
    enabled: Boolean(raw?.enabled),
  });
}
