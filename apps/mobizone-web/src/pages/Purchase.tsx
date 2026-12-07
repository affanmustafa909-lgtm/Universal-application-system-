import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BottomNav } from "../components/BottomNav";
import { loadBranch, loadSession } from "../lib/auth";
import { loadDb, pushLedgerToCloud, saveDb, type PurchaseRow } from "../lib/ledger";

export function PurchasePage(): React.JSX.Element {
  const navigate = useNavigate();
  const branch = loadBranch()!;
  const session = loadSession()!;
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [imei, setImei] = useState("");
  const [sellerName, setSellerName] = useState("");
  const [sellerPhone, setSellerPhone] = useState("");
  const [purchasePricePkr, setPurchasePricePkr] = useState("");
  const [paidPkr, setPaidPkr] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const purchase = Number(purchasePricePkr) || 0;
  const paid = Number(paidPkr) || 0;
  const remaining = Math.max(0, purchase - paid);

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (!brand.trim() || !model.trim() || purchase <= 0) {
        throw new Error("Brand, model, and purchase price are required.");
      }
      const row: PurchaseRow = {
        id: crypto.randomUUID(),
        brand: brand.trim(),
        model: model.trim(),
        imei: imei.trim(),
        sellerName: sellerName.trim(),
        sellerPhone: sellerPhone.trim(),
        purchasePricePkr: purchase,
        paidPkr: paid,
        remainingPkr: remaining,
        createdAt: new Date().toISOString(),
      };
      const db = loadDb(branch.code);
      db.purchases = [row, ...db.purchases];
      saveDb(branch.code, db);
      void pushLedgerToCloud(branch.code, session.accessToken, db);
      navigate("/stock", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <main className="mz-page">
        <header className="mz-navy">
          <div>
            <h1>Purchase</h1>
            <p className="sub">Buy phone · add to stock</p>
          </div>
          <Link className="btn btn-ghost btn-compact" to="/stock" style={{ color: "var(--on-navy)", borderColor: "rgba(233,238,243,0.25)" }}>
            Close
          </Link>
        </header>

        <form className="card" onSubmit={onSubmit}>
          <p className="section-label" style={{ marginTop: 0 }}>
            Device
          </p>
          <div className="field">
            <label>Brand</label>
            <input value={brand} onChange={(e) => setBrand(e.target.value)} required />
          </div>
          <div className="field">
            <label>Model</label>
            <input value={model} onChange={(e) => setModel(e.target.value)} required />
          </div>
          <div className="field">
            <label>IMEI</label>
            <input value={imei} onChange={(e) => setImei(e.target.value)} inputMode="numeric" />
          </div>

          <p className="section-label">Seller</p>
          <div className="field">
            <label>Name</label>
            <input value={sellerName} onChange={(e) => setSellerName(e.target.value)} />
          </div>
          <div className="field">
            <label>Phone</label>
            <input value={sellerPhone} onChange={(e) => setSellerPhone(e.target.value)} inputMode="tel" />
          </div>

          <p className="section-label">Payment</p>
          <div className="field">
            <label>Purchase price (PKR)</label>
            <input
              inputMode="numeric"
              value={purchasePricePkr}
              onChange={(e) => setPurchasePricePkr(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label>Paid</label>
            <input inputMode="numeric" value={paidPkr} onChange={(e) => setPaidPkr(e.target.value)} />
          </div>
          {purchase > 0 ? (
            <p className="muted" style={{ marginTop: 10 }}>
              Remaining payable: <strong>{remaining.toLocaleString("en-PK")}</strong>
            </p>
          ) : null}

          {error ? <p className="error">{error}</p> : null}
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save purchase"}
          </button>
        </form>
      </main>
      <BottomNav />
    </>
  );
}
