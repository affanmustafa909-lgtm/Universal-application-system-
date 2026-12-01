import { authFetch } from "../../lib/authFetch";
import {
  loadMobizoneDb,
  mergeMobizoneDb,
  replaceMobizoneDbFromCloud,
  type MobizoneDb,
} from "./mobizoneStore";

export type MobizoneLedgerCloudPayload = {
  branchCode: string;
  revisedAt: string | null;
  db: MobizoneDb | null;
  updatedAt?: string | null;
};

const META_PREFIX = "mobizone-db-meta-v1:";
const pushTimers = new Map<string, ReturnType<typeof setTimeout>>();
let syncing = false;
let syncWaiters: Array<() => void> = [];

function metaKey(branchCode: string): string {
  return `${META_PREFIX}${normalizeBranchCode(branchCode)}`;
}

export function getLocalLedgerRevisedAt(branchCode: string): string | null {
  try {
    const raw = localStorage.getItem(metaKey(branchCode));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { revisedAt?: string };
    return parsed.revisedAt ?? null;
  } catch {
    return null;
  }
}

export function setLocalLedgerRevisedAt(branchCode: string, revisedAt: string): void {
  try {
    localStorage.setItem(metaKey(branchCode), JSON.stringify({ revisedAt }));
  } catch {
    /* ignore */
  }
}

function scrubDbForCloud(db: MobizoneDb): MobizoneDb {
  const raw = JSON.stringify(db).replace(/"(data:[^"]{512,})"/g, '""');
  return JSON.parse(raw) as MobizoneDb;
}

/** True when there is no real business activity (ignore seeded bank/expense masters). */
function isDbEmpty(db: MobizoneDb | null | undefined): boolean {
  if (!db) return true;
  return (
    db.devices.length === 0 &&
    db.sales.length === 0 &&
    db.purchases.length === 0 &&
    db.customers.length === 0 &&
    db.ledger.length === 0 &&
    (db.expenses?.length ?? 0) === 0 &&
    (db.vouchers?.length ?? 0) === 0 &&
    !(db.cashOpeningBalancePkr > 0)
  );
}

function sortedIds(rows: { id: string }[]): string {
  return rows
    .map((r) => r.id)
    .sort()
    .join(",");
}

/** Lightweight fingerprint for merge vs local/cloud comparisons. */
export function mobizoneDbSyncFingerprint(db: MobizoneDb): string {
  return JSON.stringify({
    customers: sortedIds(db.customers),
    devices: sortedIds(db.devices),
    sales: sortedIds(db.sales),
    purchases: sortedIds(db.purchases),
    bankAccounts: sortedIds(db.bankAccounts),
    shopkeepers: sortedIds(db.shopkeepers),
    ledger: sortedIds(db.ledger),
    expenses: sortedIds(db.expenses),
    expenseAccounts: sortedIds(db.expenseAccounts),
    vouchers: sortedIds(db.vouchers),
    cashOpeningBalancePkr: db.cashOpeningBalancePkr,
  });
}

function maxIso(...candidates: (string | null | undefined)[]): string {
  let max = "";
  for (const c of candidates) {
    if (c && c > max) max = c;
  }
  return max || new Date().toISOString();
}

function normalizeBranchCode(branchCode: string): string {
  return (branchCode || "MAIN").trim().toUpperCase() || "MAIN";
}

async function withSyncLock<T>(fn: () => Promise<T>): Promise<T> {
  while (syncing) {
    await new Promise<void>((resolve) => {
      syncWaiters.push(resolve);
    });
  }
  syncing = true;
  try {
    return await fn();
  } finally {
    syncing = false;
    const waiters = syncWaiters;
    syncWaiters = [];
    for (const w of waiters) w();
  }
}

export async function fetchCloudMobizoneLedger(
  branchCode: string,
): Promise<MobizoneLedgerCloudPayload | null> {
  const code = encodeURIComponent(normalizeBranchCode(branchCode));
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    // Large shop ledgers need more than 12s on mobile networks.
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 45_000) : null;
    try {
      const res = await authFetch(
        `/v1/operations/mobizone-ledger?branchCode=${code}`,
        ctrl ? { signal: ctrl.signal } : undefined,
      );
      if (!res.ok) {
        if (attempt < 2) continue;
        return null;
      }
      return (await res.json()) as MobizoneLedgerCloudPayload;
    } catch {
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
        continue;
      }
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  return null;
}

export async function pushMobizoneLedgerToCloud(
  branchCode: string,
  opts?: { allowWhileSyncing?: boolean },
): Promise<boolean> {
  if (!branchCode) return false;
  if (syncing && !opts?.allowWhileSyncing) return false;
  const code = normalizeBranchCode(branchCode);
  const local = loadMobizoneDb(code);
  if (isDbEmpty(local)) return false;

  // Never overwrite a richer cloud ledger with a thinner local snapshot.
  if (!opts?.allowWhileSyncing) {
    const cloud = await fetchCloudMobizoneLedger(code);
    if (cloud?.db && !isDbEmpty(cloud.db)) {
      const merged = mergeMobizoneDb(local, cloud.db);
      if (mobizoneDbSyncFingerprint(merged) !== mobizoneDbSyncFingerprint(local)) {
        replaceMobizoneDbFromCloud(code, merged);
      }
    }
  }

  const toPush = loadMobizoneDb(code);
  if (isDbEmpty(toPush)) return false;
  const revisedAt = getLocalLedgerRevisedAt(code) || new Date().toISOString();
  setLocalLedgerRevisedAt(code, revisedAt);
  const payload = {
    branchCode: code,
    revisedAt,
    db: scrubDbForCloud(toPush),
  };
  try {
    const res = await authFetch("/v1/operations/mobizone-ledger", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Debounced push after local writes so laptop ↔ mobile stay aligned. */
export function scheduleMobizoneLedgerPush(branchCode: string, delayMs = 1800): void {
  if (!branchCode) return;
  const code = normalizeBranchCode(branchCode);
  const prev = pushTimers.get(code);
  if (prev) clearTimeout(prev);
  pushTimers.set(
    code,
    setTimeout(() => {
      pushTimers.delete(code);
      void pushMobizoneLedgerToCloud(code);
    }, delayMs),
  );
}

/**
 * Pull cloud ledger and merge with local (union by id).
 * Returns true if local DB was updated from cloud/merge.
 */
export async function pullMobizoneLedgerFromCloud(branchCode: string): Promise<boolean> {
  if (!branchCode) return false;
  return withSyncLock(async () => {
    const code = normalizeBranchCode(branchCode);
    const cloud = await fetchCloudMobizoneLedger(code);
    if (!cloud?.db || isDbEmpty(cloud.db)) return false;

    const local = loadMobizoneDb(code);
    const localAt = getLocalLedgerRevisedAt(code);
    const cloudAt = cloud.revisedAt || cloud.updatedAt || null;

    if (isDbEmpty(local)) {
      replaceMobizoneDbFromCloud(code, cloud.db);
      setLocalLedgerRevisedAt(code, maxIso(cloudAt));
      return true;
    }

    const merged = mergeMobizoneDb(local, cloud.db);
    const localFp = mobizoneDbSyncFingerprint(local);
    const mergedFp = mobizoneDbSyncFingerprint(merged);
    const cloudFp = mobizoneDbSyncFingerprint(cloud.db);
    const localChanged = mergedFp !== localFp;

    if (localChanged) {
      replaceMobizoneDbFromCloud(code, merged);
      setLocalLedgerRevisedAt(code, maxIso(localAt, cloudAt));
    }

    if (mergedFp !== cloudFp) {
      await pushMobizoneLedgerToCloud(code, { allowWhileSyncing: true });
    }

    return localChanged;
  });
}

/** Manual Sync button — pull (merge) then push merged local. */
export async function syncMobizoneLedgerNow(
  branchCode: string,
): Promise<"pulled" | "pushed" | "ok" | "offline"> {
  if (!branchCode) return "offline";
  const code = normalizeBranchCode(branchCode);
  const pulled = await pullMobizoneLedgerFromCloud(code);
  const pushed = await pushMobizoneLedgerToCloud(code);
  if (pulled) return "pulled";
  if (pushed) return "pushed";
  const cloud = await fetchCloudMobizoneLedger(code);
  return cloud ? "ok" : "offline";
}
