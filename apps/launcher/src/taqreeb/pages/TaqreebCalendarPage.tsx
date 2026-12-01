import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { fetchTaqreebHalls, fetchTaqreebSchedule } from "../api/client";
import { useTaqreebAccess } from "../hooks/useTaqreeb";
import { EmbField, EmbInput, EmbPageShell, EmbPanel, EmbSelect, EmbStatusBadge } from "../../embroidery/ui/EmbUi";

function weekRange(anchor: string): { from: string; to: string } {
  const d = anchor ? new Date(anchor) : new Date();
  const day = d.getDay();
  const start = new Date(d);
  start.setDate(d.getDate() - day);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function TaqreebCalendarPage(): JSX.Element {
  const { branchId } = useTaqreebAccess();
  const [weekStart, setWeekStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [hallFilter, setHallFilter] = useState("");

  const range = useMemo(() => weekRange(weekStart), [weekStart]);

  const hallsQuery = useQuery({
    queryKey: ["taqreeb", "halls", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebHalls(branchId),
  });

  const scheduleQuery = useQuery({
    queryKey: ["taqreeb", "schedule", range.from, range.to, hallFilter],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebSchedule(range.from, range.to, hallFilter || undefined),
  });

  const slots = scheduleQuery.data ?? [];

  return (
    <EmbPageShell
      title="Calendar"
      subtitle="Hall schedule for the selected week."
      error={scheduleQuery.error instanceof Error ? scheduleQuery.error.message : null}
    >
      <div className="flex flex-wrap gap-3">
        <EmbField label="Week starting">
          <EmbInput type="date" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} />
        </EmbField>
        <EmbField label="Hall filter">
          <EmbSelect value={hallFilter} onChange={(e) => setHallFilter(e.target.value)} className="min-w-[12rem]">
            <option value="">All halls</option>
            {(hallsQuery.data ?? []).map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </EmbSelect>
        </EmbField>
      </div>

      {scheduleQuery.isLoading ? (
        <p className="text-sm text-slate-500">Loading schedule…</p>
      ) : slots.length === 0 ? (
        <p className="text-sm text-slate-500">No events in this range.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {slots.map((slot) => (
            <EmbPanel key={slot.hallId} title={slot.hallName ?? slot.hallId}>
              <ul className="space-y-2 text-sm">
                {(slot.bookings ?? []).length === 0 ? (
                  <li className="text-slate-500">Free</li>
                ) : (
                  slot.bookings.map((b) => (
                    <li
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 px-2 py-1.5 dark:border-slate-800"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-100">{b.title}</span>
                      <span className="text-xs text-slate-500">
                        {b.startsAt?.slice(0, 16).replace("T", " ")} → {b.endsAt?.slice(11, 16)}
                      </span>
                      <EmbStatusBadge status={b.status} />
                    </li>
                  ))
                )}
              </ul>
            </EmbPanel>
          ))}
        </div>
      )}
    </EmbPageShell>
  );
}