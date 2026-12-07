import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BottomNav } from "../components/BottomNav";
import { loadBranch, loadSession } from "../lib/auth";
import { loadDb, pushLedgerToCloud, saveDb, type SaleRow } from "../lib/ledger";

export function SalePage(): React.JSX.Element {
  const navigate = useNavigate();
  const branch = loadBranch()!;
  const session = loadSession()!;
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [imei, setImei] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [pricePkr, setPricePkr] = useState("");
  const [cashPkr, setCashPkr] = useState("");
  const [bankPkr, setBankPkr] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const price = Number(pricePkr) || 0;
  const cash = Number(cashPkr) || 0;
  const bank = Number(bankPkr) || 0;
  const remaining = Math.max(0, price - cash - bank);

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (!brand.trim() || !model.trim() || price <= 0) {
        throw new Error("Brand, model, and price are required.");
      }
      const row: SaleRow = {
        id: crypto.randomUUID(),
        brand: brand.trim(),
        model: model.trim(),
        imei: imei.trim(),
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        pricePkr: price,
        cashPkr: cash,
        bankPkr: bank,
        remainingPkr: remaining,
        createdAt: new Date().toISOString(),
      };
      const db = loadDb(branch.code);
      db.sales = [row, ...db.sales];
      saveDb(branch.code, db);
      void pushLedgerToCloud(branch.code, session.accessToken, db);
      navigate("/home", { replace: true });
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
            <h1>New sale</h1>
            <p className="sub">Sell phone · cash / bank / udhaar</p>
          </div>
          <Link className="btn btn-ghost btn-compact" to="/home" style={{ color: "var(--on-navy)", borderColor: "rgba(233,238,243,0.25)" }}>
            Close
          </Link>
        </header>

        <form className="card" onSubmit={onSubmit}>
          <p className="section-label" style={{ marginTop: 0 }}>
            Device
          </p>
          <div className="field">
            <label>Brand</label>
            <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Apple / Samsung…" required />
          </div>
          <div className="field">
            <label>Model</label>
            <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="iPhone 14 Pro…" required />
          </div>
          <div className="field">
            <label>IMEI</label>
            <input value={imei} onChange={(e) => setImei(e.target.value)} placeholder="15-digit IMEI" inputMode="numeric" />
          </div>

          <p className="section-label">Customer</p>
          <div className="field">
            <label>Name</label>
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
          </div>
          <div className="field">
            <label>Phone</label>
            <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} inputMode="tel" />
          </div>

          <p className="section-label">Payment</p>
          <div className="field">
            <label>Sale price (PKR)</label>
            <input inputMode="numeric" value={pricePkr} onChange={(e) => setPricePkr(e.target.value)} required />
          </div>
          <div className="pay-row">
            <div className="field">
              <label>Cash</label>
              <input inputMode="numeric" value={cashPkr} onChange={(e) => setCashPkr(e.target.value)} />
            </div>
            <div className="field">
              <label>Bank</label>
              <input inputMode="numeric" value={bankPkr} onChange={(e) => setBankPkr(e.target.value)} />
            </div>
          </div>
          {price > 0 ? (
            <p className="muted" style={{ marginTop: 10 }}>
              Remaining (udhaar): <strong style={{ color: remaining ? "var(--danger)" : "var(--ok)" }}>{remaining.toLocaleString("en-PK")}</strong>
            </p>
          ) : null}

          {error ? <p className="error">{error}</p> : null}
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save sale"}
          </button>
        </form>
      </main>
      <BottomNav />
    </>
  );
}
