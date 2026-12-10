import { useEffect, useState, type FormEvent } from "react";
import { CAMERA_BRANDS } from "../vendor/shared";
import { CameraLiveView } from "../components/CameraLiveView";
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
  metadata?: Record<string, unknown>;
};

export function CamerasPage({
  session,
  onSession,
}: {
  session: Session;
  onSession?: (s: Session) => void;
}): JSX.Element {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [watchingId, setWatchingId] = useState<string | null>(null);
  const [name, setName] = useState("Dining floor cam");
  const [brand, setBrand] = useState<string>("onvif");
  const [host, setHost] = useState("192.168.1.64");
  const [streamUrl, setStreamUrl] = useState("rtsp://192.168.1.64:554/stream1");
  const [previewUrl, setPreviewUrl] = useState(
    "https://skynewsau-live.akamaized.net/hls/live/2002689/skynewsau-extra1/master.m3u8",
  );
  const [branchId, setBranchId] = useState<string | undefined>(session.branches[0]?.id);

  async function syncWorkspace() {
    const me = await apiFetch<{
      user: Session["user"];
      organization: Session["organization"];
      branches: Session["branches"];
    }>("/v1/auth/me", { token: session.accessToken });
    const next: Session = {
      ...session,
      user: me.user,
      organization: me.organization,
      branches: me.branches,
    };
    onSession?.(next);
    setBranchId(me.branches[0]?.id);
    return me.branches[0]?.id as string | undefined;
  }

  async function refresh() {
    const data = await apiFetch<{ cameras: Camera[] }>("/v1/cameras", {
      token: session.accessToken,
    });
    setCameras(data.cameras);
  }

  useEffect(() => {
    (async () => {
      try {
        await syncWorkspace();
        await refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Load failed");
      }
    })();
  }, [session.accessToken]);

  async function addCamera(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      let resolvedBranch = branchId;
      if (!resolvedBranch) resolvedBranch = await syncWorkspace();
      const created = await apiFetch<{ camera: Camera }>("/v1/cameras", {
        method: "POST",
        token: session.accessToken,
        body: JSON.stringify({
          ...(resolvedBranch ? { branchId: resolvedBranch } : {}),
          name,
          brand,
          protocol: brand === "rtsp" ? "rtsp" : brand === "onvif" ? "onvif" : "rtsp",
          host,
          port: 554,
          streamUrl,
          previewUrl: previewUrl.trim() || null,
          enabled: true,
          tags: [],
          metadata: {},
        }),
      });
      setNotice("Camera registered — opening live view with AI points");
      await refresh();
      setWatchingId(created.camera.id);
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
    if (watchingId === id) setWatchingId(null);
    await refresh();
  }

  return (
    <div>
      <h2 className="page-title">Cameras</h2>
      <p className="page-sub">
        Add IP cameras, watch the live feed in-browser, and see AI-generated detection points on the
        video.
      </p>

      {watchingId ? (
        <div className="card" style={{ marginTop: "1.25rem" }}>
          <CameraLiveView
            session={session}
            cameraId={watchingId}
            onClose={() => setWatchingId(null)}
          />
        </div>
      ) : null}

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
        </div>
        <div className="row">
          <label className="field">
            <span>RTSP / stream URL</span>
            <input value={streamUrl} onChange={(e) => setStreamUrl(e.target.value)} />
          </label>
          <label className="field">
            <span>Browser preview URL (HLS / MP4 / MJPEG) — optional</span>
            <input
              value={previewUrl}
              onChange={(e) => setPreviewUrl(e.target.value)}
              placeholder="https://…/stream.m3u8 or .mp4"
            />
          </label>
        </div>
        <p className="muted" style={{ margin: 0, fontSize: "0.82rem" }}>
          RTSP cannot play in Chrome/Safari directly. Without a preview URL we show a demo live feed
          plus AI points so you can validate the workflow; connect edge HLS/WebRTC later for real
          RTSP video.
        </p>
        <button className="btn" type="submit">
          Add camera & open live view
        </button>
        {error ? <p className="error">{error}</p> : null}
        {notice ? <p className="success">{notice}</p> : null}
      </form>

      <div className="camera-grid" style={{ marginTop: "1rem" }}>
        {cameras.map((c) => (
          <div key={c.id} className="card camera-tile">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <strong>{c.name}</strong>
                <div className="mono muted">{c.streamUrl || c.host || "—"}</div>
              </div>
              <span className={`pill ${c.status === "online" ? "ok" : "warn"}`}>{c.status}</span>
            </div>
            <div className="row" style={{ marginTop: "0.85rem" }}>
              <button type="button" className="btn" onClick={() => setWatchingId(c.id)}>
                Live + AI points
              </button>
              <button type="button" className="btn secondary" onClick={() => toggle(c)}>
                {c.enabled ? "Disable" : "Enable"}
              </button>
              <button type="button" className="btn secondary" onClick={() => remove(c.id)}>
                Delete
              </button>
            </div>
          </div>
        ))}
        {cameras.length === 0 ? (
          <div className="card muted">No cameras yet — add one to open live video with AI points.</div>
        ) : null}
      </div>
    </div>
  );
}
