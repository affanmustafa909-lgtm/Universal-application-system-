import { useCallback, useEffect, useState } from "react";
import { BottomNav } from "../components/BottomNav";
import { loadBranch, loadSession } from "../lib/auth";
import {
  activePurchases,
  activeSales,
  formatPkr,
  loadDb,
  syncLedgerFromCloud,
  type WebDb,
} from "../lib/ledger";

type Tab = "sales" | "purchases";

export function HistoryPage(): React.JSX.Element {
  const branch = loadBranch()!;
  const session = loadSession()!;
  const [db, setDb] = useState<WebDb>(() => loadDb(branch.code));
  const [tab, setTab] = useState<Tab>("sales");

  const refresh = useCallback(async () => {
    const cloud = await syncLedgerFromCloud(branch.code, session.accessToken);
    if (cloud) setDb(cloud);
    else setDb(loadDb(branch.code));
  }, [branch.code, session.accessToken]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const sales = activeSales(db);
  const purchases = activePurchases(db);

  return (
    <>
      <main className="mz-page">
        <header className="mz-navy">
          <div>
            <h1>History</h1>
            <p className="sub">Sales & purchases · synced ledger</p>
          </div>
        </header>

        <div className="nav-row">
          <button type="button" className={`chip${tab === "sales" ? " active" : ""}`} onClick={() => setTab("sales")}>
            Sales ({sales.length})
          </button>
          <button
            type="button"
            className={`chip${tab === "purchases" ? " active" : ""}`}
            onClick={() => setTab("purchases")}
          >
            Purchases ({purchases.length})
          </button>
        </div>

        <section className="card">
          {tab === "sales"
            ? sales.map((s) => (
                <div key={s.id} className="list-row">
                  <div>
                    <strong>
                      {s.brand} {s.model}
                    </strong>
                    <div className="muted">
                      {s.customerName || "Customer"}
                      {s.imei ? ` · ${s.imei.slice(0, 10)}` : ""}
                      {s.remainingPkr > 0 ? ` · due ${formatPkr(s.remainingPkr)}` : ""}
                    </div>
                    <div className="muted">{new Date(s.createdAt).toLocaleString()}</div>
                  </div>
                  <div className="sale-amt">{formatPkr(s.pricePkr)}</div>
                </div>
              ))
            : purchases.map((p) => (
                <div key={p.id} className="list-row">
                  <div>
                    <strong>
                      {p.brand} {p.model}
                    </strong>
                    <div className="muted">
                      {p.sellerName || "Seller"}
                      {p.imei ? ` · ${p.imei.slice(0, 10)}` : ""}
                    </div>
                    <div className="muted">{new Date(p.createdAt).toLocaleString()}</div>
                  </div>
                  <div className="sale-amt">{formatPkr(p.purchasePricePkr)}</div>
                </div>
              ))}
          {(tab === "sales" ? sales : purchases).length === 0 ? (
            <p className="empty">Nothing here yet.</p>
          ) : null}
        </section>
      </main>
      <BottomNav />
    </>
  );
}
