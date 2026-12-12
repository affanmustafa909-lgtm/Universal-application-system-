import {
  loadUiZoomIndex,
  setUiZoomIndex,
  UI_ZOOM_CHANGED_EVENT,
  UI_ZOOM_LEVELS,
  uiZoomScale,
  type UiZoomChangedDetail,
} from "../lib/uiZoom";
import { useEffect, useState } from "react";

type Props = {
  /** Compact styling for tight header rows. */
  compact?: boolean;
};

export function UiZoomControls({ compact = false }: Props): JSX.Element {
  const [zoomIndex, setZoomIndex] = useState(loadUiZoomIndex);

  useEffect(() => {
    function onChanged(event: Event): void {
      const detail = (event as CustomEvent<UiZoomChangedDetail>).detail;
      if (typeof detail?.index === "number") setZoomIndex(detail.index);
      else setZoomIndex(loadUiZoomIndex());
    }
    window.addEventListener(UI_ZOOM_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(UI_ZOOM_CHANGED_EVENT, onChanged);
  }, []);

  const scale = uiZoomScale(zoomIndex);
  const pct = Math.round(scale * 100);
  const btn = compact
    ? "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[color:var(--line)] bg-[var(--card)] text-[color:var(--ink)] transition hover:bg-[var(--brand-cream)] disabled:cursor-not-allowed disabled:opacity-40"
    : "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[color:var(--line)] bg-[var(--card)] text-[color:var(--ink)] transition hover:bg-[var(--brand-cream)] disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div
      className={`flex flex-nowrap items-center gap-0.5 ${compact ? "h-8" : "rounded-md border border-[color:var(--line)] bg-[var(--brand-cream)] p-0.5"}`}
      title={`Zoom ${pct}% (all screens)`}
    >
      <button
        type="button"
        className={btn}
        aria-label="Zoom out"
        title="Zoom out"
        disabled={zoomIndex === 0}
        onClick={() => setZoomIndex(setUiZoomIndex(zoomIndex - 1))}
      >
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-3.5-3.5M8 11h6" strokeLinecap="round" />
        </svg>
      </button>
      <span className="min-w-[2.25rem] text-center text-[10px] font-semibold tabular-nums text-[color:var(--muted)]">
        {pct}%
      </span>
      <button
        type="button"
        className={btn}
        aria-label="Zoom in"
        title="Zoom in"
        disabled={zoomIndex === UI_ZOOM_LEVELS.length - 1}
        onClick={() => setZoomIndex(setUiZoomIndex(zoomIndex + 1))}
      >
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-3.5-3.5M8 11h6M11 8v6" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
