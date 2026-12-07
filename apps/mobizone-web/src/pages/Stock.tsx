import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BottomNav } from "../components/BottomNav";
import { loadBranch, loadSession } from "../lib/auth";
import { formatPkr, loadDb, syncLedgerFromCloud, type WebDb } from "../lib/ledger";
import { inStockDevices, stockSearch } from "../lib/stock";

export function StockPage(): React.JSX.Element {
  const branch = loadBranch()!;
  const session = loadSession()!;
  const [db, setDb] = useState<WebDb>(() => loadDb(branch.code));
  const [q, setQ] = useState("");

  const refresh = useCallback(async () => {
    const cloud = await syncLedgerFromCloud(branch.code, session.accessToken);
    if (cloud) setDb(cloud);
    else setDb(loadDb(branch.code));
  }, [branch.code, session.accessToken]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const stock = useMemo(() => stockSearch(inStockDevices(db), q), [db, q]);
  const value = stock.reduce((a, p) => a + p.purchasePricePkr, 0);

  return (
    <>
      <main className="mz-page">
        <header className="mz-navy">
          <div>
            <h1>Stock</h1>
            <p className="sub">
              {stock.length} in stock · {formatPkr(value)} cost
            </p>
          </div>
          <Link className="btn btn-primary btn-compact" to="/purchase" style={{ marginTop: 0 }}>
            + Add
          </Link>
        </header>

        <div className="search-bar">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search brand, model, IMEI…"
            aria-label="Search stock"
          />
        </div>

        <section className="card">
          {stock.map((p) => (
            <div key={p.id} className="list-row">
              <div>
                <strong>
                  {p.brand} {p.model}
                </strong>
                <div className="muted">
                  {p.imei || "No IMEI"}
                  {p.sellerName ? ` · ${p.sellerName}` : ""}
                </div>
              </div>
              <div className="sale-amt">{formatPkr(p.purchasePricePkr)}</div>
            </div>
          ))}
          {stock.length === 0 ? (
            <p className="empty">
              {q ? "No matches." : "No phones in stock. Add a purchase."}
            </p>
          ) : null}
        </section>
      </main>
      <BottomNav />
    </>
  );
}
