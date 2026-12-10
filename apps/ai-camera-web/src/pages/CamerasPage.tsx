import { useEffect, useState, type FormEvent } from "react";
import { CAMERA_BRANDS } from "../vendor/shared";
import { apiFetch } from "../lib/api";
import type { Session } from "../lib/session";

type Camera = {
  id: string;
  name: string;
  brand: string;
  protocol: string;
  status: string;
  enabled: boolean;
  branchId: string;
  streamUrl: string | null;
  host: string | null;
};

export function CamerasPage({ session }: { session: Session }): JSX.Element {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [name, setName] = useState("Dining floor cam");
  const [brand, setBrand] = useState<string>("onvif");
  const [host, setHost] = useState("192.168.1.64");
  const [streamUrl, setStreamUrl] = useState("rtsp://192.168.1.64:554/stream1");
  const branchId = session.branches[0]?.id;

  async function refresh() {
    const data = await apiFetch<{ cameras: Camera[] }>("/v1/cameras", {
      token: session.accessToken,
    });
    setCameras(data.cameras);
  }

  useEffect(() => {
    refresh().catch((err) => setError(err instanceof Error ? err.message : "Load failed"));
  }, [session.accessToken]);

  async function addCamera(e: FormEvent) {
    e.preventDefault();
    if (!branchId) return setError("No branch available");
    setError(null);
    setNotice(null);
    try {
      await apiFetch("/v1/cameras", {
        method: "POST",
        token: session.accessToken,
        body: JSON.stringify({
          branchId,
          name,
          brand,
          protocol: brand === "rtsp" ? "rtsp" : brand === "onvif" ? "onvif" : "rtsp",
          host,
          port: 554,
          streamUrl,
          enabled: true,
          tags: [],
          metadata: {},
        }),
      });
      setNotice("Camera registered");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    }
  }

  async function toggle(camera: Camera) {
    await apiFetch(`/v1/cameras/${camera.id}`, {
      method: "PATCH",
      token: session.accessToken,
      body: JSON.stringify({ enabled: !camera.enabled }),
    });
    await refresh();
  }

  async function remove(id: string) {
    await apiFetch(`/v1/cameras/${id}`, {
      method: "DELETE",
      token: session.accessToken,
    });
    await refresh();
  }

  return (
    <div>
      <h2 className="page-title">Cameras</h2>
      <p className="page-sub">Register multi-brand IP cameras. Streams are processed by edge agents.</p>

      <form className="card stack" onSubmit={addCamera} style={{ marginTop: "1.25rem" }}>
        <div className="row">
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label className="field">
            <span>Brand</span>
            <select value={brand} onChange={(e) => setBrand(e.target.value)}>
              {CAMERA_BRANDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Host</span>
            <input value={host} onChange={(e) => setHost(e.target.value)} />
          </label>
          <label className="field">
            <span>RTSP URL</span>
            <input value={streamUrl} onChange={(e) => setStreamUrl(e.target.value)} />
          </label>
        </div>
        <button className="btn" type="submit">
          Add camera
        </button>
        {error ? <p className="error">{error}</p> : null}
        {notice ? <p className="success">{notice}</p> : null}
      </form>

      <div className="card" style={{ marginTop: "1rem" }}>
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Brand</th>
              <th>Status</th>
              <th>Enabled</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {cameras.map((c) => (
              <tr key={c.id}>
                <td>
                  <div>{c.name}</div>
                  <div className="mono muted">{c.streamUrl || c.host || "—"}</div>
                </td>
                <td>{c.brand}</td>
                <td>
                  <span className={`pill ${c.status === "online" ? "ok" : "warn"}`}>{c.status}</span>
                </td>
                <td>{c.enabled ? "Yes" : "No"}</td>
                <td>
                  <div className="row">
                    <button type="button" className="btn secondary" onClick={() => toggle(c)}>
                      {c.enabled ? "Disable" : "Enable"}
                    </button>
                    <button type="button" className="btn secondary" onClick={() => remove(c.id)}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {cameras.length === 0 ? (
              <tr>
                <td colSpan={5} className="muted">
                  No cameras yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
