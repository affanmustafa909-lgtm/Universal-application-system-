import { useState, type FormEvent } from "react";
import { apiFetch } from "../lib/api";
import type { Session } from "../lib/session";

export function AuthPage({ onAuthed }: { onAuthed: (s: Session) => void }): JSX.Element {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [orgName, setOrgName] = useState("");
  const [country, setCountry] = useState("PK");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");

  async function submitLogin(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await apiFetch<Session>("/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      onAuthed(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  async function submitRegister(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await apiFetch<Session>("/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({
          organizationName: orgName,
          countryCode: country,
          adminName,
          adminEmail,
          adminPassword,
          branchName: "Main",
        }),
      });
      onAuthed(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="brand-kicker">Separate from Zivra ERP</div>
        <h1>AI Camera Monitoring</h1>
        <p className="muted" style={{ marginTop: "0.5rem" }}>
          Own login, organizations, branches, and cameras — launched from Zivra, never merged into
          POS. Zivra ERP passwords do not apply here; create an AI Camera org or use one already
          registered on this product.
        </p>

        <div className="row" style={{ marginTop: "1.25rem" }}>
          <button
            type="button"
            className={`btn ${mode === "login" ? "" : "secondary"}`}
            onClick={() => setMode("login")}
          >
            Sign in
          </button>
          <button
            type="button"
            className={`btn ${mode === "register" ? "" : "secondary"}`}
            onClick={() => setMode("register")}
          >
            Create organization
          </button>
        </div>

        {mode === "login" ? (
          <form className="stack" onSubmit={submitLogin}>
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                required
                minLength={6}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
              />
            </label>
            {error ? <p className="error">{error}</p> : null}
            <button className="btn" type="submit" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        ) : (
          <form className="stack" onSubmit={submitRegister}>
            <label className="field">
              <span>Organization</span>
              <input required value={orgName} onChange={(e) => setOrgName(e.target.value)} />
            </label>
            <label className="field">
              <span>Country code</span>
              <input required value={country} onChange={(e) => setCountry(e.target.value)} />
            </label>
            <label className="field">
              <span>Admin name</span>
              <input required value={adminName} onChange={(e) => setAdminName(e.target.value)} />
            </label>
            <label className="field">
              <span>Admin email</span>
              <input
                type="email"
                required
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                required
                minLength={8}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
              />
            </label>
            {error ? <p className="error">{error}</p> : null}
            <button className="btn" type="submit" disabled={busy}>
              {busy ? "Creating…" : "Create & sign in"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
