import { useEffect, useMemo, useRef, useState } from "react";
import Hls from "hls.js";
import { apiFetch, resolveMediaUrl } from "../lib/api";
import type { Session } from "../lib/session";

export type AiPoint = {
  id: string;
  label: string;
  confidence: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: string;
};

type LivePayload = {
  camera: {
    id: string;
    name: string;
    brand: string;
    status: string;
    enabled: boolean;
    streamUrl: string | null;
  };
  playback: {
    mode: "browser" | "mjpeg" | "demo" | "rtsp" | "none";
    playUrl: string | null;
    sourceUrl: string | null;
    note: string;
  };
  aiPoints: AiPoint[];
  generatedAt: string;
};

const KIND_COLOR: Record<string, string> = {
  person: "#3dd6c6",
  table: "#7fd99a",
  queue: "#f0b429",
  anomaly: "#f07178",
  vehicle: "#7aa2ff",
  object: "#c4b5fd",
};

export function CameraLiveView({
  session,
  cameraId,
  onClose,
}: {
  session: Session;
  cameraId: string;
  onClose?: () => void;
}): JSX.Element {
  const [live, setLive] = useState<LivePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  async function load() {
    const data = await apiFetch<LivePayload>(`/v1/cameras/${cameraId}/live`, {
      token: session.accessToken,
    });
    setLive(data);
  }

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const data = await apiFetch<LivePayload>(`/v1/cameras/${cameraId}/live`, {
          token: session.accessToken,
        });
        if (!cancelled) {
          setLive(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Live load failed");
      }
    };
    void tick();
    const id = window.setInterval(tick, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [cameraId, session.accessToken]);

  async function runScan() {
    setScanning(true);
    setError(null);
    try {
      await apiFetch(`/v1/cameras/${cameraId}/ai-scan`, {
        method: "POST",
        token: session.accessToken,
        body: "{}",
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI scan failed");
    } finally {
      setScanning(false);
    }
  }

  const points = live?.aiPoints ?? [];
  const playUrl = resolveMediaUrl(live?.playback.playUrl);
  const mode = live?.playback.mode;
  const kindSummary = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of points) map.set(p.kind, (map.get(p.kind) ?? 0) + 1);
    return [...map.entries()];
  }, [points]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !playUrl || mode === "mjpeg") return;

    const isHls = /\.m3u8($|\?)/i.test(playUrl) || playUrl.includes("/hls/");
    let hls: Hls | null = null;

    if (isHls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(playUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        void video.play().catch(() => undefined);
      });
    } else if (isHls && video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = playUrl;
      void video.play().catch(() => undefined);
    } else {
      video.src = playUrl;
      void video.play().catch(() => undefined);
    }

    return () => {
      if (hls) hls.destroy();
      video.removeAttribute("src");
      video.load();
    };
  }, [playUrl, mode]);

  return (
    <div className="live-panel">
      <div className="live-toolbar">
        <div>
          <h3 className="live-title">{live?.camera.name ?? "Live camera"}</h3>
          <p className="muted" style={{ margin: "0.25rem 0 0", fontSize: "0.85rem" }}>
            {live?.playback.note ?? "Loading stream + AI points…"}
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn" disabled={scanning} onClick={() => void runScan()}>
            {scanning ? "Scanning…" : "Run AI scan"}
          </button>
          {onClose ? (
            <button type="button" className="btn secondary" onClick={onClose}>
              Close
            </button>
          ) : null}
        </div>
      </div>

      {error ? <p className="error">{error}</p> : null}

      <div className="live-layout">
        <div className="live-stage">
          {playUrl && mode === "mjpeg" ? (
            <img className="live-media" src={playUrl} alt={live?.camera.name ?? "Camera"} />
          ) : playUrl ? (
            <video
              ref={videoRef}
              className="live-media"
              autoPlay
              muted
              loop
              playsInline
              controls
            />
          ) : (
            <div className="live-empty muted">No playable stream URL</div>
          )}

          <div className="live-overlay" aria-hidden>
            {points.map((p) => (
              <div
                key={p.id}
                className="ai-box"
                style={{
                  left: `${p.x * 100}%`,
                  top: `${p.y * 100}%`,
                  width: `${p.w * 100}%`,
                  height: `${p.h * 100}%`,
                  borderColor: KIND_COLOR[p.kind] ?? "#3dd6c6",
                }}
              >
                <span
                  className="ai-label"
                  style={{ background: KIND_COLOR[p.kind] ?? "#3dd6c6" }}
                >
                  {p.label} · {Math.round(p.confidence * 100)}%
                </span>
              </div>
            ))}
          </div>

          <div className="live-badge">
            <span className={`pill ${live?.camera.enabled ? "ok" : "warn"}`}>
              {live?.camera.status ?? "…"}
            </span>
            <span className="pill">{mode ?? "…"}</span>
            <span className="pill">{points.length} AI points</span>
          </div>
        </div>

        <aside className="live-side card">
          <h4 style={{ margin: 0 }}>AI-generated points</h4>
          <p className="muted" style={{ margin: "0.35rem 0 0.75rem", fontSize: "0.82rem" }}>
            Edge-style detections refresh every few seconds. Run AI scan to push an event.
          </p>
          <div className="row" style={{ marginBottom: "0.75rem" }}>
            {kindSummary.map(([kind, n]) => (
              <span key={kind} className="pill" style={{ borderColor: KIND_COLOR[kind] }}>
                {kind}: {n}
              </span>
            ))}
          </div>
          <ul className="ai-list">
            {points.map((p) => (
              <li key={p.id}>
                <strong style={{ color: KIND_COLOR[p.kind] ?? "var(--accent)" }}>{p.label}</strong>
                <span className="muted">
                  {" "}
                  {Math.round(p.confidence * 100)}% · {p.kind}
                </span>
              </li>
            ))}
            {points.length === 0 ? <li className="muted">No detections (camera disabled?).</li> : null}
          </ul>
          <p className="mono muted" style={{ fontSize: "0.72rem", marginTop: "1rem" }}>
            Source: {live?.playback.sourceUrl || "—"}
          </p>
        </aside>
      </div>
    </div>
  );
}
