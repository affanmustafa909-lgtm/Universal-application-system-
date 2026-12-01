import { useCallback, useEffect, useState } from "react";
import { useBranchStore } from "../stores/branchStore";
import {
  getMobizoneDashboard,
  loadMobizoneDb,
  registerMobizoneLedgerSyncHooks,
  seedFriendlyDefaults,
  type MobizoneDb,
} from "./storeCore";
import {
  pullMobizoneLedgerFromCloud,
  scheduleMobizoneLedgerPush,
  setLocalLedgerRevisedAt,
  syncMobizoneLedgerNow,
} from "./ledgerSync";
import { pullDesktopShopControl } from "./shopControlSync";
import { hydrateMobizoneStorage } from "./storage";
import type { MobizoneDashboard } from "@platform/contracts";

registerMobizoneLedgerSyncHooks({
  setRevisedAt: setLocalLedgerRevisedAt,
  onLocalSave: scheduleMobizoneLedgerPush,
});

/** Cloud ledger keys are uppercased on the API — keep local buckets aligned. */
export function useMobizoneBranchCode(): string {
  const raw = useBranchStore((s) => s.branch?.code) ?? "MAIN";
  return (raw || "MAIN").trim().toUpperCase() || "MAIN";
}

export function useMobizoneDb(): {
  branchCode: string;
  db: MobizoneDb;
  ready: boolean;
  refresh: () => void;
  dashboard: MobizoneDashboard | null;
} {
  const branchHydrated = useBranchStore((s) => s.hydrated);
  const branchCode = useMobizoneBranchCode();
  const [tick, setTick] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!branchHydrated) return;
    let alive = true;
    setReady(false);
    void (async () => {
      await hydrateMobizoneStorage(branchCode);
      if (!alive) return;
      try {
        await pullDesktopShopControl(branchCode);
      } catch {
        /* offline / API not redeployed yet — keep local settings */
      }
      try {
        // Pull cloud first so empty phones get laptop data before local seed/push.
        await pullMobizoneLedgerFromCloud(branchCode);
      } catch {
        /* offline — keep local AsyncStorage ledger */
      }
      if (!alive) return;
      seedFriendlyDefaults(branchCode);
      setReady(true);
      setTick((n) => n + 1);
    })();
    return () => {
      alive = false;
    };
  }, [branchCode, branchHydrated]);

  const refresh = useCallback(() => {
    // Pull-to-refresh must re-hit cloud — tick-only left dashboard/history empty.
    setReady(false);
    void syncMobizoneLedgerNow(branchCode)
      .catch(() => undefined)
      .finally(() => {
        setReady(true);
        setTick((n) => n + 1);
      });
  }, [branchCode]);

  const db = ready ? loadMobizoneDb(branchCode) : loadMobizoneDb("__empty__");
  const dashboard = ready ? getMobizoneDashboard(branchCode) : null;
  void tick;

  return { branchCode, db, ready, refresh, dashboard };
}
