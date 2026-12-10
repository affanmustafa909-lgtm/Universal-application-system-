import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

type FrameBox = { left: number; top: number; width: number; height: number };

const KIND_COLOR: Record<string, string> = {
  person: "#3dd6c6",
  table: "#7fd99a",
  queue: "#f0b429",
  anomaly: "#f07178",
  vehicle: "#7aa2ff",
  object: "#c4b5fd",
};

function computeContainRect(
  containerW: number,
  containerH: number,
  mediaW: number,
  mediaH: number,
): FrameBox {
  if (!containerW || !containerH || !mediaW || !mediaH) {
    return { left: 0, top: 0, width: containerW, height: containerH };
  }
  const scale = Math.min(containerW / mediaW, containerH / mediaH);
  const width = mediaW * scale;
  const height = mediaH * scale;
  return {
    left: (containerW - width) / 2,
    top: (containerH - height) / 2,
    width,
    height,
  };
}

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
  const [frame, setFrame] = useState<FrameBox>({ left: 0, top: 0, width: 0, height: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const playUrlRef = useRef<string | null>(null);

  const playUrl = resolveMediaUrl(live?.playback.playUrl);
  const mode = live?.playback.mode;
  const points = live?.aiPoints ?? [];

  const syncFrame = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const media = mode === "mjpeg" ? imageRef.current : videoRef.current;
    const mw =
      mode === "mjpeg"
        ? imageRef.current?.naturalWidth || 0
        : videoRef.current?.videoWidth || 0;
    const mh =
      mode === "mjpeg"
        ? imageRef.current?.naturalHeight || 0
        : videoRef.current?.videoHeight || 0;
    if (!media || !mw || !mh) {
      setFrame({ left: 0, top: 0, width: rect.width, height: rect.height });
      return;
    }
    setFrame(computeContainRect(rect.width, rect.height, mw, mh));
  }, [mode]);

  async function loadLive() {
    const data = await apiFetch<LivePayload>(`/v1/cameras/${cameraId}/live`, {
      token: session.accessToken,
    });
    setLive(data);
    return data;
  }

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const data = await apiFetch<LivePayload>(`/v1/cameras/${cameraId}/live`, {
          token: session.accessToken,
        });
        if (cancelled) return;
        setLive(data);
        setError(null);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Live load failed");
      }
    };
    void tick();
    // Points are stable for ~30s server-side; poll calmly
    const id = window.setInterval(tick, 8000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [cameraId, session.accessToken]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !playUrl || mode === "mjpeg") return;
    // Don't tear down the player when only AI points refresh
    if (playUrlRef.current === playUrl) return;
    playUrlRef.current = playUrl;

    const isHls = /\.m3u8($|\?)/i.test(playUrl) || playUrl.includes("/hls/");
    let hls: Hls | null = null;

    if (isHls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(playUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        void video.play().catch(() => undefined);
        syncFrame();
      });
    } else {
      video.src = playUrl;
      void video.play().catch(() => undefined);
    }

    const onMeta = () => syncFrame();
    video.addEventListener("loadedmetadata", onMeta);
    video.addEventListener("loadeddata", onMeta);
    video.addEventListener("resize", onMeta);

    return () => {
      video.removeEventListener("loadedmetadata", onMeta);
      video.removeEventListener("loadeddata", onMeta);
      video.removeEventListener("resize", onMeta);
      if (hls) hls.destroy();
    };
  }, [playUrl, mode, syncFrame]);

  useEffect(() => {
    syncFrame();
    const onResize = () => syncFrame();
    window.addEventListener("resize", onResize);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    if (stageRef.current && ro) ro.observe(stageRef.current);
    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
  }, [syncFrame, playUrl]);

  async function runScan() {
    setScanning(true);
    setError(null);
    try {
      await apiFetch(`/v1/cameras/${cameraId}/ai-scan`, {
        method: "POST",
        token: session.accessToken,
        body: "{}",
      });
      await loadLive();
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI scan failed");
    } finally {
      setScanning(false);
    }
  }

  const kindSummary = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of points) map.set(p.kind, (map.get(p.kind) ?? 0) + 1);
    return [...map.entries()];
  }, [points]);

  const occupiedTables = points.filter((p) => p.kind === "table" && /occupied/i.test(p.label)).length;
  const people = points.filter((p) => p.kind === "person").length;

  return (
    <div className="live-panel">
      <div className="live-toolbar">
        <div>
          <h3 className="live-title">{live?.camera.name ?? "Live camera"}</h3>
          <p className="muted" style={{ margin: "0.25rem 0 0", fontSize: "0.85rem" }}>
            Dining AI points: people + table occupancy locked to the video frame (not random
            scatter).
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn" disabled={scanning} onClick={() => void runScan()}>
            {scanning ? "Scanning…" : "Refresh AI scan"}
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
        <div className="live-stage" ref={stageRef}>
          {playUrl && mode === "mjpeg" ? (
            <img
              ref={imageRef}
              className="live-media"
              src={playUrl}
              alt={live?.camera.name ?? "Camera"}
              onLoad={syncFrame}
            />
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

          <div
            className="live-overlay"
            style={{
              left: frame.left,
              top: frame.top,
              width: frame.width || "100%",
              height: frame.height || "100%",
            }}
            aria-hidden
          >
            {points.map((p) => (
              <div
                key={p.id}
                className={`ai-box ai-box-${p.kind}`}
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
            <span className="pill">{people} people</span>
            <span className="pill">{occupiedTables} tables occupied</span>
          </div>
        </div>

        <aside className="live-side card">
          <h4 style={{ margin: 0 }}>Table / person points</h4>
          <p className="muted" style={{ margin: "0.35rem 0 0.75rem", fontSize: "0.82rem" }}>
            Boxes stay on tables and seated people. Occupancy updates slowly (~30s). This is demo
            edge-AI until a real model is connected.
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
                <span className="muted"> · {Math.round(p.confidence * 100)}%</span>
              </li>
            ))}
            {points.length === 0 ? <li className="muted">No detections (camera disabled?).</li> : null}
          </ul>
        </aside>
      </div>
    </div>
  );
}
