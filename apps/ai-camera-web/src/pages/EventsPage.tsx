import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import type { Session } from "../lib/session";

type EventRow = {
  id: string;
  type: string;
  tableRef: string | null;
  branchCode: string | null;
  createdAt: string;
  payload: Record<string, unknown>;
};

export function EventsPage({ session }: { session: Session }): JSX.Element {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ events: EventRow[] }>("/v1/events", { token: session.accessToken })
      .then((d) => setEvents(d.events))
      .catch((err) => setError(err instanceof Error ? err.message : "Load failed"));
  }, [session.accessToken]);

  return (
    <div>
      <h2 className="page-title">Events</h2>
      <p className="page-sub">Inbound occupancy / activity events from edge agents and ERP connectors.</p>
      {error ? <p className="error">{error}</p> : null}
      <div className="card" style={{ marginTop: "1.25rem" }}>
        <table className="table">
          <thead>
            <tr>
              <th>Type</th>
              <th>Table</th>
              <th>Branch</th>
              <th>When</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id}>
                <td className="mono">{e.type}</td>
                <td>{e.tableRef ?? "—"}</td>
                <td>{e.branchCode ?? "—"}</td>
                <td>{new Date(e.createdAt).toLocaleString()}</td>
              </tr>
            ))}
            {events.length === 0 ? (
              <tr>
                <td colSpan={4} className="muted">
                  No events recorded.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
