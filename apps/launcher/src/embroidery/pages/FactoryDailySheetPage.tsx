import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { createFactoryDailySheet, fetchFactoryDailySheets, fetchFactoryOperators } from "../api/factory";
import { fetchEmbroideryJobs, fetchEmbroideryMachines } from "../api/embroidery";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import { EmbButton, EmbDataTable, EmbField, EmbInput, EmbPageShell, EmbPanel, EmbSelect } from "../ui/EmbUi";
import { EmbListFilters, filterByDateRange, filterBySearch } from "../ui/EmbListFilters";
import { EmbFormSections } from "../ui/EmbFormSections";

export function FactoryDailySheetPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const today = new Date().toISOString().slice(0, 10);
  const [sheetDate, setSheetDate] = useState(today);
  const [shift, setShift] = useState<"day" | "night">("day");
  const [machineId, setMachineId] = useState("");
  const [operatorId, setOperatorId] = useState("");
  const [jobId, setJobId] = useState("");
  const [stitches, setStitches] = useState("0");
  const [frames, setFrames] = useState("0");
  const [pieces, setPieces] = useState("0");
  const [bonusPkr, setBonusPkr] = useState("0");
  const [threadBreaks, setThreadBreaks] = useState("0");
  const [runMinutes, setRunMinutes] = useState("0");
  const [stopReason, setStopReason] = useState("");
  const [downtime, setDowntime] = useState("0");
  const [listSearch, setListSearch] = useState("");
  const [listDateFrom, setListDateFrom] = useState("");
  const [listDateTo, setListDateTo] = useState("");

  const machinesQuery = useQuery({
    queryKey: ["embroidery", "machines", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryMachines(branchId),
  });
  const operatorsQuery = useQuery({
    queryKey: ["embroidery", "factory", "operators", branchId],
    queryFn: () => fetchFactoryOperators(branchId),
  });
  const jobsQuery = useQuery({
    queryKey: ["embroidery", "jobs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryJobs(branchId),
  });
  const listQuery = useQuery({
    queryKey: ["embroidery", "factory", "daily", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchFactoryDailySheets(branchId),
  });

  const machines = (machinesQuery.data ?? []) as Array<{ id: string; code: string; name: string }>;
  const operators = (operatorsQuery.data ?? []) as Array<{ id: string; code: string; name: string }>;
  const jobs = (jobsQuery.data ?? []) as Array<{ id: string; jobNumber: string }>;

  const createMutation = useMutation({
    mutationFn: () =>
      createFactoryDailySheet({
        branchId: branchId!,
        sheetDate,
        shift,
        lines: [
          {
            machineId: machineId || null,
            operatorId: operatorId || null,
            jobId: jobId || null,
            stitches: Math.max(0, Number(stitches) || 0),
            frames: Math.max(0, Number(frames) || 0),
            pieces: Math.max(0, Number(pieces) || 0),
            downtimeMinutes: Math.max(0, Number(downtime) || 0),
            bonusPkr: Math.max(0, Number(bonusPkr) || 0),
            threadBreaks: Math.max(0, Number(threadBreaks) || 0),
            runMinutes: Math.max(0, Number(runMinutes) || 0),
            stopReason: stopReason.trim() || null,
          },
        ],
      }),
    onSuccess: () => {
      setStitches("0");
      setFrames("0");
      setPieces("0");
      setBonusPkr("0");
      setThreadBreaks("0");
      setRunMinutes("0");
      setStopReason("");
      setDowntime("0");
      invalidate(["factory"]);
      void listQuery.refetch();
    },
  });

  const rows = (listQuery.data ?? []) as Array<{
    id: string;
    sheetDate: string;
    shift: string;
    status: string;
    totalStitches?: number;
    totalWagePkr?: number;
    lines?: Array<{ stitches: number; frames: number; pieces: number; wagePkr: number; threadBreaks?: number }>;
  }>;

  const filteredRows = filterByDateRange(
    filterBySearch(rows as Array<Record<string, unknown>>, listSearch, ["shift", "status"]),
    "sheetDate",
    listDateFrom || undefined,
    listDateTo || undefined,
  ) as typeof rows;

  return (
    <EmbPageShell
      title="Daily production sheet"
      subtitle="Shift-wise stitches, frames, pieces, bonus, thread breaks, and run time."
      error={
        (listQuery.error instanceof Error ? listQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
    >
      <EmbPanel title="Add production line">
        <EmbFormSections
          defaultOpenId="line"
          sections={[
            {
              id: "line",
              title: "Shift line",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <EmbField label="Date">
                    <EmbInput type="date" value={sheetDate} onChange={(e) => setSheetDate(e.target.value)} />
                  </EmbField>
                  <EmbField label="Shift">
                    <EmbSelect value={shift} onChange={(e) => setShift(e.target.value as "day" | "night")}>
                      <option value="day">Day</option>
                      <option value="night">Night</option>
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Machine">
                    <EmbSelect value={machineId} onChange={(e) => setMachineId(e.target.value)}>
                      <option value="">—</option>
                      {machines.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.code} · {m.name}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Operator">
                    <EmbSelect value={operatorId} onChange={(e) => setOperatorId(e.target.value)}>
                      <option value="">—</option>
                      {operators.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.code} · {o.name}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Job">
                    <EmbSelect value={jobId} onChange={(e) => setJobId(e.target.value)}>
                      <option value="">—</option>
                      {jobs.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.jobNumber}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Stitches">
                    <EmbInput type="number" value={stitches} onChange={(e) => setStitches(e.target.value)} />
                  </EmbField>
                  <EmbField label="Frames">
                    <EmbInput type="number" value={frames} onChange={(e) => setFrames(e.target.value)} />
                  </EmbField>
                  <EmbField label="Pieces">
                    <EmbInput type="number" value={pieces} onChange={(e) => setPieces(e.target.value)} />
                  </EmbField>
                  <EmbField label="Bonus (PKR)">
                    <EmbInput type="number" value={bonusPkr} onChange={(e) => setBonusPkr(e.target.value)} />
                  </EmbField>
                  <EmbField label="Thread breaks">
                    <EmbInput type="number" value={threadBreaks} onChange={(e) => setThreadBreaks(e.target.value)} />
                  </EmbField>
                  <EmbField label="Run (min)">
                    <EmbInput type="number" value={runMinutes} onChange={(e) => setRunMinutes(e.target.value)} />
                  </EmbField>
                  <EmbField label="Downtime (min)">
                    <EmbInput type="number" value={downtime} onChange={(e) => setDowntime(e.target.value)} />
                  </EmbField>
                  <EmbField label="Stop reason">
                    <EmbInput value={stopReason} onChange={(e) => setStopReason(e.target.value)} placeholder="Power / feed jam" />
                  </EmbField>
                </div>
              ),
            },
          ]}
        />
        <div className="mt-3">
          <EmbButton disabled={!branchId || createMutation.isPending} onClick={() => createMutation.mutate()}>
            Save daily sheet line
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Sheets">
        <EmbListFilters
          search={listSearch}
          onSearchChange={setListSearch}
          searchPlaceholder="Shift, status…"
          dateFrom={listDateFrom}
          dateTo={listDateTo}
          onDateFromChange={setListDateFrom}
          onDateToChange={setListDateTo}
        />
        <EmbDataTable
          loading={listQuery.isLoading}
          empty="No daily sheets yet"
          rowKey={(r) => r.id}
          rows={filteredRows}
          columns={[
            { key: "sheetDate", header: "Date" },
            { key: "shift", header: "Shift" },
            { key: "status", header: "Status" },
            {
              key: "stitches",
              header: "Stitches",
              render: (r) =>
                String(
                  r.totalStitches ?? (r.lines ?? []).reduce((s, l) => s + (l.stitches || 0), 0),
                ),
            },
            {
              key: "pieces",
              header: "Pieces",
              render: (r) => String((r.lines ?? []).reduce((s, l) => s + (l.pieces || 0), 0)),
            },
            {
              key: "wage",
              header: "Wage PKR",
              render: (r) =>
                (
                  r.totalWagePkr ??
                  (r.lines ?? []).reduce((s, l) => s + (Number(l.wagePkr) || 0), 0)
                ).toLocaleString(),
            },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}