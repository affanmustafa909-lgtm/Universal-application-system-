import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "../lib/api";
import type { Session } from "../lib/session";

type Device = {
  id: string;
  name: string;
  deviceKey: string;
  status: string;
  localIp: string | null;
  version: string | null;
  lastHeartbeatAt: string | null;
};

export function DevicesPage({ session }: { session: Session }): JSX.Element {
  const [devices, setDevices] = useState<Device[]>([]);
  const [name, setName] = useState("Edge Connector 1");
  const [error, setError] = useState<string | null>(null);
  const branchId = session.branches[0]?.id;

  async function refresh() {
    const data = await apiFetch<{ devices: Device[] }>("/v1/devices", {
      token: session.accessToken,
    });
    setDevices(data.devices);
  }

  useEffect(() => {
    refresh().catch((err) => setError(err instanceof Error ? err.message : "Load failed"));
  }, [session.accessToken]);

  async function addDevice(e: FormEvent) {
    e.preventDefault();
    if (!branchId) return;
    setError(null);
    try {
      await apiFetch("/v1/devices", {
        method: "POST",
        token: session.accessToken,
        body: JSON.stringify({
          branchId,
          name,
          capabilities: ["inference", "rtsp", "onvif"],
        }),
      });
      setName("Edge Connector 1");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    }
  }

  async function simulateHeartbeat(deviceKey: string) {
    await apiFetch(`/v1/devices/${deviceKey}/heartbeat`, {
      method: "POST",
      body: JSON.stringify({ status: "online", localIp: "192.168.1.20", version: "0.1.0" }),
    });
    await refresh();
  }

  return (
    <div>
      <h2 className="page-title">Edge devices</h2>
      <p className="page-sub">
        Local AI Edge Connectors pair with a device key and heartbeat to this control plane.
      </p>

      <form className="card row" onSubmit={addDevice} style={{ marginTop: "1.25rem" }}>
        <label className="field">
          <span>Device name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <button className="btn" type="submit">
          Register device
        </button>
      </form>
      {error ? <p className="error">{error}</p> : null}

      <div className="card" style={{ marginTop: "1rem" }}>
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Device key</th>
              <th>Status</th>
              <th>Last heartbeat</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {devices.map((d) => (
              <tr key={d.id}>
                <td>{d.name}</td>
                <td className="mono">{d.deviceKey}</td>
                <td>
                  <span className={`pill ${d.status === "online" ? "ok" : "warn"}`}>{d.status}</span>
                </td>
                <td>{d.lastHeartbeatAt ? new Date(d.lastHeartbeatAt).toLocaleString() : "—"}</td>
                <td>
                  <button
                    type="button"
                    className="btn secondary"
                    onClick={() => simulateHeartbeat(d.deviceKey)}
                  >
                    Simulate heartbeat
                  </button>
                </td>
              </tr>
            ))}
            {devices.length === 0 ? (
              <tr>
                <td colSpan={5} className="muted">
                  No edge devices registered.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
