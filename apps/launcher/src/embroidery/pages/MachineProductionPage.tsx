import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import type { CreateEmbroideryProductionLog, EmbroideryJobStage } from "@platform/contracts";
import { EMBROIDERY_JOB_STAGES } from "@platform/contracts";
import { fetchFactoryOperators } from "../api/factory";
import {
  createEmbroideryProductionLog,
  fetchEmbroideryJobs,
  fetchEmbroideryMachines,
  fetchEmbroideryProductionLogs,
} from "../api/embroidery";
import { useEmbroideryAccess, useInvalidateEmbroidery } from "../hooks/useEmbroidery";
import {
  EmbButton,
  EmbDataTable,
  EmbField,
  EmbInput,
  EmbPageShell,
  EmbPanel,
  EmbSelect,
  EmbStatusBadge,
} from "../ui/EmbUi";
import { EmbFormSections, EmbTextArea } from "../ui/EmbFormSections";
import { EmbListFilters, filterByDateRange, filterBySearch, filterByStatus } from "../ui/EmbListFilters";

export function MachineProductionPage(): JSX.Element {
  const { branchId } = useEmbroideryAccess();
  const invalidate = useInvalidateEmbroidery();
  const [machineId, setMachineId] = useState("");
  const [jobId, setJobId] = useState("");
  const [factoryOperatorId, setFactoryOperatorId] = useState("");
  const [stage, setStage] = useState<EmbroideryJobStage>("stitching");
  const [piecesCompleted, setPiecesCompleted] = useState("1");
  const [stitches, setStitches] = useState("0");
  const [frames, setFrames] = useState("0");
  const [threadBreaks, setThreadBreaks] = useState("0");
  const [runMinutes, setRunMinutes] = useState("0");
  const [stopMinutes, setStopMinutes] = useState("0");
  const [hoursWorked, setHoursWorked] = useState("0");
  const [notes, setNotes] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [listSearch, setListSearch] = useState("");
  const [listStage, setListStage] = useState("");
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
  const logsQuery = useQuery({
    queryKey: ["embroidery", "production-logs", machineId || "all"],
    queryFn: () =>
      fetchEmbroideryProductionLogs({
        machineId: machineId || undefined,
      }),
  });

  const operators = (operatorsQuery.data ?? []) as Array<{ id: string; code: string; name: string }>;

  const createMutation = useMutation({
    mutationFn: () => {
      const body = {
        branchId: branchId!,
        jobId,
        machineId: machineId || null,
        factoryOperatorId: factoryOperatorId || null,
        stage,
        piecesCompleted: Math.max(0, Number(piecesCompleted) || 0),
        stitches: Math.max(0, Number(stitches) || 0),
        frames: Math.max(0, Number(frames) || 0),
        threadBreaks: Math.max(0, Number(threadBreaks) || 0),
        runMinutes: Math.max(0, Number(runMinutes) || 0),
        stopMinutes: Math.max(0, Number(stopMinutes) || 0),
        hoursWorked: Math.max(0, Number(hoursWorked) || 0),
        notes: notes.trim() || null,
      } as CreateEmbroideryProductionLog;
      return createEmbroideryProductionLog(body);
    },
    onSuccess: () => {
      invalidate(["production-logs", "jobs", "reports", "production"]);
      setPiecesCompleted("1");
      setStitches("0");
      setFrames("0");
      setThreadBreaks("0");
      setRunMinutes("0");
      setStopMinutes("0");
      setHoursWorked("0");
      setNotes("");
      setNotice("Production logged");
    },
  });

  const stageOptions = EMBROIDERY_JOB_STAGES.map((s) => ({ value: s, label: s }));
  const logRows = logsQuery.data ?? [];
  const filteredLogs = useMemo(
    () =>
      filterByDateRange(
        filterByStatus(
          filterBySearch(logRows as Array<Record<string, unknown>>, listSearch, ["notes", "jobId"]),
          listStage,
          "stage",
        ),
        "loggedAt",
        listDateFrom || undefined,
        listDateTo || undefined,
      ),
    [logRows, listSearch, listStage, listDateFrom, listDateTo],
  );

  return (
    <EmbPageShell
      title="Machine production"
      subtitle="Log stitches, frames, thread breaks, run/stop minutes, and factory operator."
      error={
        (logsQuery.error instanceof Error ? logsQuery.error.message : null) ??
        (createMutation.error instanceof Error ? createMutation.error.message : null)
      }
    >
      {notice ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      <EmbPanel title="Log production">
        <EmbFormSections
          defaultOpenId="log"
          sections={[
            {
              id: "log",
              title: "Production log",
              children: (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <EmbField label="Machine filter / log">
                    <EmbSelect value={machineId} onChange={(e) => setMachineId(e.target.value)}>
                      <option value="">All machines</option>
                      {(machinesQuery.data ?? []).map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.code} — {m.name}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Job *">
                    <EmbSelect value={jobId} onChange={(e) => setJobId(e.target.value)}>
                      <option value="">Select job</option>
                      {(jobsQuery.data ?? []).map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.jobNumber}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Factory operator">
                    <EmbSelect value={factoryOperatorId} onChange={(e) => setFactoryOperatorId(e.target.value)}>
                      <option value="">—</option>
                      {operators.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.code} · {o.name}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Stage">
                    <EmbSelect value={stage} onChange={(e) => setStage(e.target.value as EmbroideryJobStage)}>
                      {EMBROIDERY_JOB_STAGES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </EmbSelect>
                  </EmbField>
                  <EmbField label="Pieces completed">
                    <EmbInput type="number" min={0} value={piecesCompleted} onChange={(e) => setPiecesCompleted(e.target.value)} />
                  </EmbField>
                  <EmbField label="Stitches">
                    <EmbInput type="number" min={0} value={stitches} onChange={(e) => setStitches(e.target.value)} />
                  </EmbField>
                  <EmbField label="Frames">
                    <EmbInput type="number" min={0} value={frames} onChange={(e) => setFrames(e.target.value)} />
                  </EmbField>
                  <EmbField label="Thread breaks">
                    <EmbInput type="number" min={0} value={threadBreaks} onChange={(e) => setThreadBreaks(e.target.value)} />
                  </EmbField>
                  <EmbField label="Run (min)">
                    <EmbInput type="number" min={0} value={runMinutes} onChange={(e) => setRunMinutes(e.target.value)} />
                  </EmbField>
                  <EmbField label="Stop (min)">
                    <EmbInput type="number" min={0} value={stopMinutes} onChange={(e) => setStopMinutes(e.target.value)} />
                  </EmbField>
                  <EmbField label="Hours worked">
                    <EmbInput type="number" min={0} step="0.25" value={hoursWorked} onChange={(e) => setHoursWorked(e.target.value)} />
                  </EmbField>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <EmbField label="Notes">
                      <EmbTextArea value={notes} onChange={(e) => setNotes(e.target.value)} />
                    </EmbField>
                  </div>
                </div>
              ),
            },
          ]}
        />
        <div className="mt-3">
          <EmbButton
            disabled={!branchId || !jobId || createMutation.isPending}
            onClick={() => {
              setNotice(null);
              createMutation.mutate();
            }}
          >
            Log production
          </EmbButton>
        </div>
      </EmbPanel>

      <EmbPanel title="Production logs">
        <EmbListFilters
          search={listSearch}
          onSearchChange={setListSearch}
          searchPlaceholder="Job, notes…"
          status={listStage}
          onStatusChange={setListStage}
          statusOptions={stageOptions}
          dateFrom={listDateFrom}
          dateTo={listDateTo}
          onDateFromChange={setListDateFrom}
          onDateToChange={setListDateTo}
        />
        <EmbDataTable
        loading={logsQuery.isLoading}
        empty="No production logs yet"
        rowKey={(r) => r.id}
        rows={filteredLogs}
        columns={[
          {
            key: "loggedAt",
            header: "When",
            render: (r) => r.loggedAt.slice(0, 16).replace("T", " "),
          },
          { key: "jobId", header: "Job", render: (r) => r.jobId.slice(0, 8) },
          {
            key: "machineId",
            header: "Machine",
            render: (r) => r.machineId?.slice(0, 8) ?? "—",
          },
          {
            key: "stage",
            header: "Stage",
            render: (r) => <EmbStatusBadge status={r.stage} />,
          },
          { key: "piecesCompleted", header: "Pieces" },
          { key: "hoursWorked", header: "Hours" },
        ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}