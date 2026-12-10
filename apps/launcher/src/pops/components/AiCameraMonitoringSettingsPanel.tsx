import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateAiCameraFeatures } from "../api/aiCamera";
import {
  isAiCameraMonitoringActive,
  isAiCameraMonitoringAllowed,
  useAiCameraFeatures,
} from "../hooks/useAiCameraFeatures";
import { mutedClass, panelClass } from "../lib/themeClasses";

/**
 * Org Admin: Active/Inactive for AI Camera Monitoring (org-wide, all branches).
 * Super Admin must unlock Allowed first via platform business settings.
 */
export function AiCameraMonitoringSettingsPanel({
  onNotice,
  onError,
}: {
  onNotice?: (message: string) => void;
  onError?: (message: string) => void;
}): JSX.Element {
  const qc = useQueryClient();
  const features = useAiCameraFeatures();
  const allowed = isAiCameraMonitoringAllowed(features.data);
  const enabled = isAiCameraMonitoringActive(features.data);

  const saveMut = useMutation({
    mutationFn: (nextEnabled: boolean) => updateAiCameraFeatures({ enabled: nextEnabled }),
    onSuccess: async (saved) => {
      await qc.invalidateQueries({ queryKey: ["ai-camera"] });
      onNotice?.(
        `AI Camera Monitoring ${saved.enabled ? "Active" : "Inactive"} for all branches.`,
      );
    },
    onError: (err) => {
      onError?.(err instanceof Error ? err.message : "Could not save AI Camera Monitoring.");
    },
  });

  return (
    <div className={`max-w-xl space-y-3 ${panelClass} p-4`}>
      <div>
        <div className="text-sm font-semibold text-slate-900 dark:text-white">
          AI Camera Monitoring
        </div>
        <p className={`mt-1 text-xs ${mutedClass}`}>
          Org-wide Active / Inactive for every branch. Super Admin unlocks the feature; you
          turn monitoring on or off here. Does not change POS table booking or kitchen tickets.
        </p>
      </div>

      {features.isLoading ? (
        <p className={`text-sm ${mutedClass}`}>Loading AI Camera settings…</p>
      ) : null}

      {!features.isLoading && !allowed ? (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-100">
          Locked — ask the platform Super Admin to unlock AI Camera Monitoring for this business.
        </p>
      ) : null}

      <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
        <input
          type="checkbox"
          className="accent-sky-600"
          checked={enabled}
          disabled={!allowed || saveMut.isPending || features.isLoading}
          onChange={(e) => saveMut.mutate(e.target.checked)}
        />
        <span className="font-medium">Active</span>
        <span className={`text-xs ${mutedClass}`}>
          {enabled ? "Monitoring on (all branches)" : "Inactive"}
        </span>
      </label>
    </div>
  );
}
