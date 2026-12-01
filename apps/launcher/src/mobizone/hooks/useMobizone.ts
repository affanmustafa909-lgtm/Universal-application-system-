import { useCallback, useEffect, useMemo, useState } from "react";
import { usePopsStore } from "../../stores/popsStore";
import {
  hydrateMobizoneDb,
  loadMobizoneDb,
  registerMobizoneLedgerSyncHooks,
  seedFriendlyDefaults,
  type MobizoneDb,
} from "../lib/mobizoneStore";
import {
  pullMobizoneLedgerFromCloud,
  scheduleMobizoneLedgerPush,
  setLocalLedgerRevisedAt,
  syncMobizoneLedgerNow,
} from "../lib/mobizoneLedgerSync";

registerMobizoneLedgerSyncHooks({
  setRevisedAt: setLocalLedgerRevisedAt,
  onLocalSave: scheduleMobizoneLedgerPush,
});

export function useMobizoneBranchCode(): string | null {
  const raw = usePopsStore((s) => s.branch?.code ?? null);
  if (!raw) return null;
  return raw.trim().toUpperCase() || null;
}

function emptyUiDb(): MobizoneDb {
  return {
    customers: [],
    devices: [],
    sales: [],
    purchases: [],
    bankAccounts: [],
    shopkeepers: [],
    ledger: [],
    expenses: [],
    expenseAccounts: [],
    vouchers: [],
    cashOpeningBalancePkr: 0,
  };
}

/** Local-store snapshot with IndexedDB hydrate + refresh counter. */
export function useMobizoneDb(): {
  branchCode: string | null;
  db: MobizoneDb;
  refresh: () => void;
  ready: boolean;
  syncing: boolean;
  lastSync: string | null;
} {
  const branchCode = useMobizoneBranchCode();
  const [tick, setTick] = useState(0);
  const [ready, setReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);

  const bump = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!branchCode) {
      setReady(true);
      return;
    }
    let cancelled = false;
    setReady(false);
    setSyncing(true);
    void (async () => {
      await hydrateMobizoneDb(branchCode);
      if (cancelled) return;
      bump();
      try {
        // Cloud first — empty EXE/laptop after reinstall gets phone/laptop ledger before seed.
        await pullMobizoneLedgerFromCloud(branchCode);
        if (!cancelled) setLastSync(new Date().toISOString());
      } catch {
        /* offline — local IndexedDB still used */
      }
      if (cancelled) return;
      bump();
      seedFriendlyDefaults(branchCode);
      setReady(true);
      bump();
      setSyncing(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [branchCode, bump]);

  // Keep laptop data alive: auto-pull every 45s + when window regains focus.
  useEffect(() => {
    if (!branchCode) return;
    let cancelled = false;
    const run = async () => {
      setSyncing(true);
      try {
        await syncMobizoneLedgerNow(branchCode);
        if (!cancelled) {
          setLastSync(new Date().toISOString());
          bump();
        }
      } finally {
        if (!cancelled) setSyncing(false);
      }
    };
    const timer = setInterval(() => void run(), 45_000);
    const onFocus = () => void run();
    const onVis = () => {
      if (document.visibilityState === "visible") void run();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [branchCode, bump]);

  const refresh = useCallback(() => {
    if (!branchCode) {
      bump();
      return;
    }
    setSyncing(true);
    void syncMobizoneLedgerNow(branchCode)
      .then(() => setLastSync(new Date().toISOString()))
      .finally(() => {
        setSyncing(false);
        bump();
      });
  }, [branchCode, bump]);

  const db = useMemo((): MobizoneDb => {
    void tick;
    if (!branchCode) return emptyUiDb();
    return loadMobizoneDb(branchCode);
  }, [branchCode, tick]);

  return { branchCode, db, refresh, ready, syncing, lastSync };
}
