import { activePurchases, activeSales, type PurchaseRow, type WebDb } from "./ledger";

/** Purchases still in stock: IMEI not yet sold (or blank IMEI kept until matched by id heuristic). */
export function inStockDevices(db: WebDb): PurchaseRow[] {
  const soldImeis = new Set(
    activeSales(db)
      .map((s) => s.imei.trim())
      .filter(Boolean),
  );
  return activePurchases(db).filter((p) => {
    const imei = p.imei.trim();
    if (!imei) return true;
    return !soldImeis.has(imei);
  });
}

export function stockSearch(rows: PurchaseRow[], q: string): PurchaseRow[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((p) => {
    const hay = `${p.brand} ${p.model} ${p.imei} ${p.sellerName}`.toLowerCase();
    return hay.includes(needle);
  });
}
