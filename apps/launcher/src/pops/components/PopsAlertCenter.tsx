import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { usePopsAlerts, type PopsToast } from "../hooks/usePopsAlerts";
import type { PopsAlert, PopsAlertTone } from "../lib/popsAlerts";
import { Badge } from "../ui/Badge";

function toneBorder(tone: PopsAlertTone): string {
  if (tone === "danger") {
    return "border-red-300 bg-red-50 dark:border-red-500/40 dark:bg-red-500/10";
  }
  if (tone === "warning") {
    return "border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10";
  }
  return "border-sky-300 bg-sky-50 dark:border-sky-500/40 dark:bg-sky-500/10";
}

function toneText(tone: PopsAlertTone): string {
  if (tone === "danger") return "text-red-700 dark:text-red-200";
  if (tone === "warning") return "text-amber-800 dark:text-amber-200";
  return "text-sky-800 dark:text-sky-200";
}

function kindLabel(kind: PopsAlert["kind"]): string {
  if (kind === "new_order") return "Order";
  if (kind === "order_ready") return "Ready";
  if (kind === "order_paid") return "Paid";
  if (kind === "kitchen_slow") return "Kitchen";
  if (kind === "guest_call") return "Guest";
  if (kind.startsWith("print_")) return "Print";
  return "Stock";
}

function BellIcon(): JSX.Element {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 01-3.46 0" />
    </svg>
  );
}

function AlertRow({ alert, onNavigate }: { alert: PopsAlert; onNavigate?: () => void }): JSX.Element {
  const content = (
    <div className={`rounded-lg border px-3 py-2 ${toneBorder(alert.tone)}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className={`text-xs font-semibold ${toneText(alert.tone)}`}>{alert.title}</div>
          <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">{alert.message}</p>
        </div>
        <Badge tone={alert.tone === "danger" ? "danger" : alert.tone === "warning" ? "warning" : "info"}>
          {kindLabel(alert.kind)}
        </Badge>
      </div>
    </div>
  );

  if (alert.href) {
    return (
      <Link to={alert.href} onClick={onNavigate} className="block transition hover:opacity-90">
        {content}
      </Link>
    );
  }

  return content;
}

function ToastCard({ toast, onDismiss }: { toast: PopsToast; onDismiss: () => void }): JSX.Element {
  const navigate = useNavigate();

  return (
    <div
      role="alert"
      className={`pointer-events-auto w-[min(22rem,calc(100vw-1.5rem))] animate-[pops-toast-in_0.35s_ease-out] rounded-xl border px-3.5 py-3 shadow-lg shadow-slate-900/15 ${toneBorder(toast.tone)}`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          className="min-w-0 flex-1 text-left"
          onClick={() => {
            if (toast.href) navigate(toast.href);
            onDismiss();
          }}
        >
          <div className={`text-xs font-semibold ${toneText(toast.tone)}`}>{toast.title}</div>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">{toast.message}</p>
        </button>
        <button
          type="button"
          className="shrink-0 rounded-md px-1 text-base leading-none text-slate-400 hover:bg-black/5 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white"
          aria-label="Dismiss"
          onClick={onDismiss}
        >
          ×
        </button>
      </div>
    </div>
  );
}

export function PopsAlertCenter(): JSX.Element {
  const { alerts, toasts, dismissToast, unreadCount, isLoading, guestCallsError } = usePopsAlerts();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelPos, setPanelPos] = useState<{ top: number; right: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) {
      setPanelPos(null);
      return;
    }
    const rect = buttonRef.current.getBoundingClientRect();
    setPanelPos({
      top: rect.bottom + 8,
      right: Math.max(8, window.innerWidth - rect.right),
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function onDocPointer(event: MouseEvent | TouchEvent): void {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    }

    function onKey(event: KeyboardEvent): void {
      if (event.key === "Escape") setOpen(false);
    }

    function onReposition(): void {
      if (!buttonRef.current) return;
      const rect = buttonRef.current.getBoundingClientRect();
      setPanelPos({
        top: rect.bottom + 8,
        right: Math.max(8, window.innerWidth - rect.right),
      });
    }

    // Defer so the opening click does not immediately close the panel.
    const timer = window.setTimeout(() => {
      document.addEventListener("mousedown", onDocPointer);
      document.addEventListener("touchstart", onDocPointer);
    }, 0);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mousedown", onDocPointer);
      document.removeEventListener("touchstart", onDocPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open]);

  const dropdown =
    open && panelPos && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Live alerts"
            className="fixed z-[220] w-[min(22rem,calc(100vw-1rem))] animate-[pops-toast-in_0.2s_ease-out] rounded-xl border border-[color:var(--line)] bg-[var(--card,#fff)] shadow-2xl dark:border-slate-800 dark:bg-slate-950"
            style={{ top: panelPos.top, right: panelPos.right }}
          >
            <div className="flex items-center justify-between border-b border-[color:var(--line)] px-3 py-2 dark:border-slate-800">
              <span className="text-xs font-semibold text-[color:var(--ink)] dark:text-white">Live alerts</span>
              <span className="text-[10px] text-[color:var(--muted)]">
                {isLoading ? "Updating…" : `${alerts.length} active`}
              </span>
            </div>
            <div className="max-h-80 space-y-2 overflow-y-auto p-2">
              {guestCallsError ? (
                <p className="rounded-lg border border-amber-300 bg-amber-50 px-2 py-2 text-[11px] text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
                  Guest call feed error: {guestCallsError}
                </p>
              ) : null}
              {alerts.length === 0 ? (
                <p className="px-2 py-6 text-center text-xs text-[color:var(--muted)]">
                  No alerts — kitchen, stock, guest calls, and prints look good.
                </p>
              ) : (
                alerts.map((alert) => (
                  <AlertRow key={alert.id} alert={alert} onNavigate={() => setOpen(false)} />
                ))
              )}
            </div>
            <div className="border-t border-[color:var(--line)] px-3 py-2 text-[10px] text-[color:var(--muted)] dark:border-slate-800">
              Guest calls · kitchen · prints · stock ·{" "}
              <Link
                to="/pops/notifications"
                onClick={() => setOpen(false)}
                className="text-[color:var(--brand)] hover:underline"
              >
                Message log
              </Link>
            </div>
          </div>,
          document.body,
        )
      : null;

  const toastHost =
    typeof document !== "undefined"
      ? createPortal(
          <div
            className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top,0px)+3.25rem)] z-[200] flex flex-col items-center gap-2 px-3 sm:items-end sm:px-4"
            aria-live="polite"
          >
            {toasts.map((toast) => (
              <ToastCard key={toast.toastId} toast={toast} onDismiss={() => dismissToast(toast.toastId)} />
            ))}
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="relative inline-flex h-8 items-center gap-1.5 rounded-md border border-[color:var(--line)] bg-[var(--card,#fff)] px-2.5 text-xs text-[color:var(--muted)] transition hover:border-[color:var(--brand)] hover:text-[color:var(--ink)] dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white"
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} active` : ""}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
      >
        <BellIcon />
        <span className="hidden sm:inline">Alerts</span>
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      {dropdown}
      {toastHost}
    </>
  );
}
