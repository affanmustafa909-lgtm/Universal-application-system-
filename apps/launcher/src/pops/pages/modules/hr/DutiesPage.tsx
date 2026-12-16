import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { DutyAssignment, DutyStation } from "@platform/contracts";
import {
  applyDutyTemplates,
  createDutyStation,
  deleteDutyAssignment,
  deleteDutyTemplate,
  fetchDutyBoard,
  saveDutiesAsTemplates,
  upsertDutyAssignment,
} from "../../../api/hr";
import { useHrAccess, useInvalidateHr, hrInputClass } from "../../../hooks/useHr";
import { fieldSelectClass, mutedClass, panelClass, panelTitleClass } from "../../../lib/themeClasses";
import { PageHeader } from "../../../ui/PageHeader";
import { Badge } from "../../../ui/Badge";
import { HrError, HrLoading } from "./HrUi";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function kindTone(kind: DutyStation["kind"]): "info" | "success" | "warning" | "neutral" {
  if (kind === "counter") return "info";
  if (kind === "kitchen") return "warning";
  if (kind === "floor") return "success";
  return "neutral";
}

export function DutiesPage(): JSX.Element {
  const { branch, canManage } = useHrAccess();
  const invalidate = useInvalidateHr();
  const [date, setDate] = useState(todayIso);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newStationName, setNewStationName] = useState("");
  const [newStationCode, setNewStationCode] = useState("");
  const [newStationKind, setNewStationKind] = useState<DutyStation["kind"]>("counter");
  const [pickByStation, setPickByStation] = useState<Record<string, string>>({});

  const boardQuery = useQuery({
    queryKey: ["hr", "duties", branch?.code, date],
    enabled: Boolean(branch?.code),
    queryFn: () => fetchDutyBoard(branch!.code, date),
  });

  const assignMutation = useMutation({
    mutationFn: upsertDutyAssignment,
    onSuccess: () => {
      setNotice("Assignment saved.");
      setError(null);
      invalidate();
      void boardQuery.refetch();
    },
    onError: (e: Error) => setError(e.message),
  });

  const removeMutation = useMutation({
    mutationFn: deleteDutyAssignment,
    onSuccess: () => {
      setNotice("Staff unassigned.");
      invalidate();
      void boardQuery.refetch();
    },
    onError: (e: Error) => setError(e.message),
  });

  const applyMutation = useMutation({
    mutationFn: applyDutyTemplates,
    onSuccess: () => {
      setNotice("Saved daily duties applied to this date.");
      invalidate();
      void boardQuery.refetch();
    },
    onError: (e: Error) => setError(e.message),
  });

  const saveTemplateMutation = useMutation({
    mutationFn: saveDutiesAsTemplates,
    onSuccess: () => {
      setNotice("Today’s counter duties saved for every day.");
      invalidate();
      void boardQuery.refetch();
    },
    onError: (e: Error) => setError(e.message),
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: deleteDutyTemplate,
    onSuccess: () => {
      setNotice("Saved duty removed.");
      invalidate();
      void boardQuery.refetch();
    },
    onError: (e: Error) => setError(e.message),
  });

  const createStationMutation = useMutation({
    mutationFn: createDutyStation,
    onSuccess: () => {
      setNewStationName("");
      setNewStationCode("");
      setNotice("Counter / station added.");
      invalidate();
      void boardQuery.refetch();
    },
    onError: (e: Error) => setError(e.message),
  });

  const board = boardQuery.data;
  const assignmentsByStation = useMemo(() => {
    const map = new Map<string, DutyAssignment[]>();
    for (const a of board?.assignments ?? []) {
      const list = map.get(a.stationId) ?? [];
      list.push(a);
      map.set(a.stationId, list);
    }
    return map;
  }, [board?.assignments]);

  if (boardQuery.isLoading) return <HrLoading label="Loading counter duty board…" />;
  if (boardQuery.isError) return <HrError message={(boardQuery.error as Error).message} />;
  if (!branch?.code || !board) return <HrError message="Branch not selected." />;

  function assignToStation(stationId: string): void {
    const employeeId = pickByStation[stationId];
    if (!employeeId) {
      setError("Pick a staff member first.");
      return;
    }
    const emp = board!.unassignedEmployees.find((e) => e.id === employeeId);
    assignMutation.mutate({
      branchCode: branch!.code,
      dutyDate: date,
      employeeId,
      stationId,
      shiftLabel: emp?.shiftLabel ?? undefined,
    });
    setPickByStation((prev) => ({ ...prev, [stationId]: "" }));
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Counter & duty assignment"
        subtitle="Assign staff to cash counters, kitchen, floor, and delivery — save as everyday duties."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/pops/hr"
              className="inline-flex items-center rounded-md border border-[color:var(--line)] bg-white px-3 py-2 text-xs font-medium text-[color:var(--ink)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              HR dashboard
            </Link>
            <Link
              to="/pops/hr/attendance"
              className="inline-flex items-center rounded-md border border-[color:var(--line)] bg-white px-3 py-2 text-xs font-medium text-[color:var(--ink)] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Attendance
            </Link>
            {canManage ? (
              <>
                <button
                  type="button"
                  disabled={applyMutation.isPending}
                  onClick={() =>
                    applyMutation.mutate({
                      branchCode: branch.code,
                      dutyDate: date,
                      replace: true,
                    })
                  }
                  className="inline-flex items-center rounded-md border border-[color:var(--line)] px-3 py-2 text-xs font-semibold text-[color:var(--ink)] dark:border-slate-700 dark:text-slate-200"
                >
                  Apply saved duties
                </button>
                <button
                  type="button"
                  disabled={saveTemplateMutation.isPending || board.assignments.length === 0}
                  onClick={() =>
                    saveTemplateMutation.mutate({
                      branchCode: branch.code,
                      dutyDate: date,
                      daysOfWeek: "daily",
                    })
                  }
                  className="inline-flex items-center rounded-md bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-[color:var(--brand-fg,var(--ink))] dark:bg-indigo-600 dark:text-white"
                >
                  Save as everyday duties
                </button>
              </>
            ) : null}
          </div>
        }
      />

      <div className={`${panelClass} flex flex-wrap items-end gap-3 p-4`}>
        <label className={`block text-xs ${mutedClass}`}>
          Duty date
          <input
            type="date"
            className={`mt-1 block ${hrInputClass}`}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <div className={`text-sm ${mutedClass}`}>
          Assigned <span className="font-semibold text-[color:var(--ink)] dark:text-white">{board.assignments.length}</span>
          {" · "}
          Unassigned{" "}
          <span className="font-semibold text-[color:var(--ink)] dark:text-white">
            {board.unassignedEmployees.length}
          </span>
        </div>
        {notice ? <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">{notice}</p> : null}
        {error ? <p className="text-xs font-medium text-red-600 dark:text-red-300">{error}</p> : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <section className={`${panelClass} overflow-hidden`}>
          <div className="border-b border-[color:var(--line)] px-4 py-3 dark:border-slate-800">
            <h2 className={panelTitleClass}>Live counter board</h2>
            <p className={`mt-0.5 text-xs ${mutedClass}`}>
              Pick staff for each counter — like a real floor roster.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[var(--brand-cream)] text-[11px] uppercase tracking-wide text-[color:var(--muted)] dark:bg-slate-950/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Counter / station</th>
                  <th className="px-4 py-2.5 font-semibold">Assigned staff</th>
                  <th className="px-4 py-2.5 font-semibold">Assign</th>
                </tr>
              </thead>
              <tbody>
                {board.stations.map((station) => {
                  const assigned = assignmentsByStation.get(station.id) ?? [];
                  return (
                    <tr
                      key={station.id}
                      className="border-t border-[color:var(--line)] align-top dark:border-slate-800"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[color:var(--ink)] dark:text-white">
                          {station.name}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge tone={kindTone(station.kind)}>{station.kind}</Badge>
                          <span className={`font-mono text-[11px] ${mutedClass}`}>{station.code}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {assigned.length === 0 ? (
                          <span className={`text-xs ${mutedClass}`}>No one assigned</span>
                        ) : (
                          <ul className="space-y-2">
                            {assigned.map((a) => (
                              <li
                                key={a.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[color:var(--line)] bg-[var(--brand-cream)] px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950/40"
                              >
                                <div>
                                  <div className="font-medium text-[color:var(--ink)] dark:text-slate-100">
                                    {a.employeeName}
                                  </div>
                                  <div className={`text-[11px] ${mutedClass}`}>
                                    {a.employeeCode} · {a.jobTitle}
                                    {a.shiftLabel ? ` · ${a.shiftLabel}` : ""}
                                  </div>
                                </div>
                                {canManage ? (
                                  <button
                                    type="button"
                                    className="text-[11px] font-semibold text-red-600 hover:underline dark:text-red-300"
                                    onClick={() => removeMutation.mutate(a.id)}
                                  >
                                    Remove
                                  </button>
                                ) : null}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {canManage ? (
                          <div className="flex min-w-[200px] flex-col gap-2">
                            <select
                              className={fieldSelectClass}
                              value={pickByStation[station.id] ?? ""}
                              onChange={(e) =>
                                setPickByStation((prev) => ({
                                  ...prev,
                                  [station.id]: e.target.value,
                                }))
                              }
                            >
                              <option value="">Select staff…</option>
                              {board.unassignedEmployees.map((e) => (
                                <option key={e.id} value={e.id}>
                                  {e.displayName} ({e.employeeCode})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={assignMutation.isPending}
                              onClick={() => assignToStation(station.id)}
                              className="rounded-md bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[color:var(--brand-fg,var(--ink))] dark:bg-indigo-600 dark:text-white"
                            >
                              Assign here
                            </button>
                          </div>
                        ) : (
                          <span className={`text-xs ${mutedClass}`}>View only</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="space-y-4">
          <div className={`${panelClass} p-4`}>
            <h2 className={panelTitleClass}>Unassigned pool</h2>
            <p className={`mt-1 text-xs ${mutedClass}`}>Staff still free for this date.</p>
            {board.unassignedEmployees.length === 0 ? (
              <p className={`mt-3 text-sm ${mutedClass}`}>Everyone is on a counter.</p>
            ) : (
              <ul className="mt-3 max-h-64 space-y-1.5 overflow-y-auto">
                {board.unassignedEmployees.map((e) => (
                  <li
                    key={e.id}
                    className="rounded-lg border border-[color:var(--line)] px-2.5 py-1.5 text-sm dark:border-slate-700"
                  >
                    <div className="font-medium text-[color:var(--ink)] dark:text-slate-100">
                      {e.displayName}
                    </div>
                    <div className={`text-[11px] ${mutedClass}`}>
                      {e.employeeCode} · {e.jobTitle}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className={`${panelClass} p-4`}>
            <h2 className={panelTitleClass}>Saved everyday duties</h2>
            <p className={`mt-1 text-xs ${mutedClass}`}>
              Re-apply these each morning with “Apply saved duties”.
            </p>
            {board.templates.length === 0 ? (
              <p className={`mt-3 text-sm ${mutedClass}`}>
                Assign staff, then click “Save as everyday duties”.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {board.templates.map((t) => (
                  <li
                    key={t.id}
                    className="rounded-lg border border-[color:var(--line)] px-2.5 py-2 text-sm dark:border-slate-700"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-medium text-[color:var(--ink)] dark:text-slate-100">
                          {t.employeeName}
                        </div>
                        <div className={`text-[11px] ${mutedClass}`}>
                          → {t.stationName} · {t.daysOfWeek}
                        </div>
                      </div>
                      {canManage ? (
                        <button
                          type="button"
                          className="text-[11px] font-semibold text-red-600 hover:underline dark:text-red-300"
                          onClick={() => deleteTemplateMutation.mutate(t.id)}
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {canManage ? (
            <div className={`${panelClass} p-4`}>
              <h2 className={panelTitleClass}>Add counter</h2>
              <div className="mt-3 space-y-2">
                <input
                  className={hrInputClass}
                  placeholder="Name (e.g. Cash Counter 3)"
                  value={newStationName}
                  onChange={(e) => setNewStationName(e.target.value)}
                />
                <input
                  className={hrInputClass}
                  placeholder="Code (e.g. CASH-3)"
                  value={newStationCode}
                  onChange={(e) => setNewStationCode(e.target.value.toUpperCase())}
                />
                <select
                  className={fieldSelectClass}
                  value={newStationKind}
                  onChange={(e) => setNewStationKind(e.target.value as DutyStation["kind"])}
                >
                  <option value="counter">Counter</option>
                  <option value="kitchen">Kitchen</option>
                  <option value="floor">Floor</option>
                  <option value="delivery">Delivery</option>
                  <option value="other">Other</option>
                </select>
                <button
                  type="button"
                  disabled={
                    createStationMutation.isPending || !newStationName.trim() || !newStationCode.trim()
                  }
                  onClick={() =>
                    createStationMutation.mutate({
                      branchCode: branch.code,
                      name: newStationName.trim(),
                      code: newStationCode.trim(),
                      kind: newStationKind,
                    })
                  }
                  className="w-full rounded-md bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-[color:var(--brand-fg,var(--ink))] dark:bg-indigo-600 dark:text-white"
                >
                  Add station
                </button>
              </div>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
