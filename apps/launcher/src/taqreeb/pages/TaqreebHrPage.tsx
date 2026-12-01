import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  approveTaqreebLeaveApi,
  createTaqreebAttendanceApi,
  createTaqreebEmployeeApi,
  createTaqreebLeaveApi,
  createTaqreebPayrollApi,
  createTaqreebPerformanceApi,
  fetchTaqreebAttendance,
  fetchTaqreebEmployees,
  fetchTaqreebLeave,
  fetchTaqreebPayroll,
  fetchTaqreebPerformance,
  formatPkr,
} from "../api/client";
import { useInvalidateTaqreeb, useTaqreebAccess } from "../hooks/useTaqreeb";
import {
  EmbButton,
  EmbDataTable,
  EmbField,
  EmbInput,
  EmbPageShell,
  EmbPanel,
  EmbSelect,
  EmbStatusBadge,
} from "../../embroidery/ui/EmbUi";

export function TaqreebHrPage(): JSX.Element {
  const { branchId, canManage } = useTaqreebAccess();
  const invalidate = useInvalidateTaqreeb();
  const [name, setName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [salary, setSalary] = useState("0");
  const [employeeId, setEmployeeId] = useState("");
  const [workDate, setWorkDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attendanceStatus, setAttendanceStatus] = useState("present");
  const [leaveFrom, setLeaveFrom] = useState("");
  const [leaveTo, setLeaveTo] = useState("");
  const [payrollPeriod, setPayrollPeriod] = useState("");
  const [payrollAmount, setPayrollAmount] = useState("");
  const [perfRating, setPerfRating] = useState("4");
  const [perfNote, setPerfNote] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  function escapeHtml(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function printPayrollSlip(
    row: Record<string, unknown>,
    employeeName: string,
  ): void {
    const period = String(row.periodLabel ?? "");
    const amount = String(row.amountPkr ?? "");
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Pay slip</title>
      <style>body{font-family:Segoe UI,Arial,sans-serif;padding:24px;color:#0f172a}
      h1{color:#0d9488;font-size:20px;margin:0 0 8px} .muted{color:#64748b;font-size:12px}
      .amt{font-size:24px;font-weight:700;margin-top:16px}</style></head><body>
      <h1>Taqreeb Hall — Pay slip</h1>
      <p class="muted">Employee: ${escapeHtml(employeeName)}</p>
      <p class="muted">Period: ${escapeHtml(period)}</p>
      <p class="amt">Net pay: ${escapeHtml(amount)} PKR</p>
      <script>window.onload=function(){window.print()}<\/script></body></html>`;
    const w = window.open("", "_blank", "noopener,noreferrer,width=520,height=640");
    if (!w) return;
    w.document.open();
    w.document.write(html);
    w.document.close();
  }

  const employeesQuery = useQuery({
    queryKey: ["taqreeb", "employees", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebEmployees(branchId),
  });

  const attendanceQuery = useQuery({
    queryKey: ["taqreeb", "attendance", employeeId],
    enabled: Boolean(employeeId),
    queryFn: () => fetchTaqreebAttendance({ employeeId }),
  });

  const leaveQuery = useQuery({
    queryKey: ["taqreeb", "leave", employeeId],
    enabled: Boolean(employeeId),
    queryFn: () => fetchTaqreebLeave(employeeId),
  });

  const payrollQuery = useQuery({
    queryKey: ["taqreeb", "payroll", employeeId],
    enabled: Boolean(employeeId),
    queryFn: () => fetchTaqreebPayroll(employeeId),
  });

  const performanceQuery = useQuery({
    queryKey: ["taqreeb", "performance", employeeId],
    enabled: Boolean(employeeId),
    queryFn: () => fetchTaqreebPerformance(employeeId),
  });

  const employeeMutation = useMutation({
    mutationFn: () =>
      createTaqreebEmployeeApi({
        branchId,
        name: name.trim(),
        jobTitle: jobTitle.trim() || null,
        salaryPkr: Math.max(0, Number(salary) || 0),
        active: true,
      }),
    onSuccess: () => {
      invalidate(["employees"]);
      setName("");
      setNotice("Employee added");
    },
  });

  const attendanceMutation = useMutation({
    mutationFn: () =>
      createTaqreebAttendanceApi({
        employeeId,
        workDate,
        status: attendanceStatus as "present" | "absent" | "late" | "half",
      }),
    onSuccess: () => {
      invalidate(["attendance"]);
      setNotice("Attendance saved");
    },
  });

  const leaveMutation = useMutation({
    mutationFn: () =>
      createTaqreebLeaveApi({
        employeeId,
        fromDate: leaveFrom,
        toDate: leaveTo,
      }),
    onSuccess: () => {
      invalidate(["leave"]);
      setNotice("Leave requested");
    },
  });

  const payrollMutation = useMutation({
    mutationFn: () =>
      createTaqreebPayrollApi({
        employeeId,
        periodLabel: payrollPeriod.trim(),
        amountPkr: Math.max(0, Number(payrollAmount) || 0),
      }),
    onSuccess: () => {
      invalidate(["payroll"]);
      setNotice("Payroll posted");
    },
  });

  const approveLeaveMutation = useMutation({
    mutationFn: (leaveId: string) => approveTaqreebLeaveApi(leaveId),
    onSuccess: () => {
      invalidate(["leave"]);
      setNotice("Leave approved");
    },
  });

  const performanceMutation = useMutation({
    mutationFn: () =>
      createTaqreebPerformanceApi({
        employeeId,
        rating: Math.min(5, Math.max(1, Number(perfRating) || 4)),
        note: perfNote.trim() || null,
      }),
    onSuccess: () => {
      invalidate(["performance"]);
      setPerfNote("");
      setNotice("Performance recorded");
    },
  });

  const employees = employeesQuery.data ?? [];
  const selectedEmployee = employees.find((e) => e.id === employeeId);

  return (
    <EmbPageShell
      title="HR & staff"
      subtitle="Employees, attendance, leave, and payroll."
      error={employeesQuery.error instanceof Error ? employeesQuery.error.message : null}
    >
      {notice ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      {canManage ? (
        <EmbPanel title="Add employee">
          <div className="grid gap-3 sm:grid-cols-3">
            <EmbField label="Name">
              <EmbInput value={name} onChange={(e) => setName(e.target.value)} />
            </EmbField>
            <EmbField label="Job title">
              <EmbInput value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
            </EmbField>
            <EmbField label="Salary PKR">
              <EmbInput type="number" min={0} value={salary} onChange={(e) => setSalary(e.target.value)} />
            </EmbField>
          </div>
          <div className="mt-3">
            <EmbButton disabled={!name.trim() || employeeMutation.isPending} onClick={() => employeeMutation.mutate()}>
              Save employee
            </EmbButton>
          </div>
        </EmbPanel>
      ) : null}

      <EmbPanel title="Staff roster">
        <EmbDataTable
          loading={employeesQuery.isLoading}
          empty="No employees"
          rowKey={(r) => r.id}
          rows={employees}
          columns={[
            { key: "name", header: "Name" },
            { key: "jobTitle", header: "Role" },
            { key: "active", header: "Active", render: (r) => (r.active ? "Yes" : "No") },
          ]}
        />
      </EmbPanel>

      <EmbPanel title="Employee actions">
        <EmbField label="Employee">
          <EmbSelect value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="max-w-md">
            <option value="">Select employee</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </EmbSelect>
        </EmbField>

        {employeeId && canManage ? (
          <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-slate-500">Attendance</h3>
              <EmbInput type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} />
              <EmbSelect value={attendanceStatus} onChange={(e) => setAttendanceStatus(e.target.value)}>
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="late">Late</option>
                <option value="half">Half day</option>
              </EmbSelect>
              <EmbButton disabled={attendanceMutation.isPending} onClick={() => attendanceMutation.mutate()}>
                Mark
              </EmbButton>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-slate-500">Leave</h3>
              <EmbInput type="date" value={leaveFrom} onChange={(e) => setLeaveFrom(e.target.value)} />
              <EmbInput type="date" value={leaveTo} onChange={(e) => setLeaveTo(e.target.value)} />
              <EmbButton disabled={!leaveFrom || !leaveTo || leaveMutation.isPending} onClick={() => leaveMutation.mutate()}>
                Request
              </EmbButton>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-slate-500">Payroll</h3>
              <EmbInput placeholder="Period label" value={payrollPeriod} onChange={(e) => setPayrollPeriod(e.target.value)} />
              <EmbInput type="number" placeholder="Amount" value={payrollAmount} onChange={(e) => setPayrollAmount(e.target.value)} />
              <EmbButton
                disabled={!payrollPeriod.trim() || payrollMutation.isPending}
                onClick={() => payrollMutation.mutate()}
              >
                Post payroll
              </EmbButton>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-slate-500">Performance</h3>
              <EmbSelect value={perfRating} onChange={(e) => setPerfRating(e.target.value)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={String(n)}>
                    {n} — {n === 5 ? "Excellent" : n === 4 ? "Good" : n === 3 ? "Average" : n === 2 ? "Below" : "Poor"}
                  </option>
                ))}
              </EmbSelect>
              <EmbInput placeholder="Note" value={perfNote} onChange={(e) => setPerfNote(e.target.value)} />
              <EmbButton disabled={performanceMutation.isPending} onClick={() => performanceMutation.mutate()}>
                Save rating
              </EmbButton>
            </div>
          </div>
        ) : null}

        {employeeId ? (
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <EmbDataTable
              loading={attendanceQuery.isLoading}
              empty="No attendance"
              rowKey={(r) => String(r.id)}
              rows={attendanceQuery.data ?? []}
              columns={[
                { key: "workDate", header: "Date", render: (r) => String(r.workDate ?? "") },
                { key: "status", header: "Status", render: (r) => <EmbStatusBadge status={String(r.status ?? "")} /> },
              ]}
            />
            <EmbDataTable
              loading={leaveQuery.isLoading}
              empty="No leave"
              rowKey={(r) => String(r.id)}
              rows={leaveQuery.data ?? []}
              columns={[
                { key: "fromDate", header: "From", render: (r) => String(r.fromDate ?? "") },
                { key: "toDate", header: "To", render: (r) => String(r.toDate ?? "") },
                { key: "status", header: "Status", render: (r) => <EmbStatusBadge status={String(r.status ?? "")} /> },
                {
                  key: "approve",
                  header: "",
                  render: (r) =>
                    canManage && r.status !== "approved" ? (
                      <EmbButton
                        variant="secondary"
                        className="text-xs"
                        disabled={approveLeaveMutation.isPending}
                        onClick={() => approveLeaveMutation.mutate(String(r.id))}
                      >
                        Approve
                      </EmbButton>
                    ) : (
                      "—"
                    ),
                },
              ]}
            />
            <EmbDataTable
              loading={payrollQuery.isLoading}
              empty="No payroll"
              rowKey={(r) => String(r.id)}
              rows={payrollQuery.data ?? []}
              columns={[
                { key: "periodLabel", header: "Period", render: (r) => String(r.periodLabel ?? "") },
                { key: "amountPkr", header: "Amount", render: (r) => formatPkr(String(r.amountPkr ?? 0)) },
                {
                  key: "slip",
                  header: "",
                  render: (r) => (
                    <EmbButton
                      variant="secondary"
                      className="text-xs"
                      onClick={() => printPayrollSlip(r, selectedEmployee?.name ?? "Staff")}
                    >
                      Print slip
                    </EmbButton>
                  ),
                },
              ]}
            />
          </div>
        ) : null}

        {employeeId ? (
          <EmbPanel title="Performance history">
            <EmbDataTable
              loading={performanceQuery.isLoading}
              empty="No ratings yet"
              rowKey={(r) => String(r.id)}
              rows={performanceQuery.data ?? []}
              columns={[
                { key: "rating", header: "Rating", render: (r) => String(r.rating ?? "") },
                { key: "note", header: "Note", render: (r) => String(r.note ?? "—") },
                { key: "createdAt", header: "When", render: (r) => String(r.createdAt ?? "").slice(0, 10) },
              ]}
            />
          </EmbPanel>
        ) : null}
      </EmbPanel>
    </EmbPageShell>
  );
}