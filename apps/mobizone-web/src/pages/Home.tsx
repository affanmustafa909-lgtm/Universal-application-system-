import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { clearBranch, clearSession, loadBranch, loadSession } from "../lib/auth";
import {
  activeSales,
  formatPkr,
  loadDb,
  syncLedgerFromCloud,
  syncNow,
  todayTotals,
  type WebDb,
} from "../lib/ledger";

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
  const recent = activeSales(db).slice(0, 8);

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
    <main className="home">
      <header className="topbar">
        <div>
          <p className="eyebrow">Zivra</p>
          <h1 className="brand">MobiZone</h1>
          <p className="tag">
            {branch.name} · {branch.code}
          </p>
        </div>
        <button type="button" className="btn btn-ghost btn-compact" onClick={() => void onSync()} disabled={syncing}>
          {syncing ? "Sync…" : "Sync"}
        </button>
      </header>

      {syncMsg ? <p className="banner">{syncMsg}</p> : null}

      <section className="kpi-grid">
        <article className="kpi">
          <p className="muted">Today sales</p>
          <p className="stat">{formatPkr(totals.sales)}</p>
        </article>
        <article className="kpi">
          <p className="muted">Today buy</p>
          <p className="stat">{formatPkr(totals.purchases)}</p>
        </article>
        <article className="kpi kpi-wide">
          <p className="muted">Today profit</p>
          <p className="stat">{formatPkr(totals.profit)}</p>
        </article>
      </section>

      <nav className="nav-row">
        <Link className="chip active" to="/sale">
          New sale
        </Link>
        <Link className="chip" to="/purchase">
          Purchase
        </Link>
        <Link className="chip" to="/receipt">
          Bill design
        </Link>
      </nav>

      <section className="card">
        <div className="card-head">
          <p style={{ margin: 0, fontWeight: 800 }}>Recent sales</p>
          <span className="muted">{recent.length} active</span>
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
        {recent.length === 0 ? <p className="muted">No active sales yet — tap Sync after mobile/desktop sales.</p> : null}
      </section>

      <button type="button" className="btn btn-ghost" onClick={logout}>
        Sign out
      </button>
    </main>
  );
}
