import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchTaqreebHalls,
  fetchTaqreebKitchenTickets,
  updateTaqreebKitchenTicketApi,
  type TaqreebKitchenTicket,
  type TaqreebKitchenTicketStatus,
} from "../api/client";
import { useInvalidateTaqreeb, useTaqreebAccess } from "../hooks/useTaqreeb";
import { TaqButton, TaqNotice, TaqPageShell } from "../ui/TaqUi";

const COLUMNS: { status: TaqreebKitchenTicketStatus; label: string; hint: string }[] = [
  { status: "queued", label: "Queued", hint: "Waiting" },
  { status: "preparing", label: "Preparing", hint: "On the pass" },
  { status: "ready", label: "Ready", hint: "Hold / serve" },
  { status: "served", label: "Served", hint: "Done" },
];

const NEXT: Partial<Record<TaqreebKitchenTicketStatus, TaqreebKitchenTicketStatus>> = {
  queued: "preparing",
  preparing: "ready",
  ready: "served",
};

const NEXT_LABEL: Partial<Record<TaqreebKitchenTicketStatus, string>> = {
  queued: "Start prep",
  preparing: "Mark ready",
  ready: "Mark served",
};

function ageLabel(iso?: string | null): string {
  if (!iso) return "";
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "";
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

function printKitchenTicket(t: TaqreebKitchenTicket): void {
  const items = (t.items ?? [])
    .map((i) => `<li><strong>${i.qty}×</strong> ${i.label}</li>`)
    .join("");
  const html = `<!doctype html><html><head><title>Kitchen ${t.id.slice(0, 8)}</title>
    <style>body{font-family:Figtree,system-ui,sans-serif;padding:22px;background:#faf8f4;color:#1a2822}
    .gold{color:#c6a15b;letter-spacing:.14em;text-transform:uppercase;font-size:.68rem}
    h1{font-size:1.35rem;margin:4px 0 0;color:#0b3d2e}.muted{color:#5c6b64;font-size:0.8rem}
    ul{padding-left:1.1rem;line-height:1.65;margin-top:12px}</style></head><body>
    <p class="gold">Taqreeb kitchen</p>
    <h1>${t.title}</h1>
    <p class="muted">${t.hallName ?? "Hall"} · ${t.status} · ${t.createdAt?.slice(0, 16)?.replace("T", " ") ?? ""}</p>
    <ul>${items}</ul>
    ${t.notes ? `<p class="muted">${t.notes}</p>` : ""}
    <script>window.onload=function(){window.print()}<\/script></body></html>`;
  const w = window.open("", "_blank", "noopener,noreferrer,width=420,height=560");
  if (!w) return;
  w.document.write(html);
  w.document.close();
}

export function TaqreebKitchenPage(): JSX.Element {
  const { branchId, canManage } = useTaqreebAccess();
  const invalidate = useInvalidateTaqreeb();
  const [hallFilter, setHallFilter] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const hallsQuery = useQuery({
    queryKey: ["taqreeb", "halls", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebHalls(branchId),
  });

  const ticketsQuery = useQuery({
    queryKey: ["taqreeb", "kitchen", "tickets", branchId, hallFilter],
    enabled: Boolean(branchId),
    refetchInterval: 15000,
    queryFn: () =>
      fetchTaqreebKitchenTickets({
        branchId,
        hallId: hallFilter || undefined,
      }),
  });

  const halls = hallsQuery.data ?? [];
  const tickets = ticketsQuery.data ?? [];
  const activeCount = tickets.filter((t) => t.status !== "served").length;

  const byStatus = useMemo(() => {
    const map: Record<string, TaqreebKitchenTicket[]> = {
      queued: [],
      preparing: [],
      ready: [],
      served: [],
    };
    for (const t of tickets) {
      const key = String(t.status || "queued");
      if (!map[key]) map[key] = [];
      map[key].push(t);
    }
    return map;
  }, [tickets]);

  const advance = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaqreebKitchenTicketStatus }) =>
      updateTaqreebKitchenTicketApi(id, { status }),
    onSuccess: (t) => {
      invalidate(["kitchen"]);
      setNotice(`${t.title} → ${t.status}`);
    },
  });

  return (
    <TaqPageShell
      className="taq-kitchen-shell"
      eyebrow="Catering pass"
      title="Kitchen board"
      subtitle="Per-hall tickets from Hall POS — move each slip from queued to served."
      error={
        (ticketsQuery.error instanceof Error ? ticketsQuery.error.message : null) ??
        (advance.error instanceof Error ? advance.error.message : null)
      }
      actions={
        <Link className="taq-btn taq-btn--gold" to="/pops/taqreeb/pos">
          ← Hall POS
        </Link>
      }
    >
      {notice ? (
        <TaqNotice variant="success">
          {notice}{" "}
          <button type="button" className="taq-btn taq-btn--ghost" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </TaqNotice>
      ) : null}

      <div className="taq-kitchen-toolbar">
        <div className="taq-kitchen-stations" role="tablist" aria-label="Hall filter">
          <button
            type="button"
            role="tab"
            aria-selected={!hallFilter}
            className={`taq-kitchen-station ${!hallFilter ? "taq-kitchen-station--active" : ""}`}
            onClick={() => setHallFilter("")}
          >
            <strong>All halls</strong>
            <small>{tickets.length} tickets</small>
          </button>
          {halls.map((h) => {
            const count = tickets.filter((t) => t.hallId === h.id).length;
            return (
              <button
                key={h.id}
                type="button"
                role="tab"
                aria-selected={hallFilter === h.id}
                className={`taq-kitchen-station ${hallFilter === h.id ? "taq-kitchen-station--active" : ""}`}
                onClick={() => setHallFilter(h.id)}
              >
                <strong>{h.name}</strong>
                <small>
                  {count} open on filter
                </small>
              </button>
            );
          })}
        </div>
        <div className="taq-kitchen-pulse">
          <span className="taq-kitchen-pulse__dot" aria-hidden />
          <strong>{activeCount}</strong>
          <span>active on pass</span>
        </div>
      </div>

      <div className="taq-kitchen-board">
        {COLUMNS.map((col) => {
          const list = byStatus[col.status] ?? [];
          return (
            <section key={col.status} className={`taq-kitchen-lane taq-kitchen-lane--${col.status}`}>
              <header className="taq-kitchen-lane__head">
                <div>
                  <p className="taq-kitchen-lane__label">{col.label}</p>
                  <span>{col.hint}</span>
                </div>
                <strong className="taq-kitchen-lane__count">{list.length}</strong>
              </header>
              <div className="taq-kitchen-col">
                {list.length === 0 ? (
                  <div className="taq-kitchen-empty">Clear</div>
                ) : (
                  list.map((t) => {
                    const next = NEXT[t.status as TaqreebKitchenTicketStatus];
                    return (
                      <article key={t.id} className={`taq-kitchen-card taq-kitchen-card--${t.status}`}>
                        <header>
                          <div>
                            <p className="taq-kitchen-card__hall">{t.hallName ?? "Hall"}</p>
                            <strong>{t.title}</strong>
                          </div>
                          <time className="taq-kitchen-card__age">{ageLabel(t.createdAt)}</time>
                        </header>
                        <ul>
                          {(t.items ?? []).map((i, idx) => (
                            <li key={`${t.id}-${idx}`}>
                              <span className="taq-kitchen-card__qty">{i.qty}×</span>
                              {i.label}
                            </li>
                          ))}
                        </ul>
                        {t.notes ? <p className="taq-kitchen-card__note">{t.notes}</p> : null}
                        <div className="taq-kitchen-card-actions">
                          <TaqButton variant="ghost" className="text-xs" onClick={() => printKitchenTicket(t)}>
                            Print
                          </TaqButton>
                          {next && canManage ? (
                            <TaqButton
                              variant="gold"
                              className="text-xs"
                              disabled={advance.isPending}
                              onClick={() => advance.mutate({ id: t.id, status: next })}
                            >
                              {NEXT_LABEL[t.status as TaqreebKitchenTicketStatus] ?? `→ ${next}`}
                            </TaqButton>
                          ) : null}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>
    </TaqPageShell>
  );
}
