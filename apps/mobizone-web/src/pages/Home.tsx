import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BottomNav } from "../components/BottomNav";
import { ThemeToggle } from "../components/ThemeToggle";
import { clearBranch, clearSession, loadBranch, loadSession } from "../lib/auth";
import {
  activePurchases,
  activeSales,
  formatPkr,
  loadDb,
  syncLedgerFromCloud,
  syncNow,
  todayTotals,
  type WebDb,
} from "../lib/ledger";
import { inStockDevices } from "../lib/stock";

export function HomePage(): React.JSX.Element {
  const navigate = useNavigate();
  const branch = loadBranch()!;
  const session = loadSession()!;
  const [db, setDb] = useState<WebDb>(() => loadDb(branch.code));
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const refreshFromCloud = useCallback(async () => {
    const cloud = await syncLedgerFromCloud(branch.code, session.accessToken);
    if (cloud) setDb(cloud);
  }, [branch.code, session.accessToken]);

  useEffect(() => {
    void refreshFromCloud();
  }, [refreshFromCloud]);

  const totals = todayTotals(db);
  const recent = activeSales(db).slice(0, 6);
  const stockCount = inStockDevices(db).length;
  const due = activeSales(db).reduce((a, s) => a + (s.remainingPkr || 0), 0);
  const todayLabel = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  async function onSync(): Promise<void> {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const result = await syncNow(branch.code, session.accessToken);
      setDb(loadDb(branch.code));
      setSyncMsg(result === "ok" ? "Synced with shop cloud" : "Offline — local data kept");
    } catch {
      setSyncMsg("Sync failed");
    } finally {
      setSyncing(false);
    }
  }

  function logout(): void {
    clearSession();
    clearBranch();
    navigate("/", { replace: true });
  }

  return (
    <>
      <main className="mz-page">
        <header className="mz-navy">
          <div>
            <h1>{branch.name}</h1>
            <p className="sub">
              Order counter · {todayLabel} · {branch.code}
            </p>
          </div>
          <div className="mz-navy-actions">
            <ThemeToggle className="icon-btn ghost" />
            <button
              type="button"
              className="icon-btn"
              aria-label="Sync"
              onClick={() => void onSync()}
              disabled={syncing}
            >
              {syncing ? "…" : "↻"}
            </button>
          </div>
        </header>

        {syncMsg ? <p className="banner">{syncMsg}</p> : null}

        <p className="section-label">Order</p>
        <div className="order-strip">
          <Link className="order-cta primary" to="/sale">
            <strong>New sale</strong>
            <span className="muted">Sell phone · cash / bank</span>
          </Link>
          <Link className="order-cta" to="/purchase">
            <strong>Purchase</strong>
            <span className="muted">Buy · add stock</span>
          </Link>
        </div>

        <section className="kpi-grid">
          <article className="kpi">
            <p className="muted">Today sales</p>
            <p className="stat accent">{formatPkr(totals.sales)}</p>
          </article>
          <article className="kpi">
            <p className="muted">Today buy</p>
            <p className="stat">{formatPkr(totals.purchases)}</p>
          </article>
          <article className="kpi">
            <p className="muted">Today profit</p>
            <p className={`stat${totals.profit >= 0 ? " ok" : ""}`}>{formatPkr(totals.profit)}</p>
          </article>
          <article className="kpi">
            <p className="muted">Receivable</p>
            <p className="stat">{formatPkr(due)}</p>
          </article>
        </section>

        <p className="section-label">Quick</p>
        <div className="tile-grid">
          <Link className="tile" to="/stock">
            <span>Stock</span>
            <span className="metric">{stockCount} units</span>
          </Link>
          <Link className="tile" to="/history">
            <span>History</span>
            <span className="muted">
              {activeSales(db).length}s · {activePurchases(db).length}b
            </span>
          </Link>
          <Link className="tile" to="/receipt">
            <span>Bill print</span>
            <span className="muted">Design</span>
          </Link>
          <Link className="tile" to="/purchase">
            <span>Buy</span>
            <span className="muted">Add IMEI</span>
          </Link>
          <Link className="tile" to="/sale">
            <span>Sell</span>
            <span className="muted">Quick entry</span>
          </Link>
          <Link className="tile" to="/more">
            <span>More</span>
            <span className="muted">Sync · theme</span>
          </Link>
        </div>

        <section className="card">
          <div className="card-head">
            <strong>Recent sales</strong>
            <span className="badge">{recent.length}</span>
          </div>
          {recent.map((s) => (
            <div key={s.id} className="sale-row">
              <div>
                <strong>
                  {s.brand} {s.model}
                </strong>
                <div className="muted">
                  {s.customerName || "Customer"}
                  {s.imei ? ` · ${s.imei.slice(0, 8)}…` : ""}
                </div>
              </div>
              <div className="sale-amt">{formatPkr(s.pricePkr)}</div>
            </div>
          ))}
          {recent.length === 0 ? (
            <p className="empty">No sales yet — tap Sync after mobile/desktop activity.</p>
          ) : null}
        </section>

        <button type="button" className="btn btn-ghost" onClick={logout}>
          Sign out
        </button>
      </main>
      <BottomNav />
    </>
  );
}
