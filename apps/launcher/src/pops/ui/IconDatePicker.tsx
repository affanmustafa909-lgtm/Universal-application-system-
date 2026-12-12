import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";

type Props = {
  value: string;
  onChange: (isoDate: string) => void;
  title?: string;
  className?: string;
};

function IconCalendar(): JSX.Element {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" strokeLinecap="round" />
    </svg>
  );
}

/** Compact calendar icon that opens a branded custom date picker (no native browser calendar). */
export function IconDatePicker({
  value,
  onChange,
  title = "Filter by date",
  className = "",
}: Props): JSX.Element {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(() => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d);
  }, [value]);

  const [view, setView] = useState(() => {
    const base = selected ?? new Date();
    return { y: base.getFullYear(), m: base.getMonth() };
  });

  useEffect(() => {
    if (selected) setView({ y: selected.getFullYear(), m: selected.getMonth() });
  }, [selected]);

  useEffect(() => {
    if (!open) return;
    function place(): void {
      const btn = rootRef.current?.querySelector("button");
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      const width = 280;
      const left = Math.min(Math.max(8, r.right - width), window.innerWidth - width - 8);
      const below = r.bottom + 6;
      const panelH = 320;
      const top = below + panelH > window.innerHeight - 8 ? Math.max(8, r.top - panelH - 6) : below;
      setPos({ top, left });
    }
    place();
    function onDoc(ev: MouseEvent): void {
      const t = ev.target as Node;
      if (rootRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    }
    function onKey(ev: KeyboardEvent): void {
      if (ev.key === "Escape") setOpen(false);
    }
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  const monthLabel = new Date(view.y, view.m, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  const firstDow = new Date(view.y, view.m, 1).getDay();
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  function pickDay(day: number): void {
    const iso = `${view.y}-${String(view.m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    onChange(iso);
    setOpen(false);
  }

  function shiftMonth(delta: number): void {
    setView((v) => {
      const d = new Date(v.y, v.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  }

  const active = Boolean(value);

  return (
    <div ref={rootRef} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        title={active && selected ? selected.toLocaleDateString() : title}
        aria-label={title}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition ${
          active || open
            ? "border-[color:var(--brand)] bg-[color:var(--brand)]/12 text-[color:var(--brand-dark)]"
            : "border-[color:var(--line)] bg-white text-[color:var(--muted)] hover:bg-[var(--brand-cream)] hover:text-[color:var(--ink)] dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
        }`}
      >
        <IconCalendar />
      </button>

      {open && pos
        ? createPortal(
            <div
              ref={panelRef}
              role="dialog"
              aria-label="Choose date"
              style={{ top: pos.top, left: pos.left }}
              className="fixed z-[200] w-[17.5rem] rounded-xl border border-[color:var(--line)] bg-[var(--card,#fff)] p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  className="rounded-md px-2 py-1 text-sm text-[color:var(--ink)] hover:bg-[var(--brand-cream)]"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                >
                  ‹
                </button>
                <div className="text-sm font-semibold text-[color:var(--ink)]">{monthLabel}</div>
                <button
                  type="button"
                  className="rounded-md px-2 py-1 text-sm text-[color:var(--ink)] hover:bg-[var(--brand-cream)]"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                >
                  ›
                </button>
              </div>

              <div className="mb-1 grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold uppercase tracking-wide text-[color:var(--muted)]">
                {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-0.5">
                {cells.map((day, i) => {
                  if (day == null) return <div key={`e-${i}`} className="h-8" />;
                  const iso = `${view.y}-${String(view.m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                  const isSelected = value === iso;
                  const isToday = todayIso === iso;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => pickDay(day)}
                      className={[
                        "h-8 rounded-lg text-xs font-medium transition",
                        isSelected
                          ? "bg-[var(--brand)] text-[color:var(--brand-fg,#fff)] shadow-sm"
                          : isToday
                            ? "text-[color:var(--brand-dark,var(--brand))] ring-1 ring-[color:var(--brand)] hover:bg-[var(--brand-cream)]"
                            : "text-[color:var(--ink)] hover:bg-[var(--brand-cream)]",
                      ].join(" ")}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 flex items-center justify-between border-t border-[color:var(--line)] pt-2 dark:border-slate-700">
                <button
                  type="button"
                  className="text-xs font-semibold text-[color:var(--muted)] hover:text-[color:var(--ink)]"
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                >
                  Clear
                </button>
                <button
                  type="button"
                  className="text-xs font-semibold text-[color:var(--brand)] hover:opacity-80"
                  onClick={() => {
                    onChange(todayIso);
                    setView({ y: today.getFullYear(), m: today.getMonth() });
                    setOpen(false);
                  }}
                >
                  Today
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
