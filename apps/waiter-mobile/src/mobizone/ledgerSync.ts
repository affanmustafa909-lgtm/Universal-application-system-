import { authFetch } from "../lib/authFetch";
import {
  loadMobizoneDb,
  mergeMobizoneDb,
  replaceMobizoneDbFromCloud,
  type MobizoneDb,
} from "./storeCore";
import { mzStorageGet, mzStorageSet } from "./storage";

export type MobizoneLedgerCloudPayload = {
  branchCode: string;
  revisedAt: string | null;
  db: MobizoneDb | null;
  updatedAt?: string | null;
};

const META_PREFIX = "mobizone-db-meta-v1:";
const pushTimers = new Map<string, ReturnType<typeof setTimeout>>();
let syncing = false;

function metaKey(branchCode: string): string {
  return `${META_PREFIX}${branchCode || "MAIN"}`;
}

export function getLocalLedgerRevisedAt(branchCode: string): string | null {
  try {
    const raw = mzStorageGet(metaKey(branchCode));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { revisedAt?: string };
    return parsed.revisedAt ?? null;
  } catch {
    return null;
  }
}

export function setLocalLedgerRevisedAt(branchCode: string, revisedAt: string): void {
  mzStorageSet(metaKey(branchCode), JSON.stringify({ revisedAt }));
}

function scrubDbForCloud(db: MobizoneDb): MobizoneDb {
  const raw = JSON.stringify(db).replace(/"(data:[^"]{512,})"/g, '""');
  return JSON.parse(raw) as MobizoneDb;
}

function isDbEmpty(db: MobizoneDb | null | undefined): boolean {
  if (!db) return true;
  return (
    db.devices.length === 0 &&
    db.sales.length === 0 &&
    db.purchases.length === 0 &&
    db.customers.length === 0 &&
    db.ledger.length === 0 &&
    !(db.cashOpeningBalancePkr > 0)
  );
}

function sortedIds(rows: { id: string }[]): string {
  return rows
    .map((r) => r.id)
    .sort()
    .join(",");
}

function mobizoneDbSyncFingerprint(db: MobizoneDb): string {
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
  const now = new Date().toISOString();
  let max = now;
  for (const c of candidates) {
    if (c && c > max) max = c;
  }
  return max;
}

function normalizeBranchCode(branchCode: string): string {
  return (branchCode || "MAIN").trim().toUpperCase() || "MAIN";
}

export async function fetchCloudMobizoneLedger(
  branchCode: string,
): Promise<MobizoneLedgerCloudPayload | null> {
  const code = encodeURIComponent(normalizeBranchCode(branchCode));
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  // Large shop ledgers need more than 12s on mobile networks.
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 45_000) : null;
  try {
    const res = await authFetch(
      `/v1/operations/mobizone-ledger?branchCode=${code}`,
      ctrl ? { signal: ctrl.signal } : undefined,
    );
    if (!res.ok) return null;
    return (await res.json()) as MobizoneLedgerCloudPayload;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function pushMobizoneLedgerToCloud(
  branchCode: string,
  opts?: { allowWhileSyncing?: boolean },
): Promise<boolean> {
  if (!branchCode || (syncing && !opts?.allowWhileSyncing)) return false;
  const code = normalizeBranchCode(branchCode);
  const local = loadMobizoneDb(code);
  if (isDbEmpty(local)) return false;
  const revisedAt = getLocalLedgerRevisedAt(code) || new Date().toISOString();
  setLocalLedgerRevisedAt(code, revisedAt);
  try {
    const res = await authFetch("/v1/operations/mobizone-ledger", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branchCode: code,
        revisedAt,
        db: scrubDbForCloud(local),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function scheduleMobizoneLedgerPush(branchCode: string, delayMs = 1800): void {
  if (!branchCode) return;
  const prev = pushTimers.get(branchCode);
  if (prev) clearTimeout(prev);
  pushTimers.set(
    branchCode,
    setTimeout(() => {
      pushTimers.delete(branchCode);
      void pushMobizoneLedgerToCloud(branchCode);
    }, delayMs),
  );
}

export async function pullMobizoneLedgerFromCloud(branchCode: string): Promise<boolean> {
  if (!branchCode || syncing) return false;
  syncing = true;
  try {
    const cloud = await fetchCloudMobizoneLedger(branchCode);
    if (!cloud?.db || isDbEmpty(cloud.db)) return false;

    const local = loadMobizoneDb(branchCode);
    const localAt = getLocalLedgerRevisedAt(branchCode);
    const cloudAt = cloud.revisedAt || cloud.updatedAt || null;

    if (isDbEmpty(local)) {
      replaceMobizoneDbFromCloud(branchCode, cloud.db);
      setLocalLedgerRevisedAt(branchCode, maxIso(cloudAt));
      return true;
    }

    const merged = mergeMobizoneDb(local, cloud.db);
    const localFp = mobizoneDbSyncFingerprint(local);
    const mergedFp = mobizoneDbSyncFingerprint(merged);
    const cloudFp = mobizoneDbSyncFingerprint(cloud.db);
    const localChanged = mergedFp !== localFp;

    if (localChanged) {
      replaceMobizoneDbFromCloud(branchCode, merged);
      setLocalLedgerRevisedAt(branchCode, maxIso(localAt, cloudAt));
    }

    if (mergedFp !== cloudFp) {
      await pushMobizoneLedgerToCloud(branchCode, { allowWhileSyncing: true });
    }

    return localChanged;
  } finally {
    syncing = false;
  }
}

export async function syncMobizoneLedgerNow(
  branchCode: string,
): Promise<"pulled" | "pushed" | "ok" | "offline"> {
  if (!branchCode) return "offline";
  const pulled = await pullMobizoneLedgerFromCloud(branchCode);
  const pushed = await pushMobizoneLedgerToCloud(branchCode);
  if (pulled) return "pulled";
  if (pushed) return "pushed";
  const cloud = await fetchCloudMobizoneLedger(branchCode);
  return cloud ? "ok" : "offline";
}