import { useEffect, useState } from "react";
import { isOnline, subscribeConnectivity } from "@platform/connectivity";
import { useDataModeStore } from "../stores/dataModeStore";
import { useSessionStore } from "../stores/sessionStore";

/** Compact green/red connectivity indicator (no "Live API" / "Online" text). */
export function OnlineStatusDot({
  className = "",
}: {
  className?: string;
}): JSX.Element {
  const [online, setOnline] = useState(isOnline());
  const connectionMode = useDataModeStore((s) => s.connectionMode);
  const offlineSession = useSessionStore((s) => s.offlineSession);
  const lastSyncError = useDataModeStore((s) => s.lastSyncError);

  useEffect(() => subscribeConnectivity(setOnline), []);

  const offline = !online || offlineSession || connectionMode === "local_only";
  const bad = Boolean(lastSyncError) || offline;

  return (
    <span
      className={`inline-flex h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white dark:ring-slate-900 ${
        bad ? "bg-red-500" : "bg-emerald-500"
      } ${className}`}
      title={bad ? (lastSyncError ? `Offline / sync error: ${lastSyncError}` : "Offline") : "Online"}
      aria-label={bad ? "Offline" : "Online"}
      role="status"
    />
  );
}
