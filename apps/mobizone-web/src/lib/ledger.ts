import { apiFetch } from "./api";

export type SaleRow = {
  id: string;
  brand: string;
  model: string;
  imei: string;
  customerName: string;
  customerPhone: string;
  pricePkr: number;
  cashPkr: number;
  bankPkr: number;
  remainingPkr: number;
  createdAt: string;
  deletedAt?: string | null;
};

export type PurchaseRow = {
  id: string;
  brand: string;
  model: string;
  imei: string;
  sellerName: string;
  sellerPhone: string;
  purchasePricePkr: number;
  paidPkr: number;
  remainingPkr: number;
  createdAt: string;
  deletedAt?: string | null;
};

export type WebDb = {
  sales: SaleRow[];
  purchases: PurchaseRow[];
  cashOpeningBalancePkr: number;
};

type CloudDb = Record<string, unknown> & {
  sales?: Array<Record<string, unknown>>;
  purchases?: Array<Record<string, unknown>>;
  cashOpeningBalancePkr?: number;
};

function storageKey(branchCode: string): string {
  return `mobizone-web-db-v1:${branchCode || "MAIN"}`;
}

function metaKey(branchCode: string): string {
  return `mobizone-web-meta-v1:${branchCode || "MAIN"}`;
}

function emptyDb(): WebDb {
  return { sales: [], purchases: [], cashOpeningBalancePkr: 0 };
}

function recordStamp(row: Record<string, unknown>): string {
  const keys = ["updatedAt", "deletedAt", "returnedAt", "createdAt"] as const;
  let best = "";
  for (const k of keys) {
    const v = row[k];
    if (typeof v === "string" && v > best) best = v;
  }
  return best;
}

function mergeById<T extends { id: string; createdAt?: string; deletedAt?: string | null }>(
  local: T[],
  remote: T[],
): T[] {
  const map = new Map<string, T>();
  for (const row of local) map.set(row.id, row);
  for (const row of remote) {
    const prev = map.get(row.id);
    if (!prev) {
      map.set(row.id, row);
      continue;
    }
    const a = recordStamp(prev as unknown as Record<string, unknown>);
    const b = recordStamp(row as unknown as Record<string, unknown>);
    map.set(row.id, b >= a ? row : prev);
  }
  return Array.from(map.values()).sort((x, y) => String(y.createdAt ?? "").localeCompare(String(x.createdAt ?? "")));
}

function mapSale(s: Record<string, unknown>): SaleRow {
  return {
    id: String(s.id ?? crypto.randomUUID()),
    brand: String(s.brand ?? ""),
    model: String(s.model ?? ""),
    imei: String(s.imei ?? ""),
    customerName: String(s.customerName ?? ""),
    customerPhone: String(s.customerPhone ?? ""),
    pricePkr: Number(s.pricePkr ?? 0) || 0,
    cashPkr: Number((s.payment as { cashPkr?: number } | undefined)?.cashPkr ?? s.receivedPkr ?? 0) || 0,
    bankPkr: Number((s.payment as { bankPkr?: number } | undefined)?.bankPkr ?? 0) || 0,
    remainingPkr: Number(s.remainingPkr ?? 0) || 0,
    createdAt: String(s.createdAt ?? new Date().toISOString()),
    deletedAt: (s.deletedAt as string | null | undefined) ?? null,
  };
}

function mapPurchase(p: Record<string, unknown>): PurchaseRow {
  return {
    id: String(p.id ?? crypto.randomUUID()),
    brand: String(p.brand ?? ""),
    model: String(p.model ?? ""),
    imei: String(p.imei ?? ""),
    sellerName: String(p.sellerName ?? ""),
    sellerPhone: String(p.sellerPhone ?? ""),
    purchasePricePkr: Number(p.purchasePricePkr ?? 0) || 0,
    paidPkr: Number(p.paidPkr ?? 0) || 0,
    remainingPkr: Number(p.remainingPkr ?? 0) || 0,
    createdAt: String(p.createdAt ?? new Date().toISOString()),
    deletedAt: (p.deletedAt as string | null | undefined) ?? null,
  };
}

function saleToCloud(s: SaleRow): Record<string, unknown> {
  return {
    id: s.id,
    brand: s.brand,
    model: s.model,
    imei: s.imei,
    customerName: s.customerName,
    customerPhone: s.customerPhone,
    pricePkr: s.pricePkr,
    remainingPkr: s.remainingPkr,
    createdAt: s.createdAt,
    deletedAt: s.deletedAt ?? null,
    payment: { cashPkr: s.cashPkr, bankPkr: s.bankPkr },
  };
}

function purchaseToCloud(p: PurchaseRow): Record<string, unknown> {
  return {
    id: p.id,
    brand: p.brand,
    model: p.model,
    imei: p.imei,
    sellerName: p.sellerName,
    sellerPhone: p.sellerPhone,
    purchasePricePkr: p.purchasePricePkr,
    paidPkr: p.paidPkr,
    remainingPkr: p.remainingPkr,
    createdAt: p.createdAt,
    deletedAt: p.deletedAt ?? null,
    payment: { cashPkr: p.paidPkr, bankPkr: 0 },
  };
}

export function loadDb(branchCode: string): WebDb {
  try {
    const raw = localStorage.getItem(storageKey(branchCode));
    if (!raw) return emptyDb();
    const parsed = JSON.parse(raw) as Partial<WebDb>;
    return {
      sales: parsed.sales ?? [],
      purchases: parsed.purchases ?? [],
      cashOpeningBalancePkr: Number(parsed.cashOpeningBalancePkr ?? 0) || 0,
    };
  } catch {
    return emptyDb();
  }
}

export function saveDb(branchCode: string, db: WebDb): void {
  localStorage.setItem(storageKey(branchCode), JSON.stringify(db));
  localStorage.setItem(metaKey(branchCode), JSON.stringify({ revisedAt: new Date().toISOString() }));
}

export function formatPkr(n: number): string {
  return `Rs ${Math.round(n || 0).toLocaleString("en-PK")}`;
}

export function todayTotals(db: WebDb): { sales: number; purchases: number; profit: number } {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const iso = start.toISOString();
  const sales = db.sales
    .filter((s) => !s.deletedAt && s.createdAt >= iso)
    .reduce((a, s) => a + s.pricePkr, 0);
  const purchases = db.purchases
    .filter((p) => !p.deletedAt && p.createdAt >= iso)
    .reduce((a, p) => a + p.purchasePricePkr, 0);
  return { sales, purchases, profit: sales - purchases };
}

export function activeSales(db: WebDb): SaleRow[] {
  return db.sales.filter((s) => !s.deletedAt);
}

export function activePurchases(db: WebDb): PurchaseRow[] {
  return db.purchases.filter((p) => !p.deletedAt);
}

async function fetchCloudDb(branchCode: string, token: string): Promise<CloudDb | null> {
  const code = encodeURIComponent(branchCode || "MAIN");
  const res = await apiFetch(`/v1/operations/mobizone-ledger?branchCode=${code}`, {}, token);
  if (!res.ok) return null;
  const payload = (await res.json()) as { db?: CloudDb | null };
  return payload.db ?? null;
}

/** Pull cloud + merge into local web DB (never wipe other device data). */
export async function syncLedgerFromCloud(branchCode: string, token: string): Promise<WebDb | null> {
  const cloud = await fetchCloudDb(branchCode, token);
  if (!cloud) return null;
  const local = loadDb(branchCode);
  const remoteSales = (cloud.sales ?? []).map(mapSale);
  const remotePurchases = (cloud.purchases ?? []).map(mapPurchase);
  const merged: WebDb = {
    sales: mergeById(local.sales, remoteSales),
    purchases: mergeById(local.purchases, remotePurchases),
    cashOpeningBalancePkr: Math.max(
      Number(local.cashOpeningBalancePkr) || 0,
      Number(cloud.cashOpeningBalancePkr) || 0,
    ),
  };
  saveDb(branchCode, merged);
  return merged;
}

/**
 * Push web sales/purchases into the FULL cloud ledger.
 * Fetches cloud first and merges — never replaces devices/customers/ledger with empty arrays.
 */
export async function pushLedgerToCloud(branchCode: string, token: string, db: WebDb): Promise<boolean> {
  const cloud = (await fetchCloudDb(branchCode, token)) ?? {
    devices: [],
    customers: [],
    ledger: [],
    expenses: [],
    vouchers: [],
    expenseAccounts: [],
    bankAccounts: [],
    shopkeepers: [],
    sales: [],
    purchases: [],
    cashOpeningBalancePkr: 0,
  };

  const cloudSales = (cloud.sales ?? []).map(mapSale);
  const cloudPurchases = (cloud.purchases ?? []).map(mapPurchase);
  const mergedSales = mergeById(cloudSales, db.sales);
  const mergedPurchases = mergeById(cloudPurchases, db.purchases);

  const nextDb: CloudDb = {
    ...cloud,
    sales: mergedSales.map(saleToCloud),
    purchases: mergedPurchases.map(purchaseToCloud),
    cashOpeningBalancePkr: Math.max(
      Number(cloud.cashOpeningBalancePkr) || 0,
      Number(db.cashOpeningBalancePkr) || 0,
    ),
  };

  const res = await apiFetch(
    "/v1/operations/mobizone-ledger",
    {
      method: "PUT",
      body: JSON.stringify({
        branchCode,
        revisedAt: new Date().toISOString(),
        db: nextDb,
      }),
    },
    token,
  );
  return res.ok;
}

export async function syncNow(branchCode: string, token: string): Promise<"ok" | "offline"> {
  const merged = await syncLedgerFromCloud(branchCode, token);
  if (!merged) return "offline";
  const pushed = await pushLedgerToCloud(branchCode, token, merged);
  return pushed ? "ok" : "offline";
}
