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
  updateTaqreebEmployeeApi,
  type TaqreebEmployee,
} from "../api/client";
import { useInvalidateTaqreeb, useTaqreebAccess } from "../hooks/useTaqreeb";
import {
  TaqBadge,
  TaqButton,
  TaqField,
  TaqInput,
  TaqNotice,
  TaqPageShell,
  TaqPanel,
  TaqSelect,
  TaqTable,
  TaqTabs,
} from "../ui/TaqUi";

type HrTab = "employees" | "attendance" | "leave" | "payroll" | "performance";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function printPayrollSlip(row: Record<string, unknown>, employeeName: string): void {
  const period = String(row.periodLabel ?? "");
  const amount = String(row.amountPkr ?? "");
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Pay slip</title>
    <style>body{font-family:Figtree,Segoe UI,sans-serif;padding:28px;background:#faf8f4;color:#0b3d2e}
    h1{font-family:'Cormorant Garamond',serif;color:#0b3d2e} .amt{font-size:26px;font-weight:700;margin-top:18px;color:#c6a15b}</style></head><body>
    <h1>Taqreeb Hall — Pay slip</h1>
    <p>Employee: ${escapeHtml(employeeName)}</p>
    <p>Period: ${escapeHtml(period)}</p>
    <p class="amt">Net pay: ${escapeHtml(amount)} PKR</p>
    <script>window.onload=function(){window.print()}<\/script></body></html>`;
  const w = window.open("", "_blank", "noopener,noreferrer,width=520,height=640");
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
}

export function TaqreebHrPage(): JSX.Element {
  const { branchId, canManage } = useTaqreebAccess();
  const invalidate = useInvalidateTaqreeb();
  const [tab, setTab] = useState<HrTab>("employees");
  const [name, setName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [phone, setPhone] = useState("");
  const [salary, setSalary] = useState("0");
  const [empNotes, setEmpNotes] = useState("");
  const [empActive, setEmpActive] = useState(true);
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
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
        phone: phone.trim() || null,
        salaryPkr: Math.max(0, Number(salary) || 0),
        notes: empNotes.trim() || null,
        active: true,
      }),
    onSuccess: () => {
      invalidate(["employees"]);
      setName("");
      setJobTitle("");
      setPhone("");
      setSalary("0");
      setEmpNotes("");
      setNotice("Employee added");
    },
  });

  const updateEmployeeMutation = useMutation({
    mutationFn: () =>
      updateTaqreebEmployeeApi(editingEmployeeId!, {
        name: name.trim(),
        jobTitle: jobTitle.trim() || null,
        phone: phone.trim() || null,
        salaryPkr: Math.max(0, Number(salary) || 0),
        active: empActive,
        notes: empNotes.trim() || null,
      }),
    onSuccess: () => {
      invalidate(["employees"]);
      setEditingEmployeeId(null);
      setName("");
      setJobTitle("");
      setPhone("");
      setSalary("0");
      setEmpNotes("");
      setEmpActive(true);
      setNotice("Employee updated");
    },
  });

  function loadEmployeeEdit(e: TaqreebEmployee): void {
    setEditingEmployeeId(e.id);
    setName(e.name);
    setJobTitle(e.jobTitle ?? "");
    setPhone(e.phone ?? "");
    setSalary(String(Number(e.salaryPkr) || 0));
    setEmpNotes(e.notes ?? "");
    setEmpActive(e.active);
    setEmployeeId(e.id);
  }

  function cancelEmployeeEdit(): void {
    setEditingEmployeeId(null);
    setName("");
    setJobTitle("");
    setPhone("");
    setSalary("0");
    setEmpNotes("");
    setEmpActive(true);
  }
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
    mutationFn: () => createTaqreebLeaveApi({ employeeId, fromDate: leaveFrom, toDate: leaveTo }),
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

  const tabs: { id: HrTab; label: string }[] = [
    { id: "employees", label: "Employees" },
    { id: "attendance", label: "Attendance" },
    { id: "leave", label: "Leave" },
    { id: "payroll", label: "Payroll" },
    { id: "performance", label: "Performance" },
  ];

  return (
    <TaqPageShell
      title="HR & staff"
      subtitle="Roster, attendance, leave approvals, payroll slips, and performance ratings."
      error={employeesQuery.error instanceof Error ? employeesQuery.error.message : null}
    >
      {notice ? <TaqNotice>{notice}</TaqNotice> : null}

      <TaqTabs tabs={tabs} active={tab} onChange={setTab} />

      {employeeId && selectedEmployee ? (
        <div className="taq-context-bar">
          <strong>{selectedEmployee.name}</strong>
          <span>{selectedEmployee.jobTitle ?? "Staff"}</span>
          <span>Salary {formatPkr(selectedEmployee.salaryPkr)}</span>
        </div>
      ) : (
        <TaqField label="Selected employee">
          <TaqSelect value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} style={{ maxWidth: "20rem" }}>
            <option value="">Choose employee for HR actions</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </TaqSelect>
        </TaqField>
      )}

      {tab === "employees" ? (
        <>
          {canManage ? (
            <TaqPanel title={editingEmployeeId ? "Edit employee" : "Add employee"}>
              <div className="taq-grid-2">
                <TaqField label="Name">
                  <TaqInput value={name} onChange={(e) => setName(e.target.value)} />
                </TaqField>
                <TaqField label="Job title">
                  <TaqInput value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
                </TaqField>
                <TaqField label="Phone">
                  <TaqInput value={phone} onChange={(e) => setPhone(e.target.value)} />
                </TaqField>
                <TaqField label="Salary PKR">
                  <TaqInput type="number" min={0} value={salary} onChange={(e) => setSalary(e.target.value)} />
                </TaqField>
                <TaqField label="Notes">
                  <TaqInput value={empNotes} onChange={(e) => setEmpNotes(e.target.value)} />
                </TaqField>
                {editingEmployeeId ? (
                  <TaqField label="Active">
                    <TaqSelect value={empActive ? "1" : "0"} onChange={(e) => setEmpActive(e.target.value === "1")}>
                      <option value="1">Active</option>
                      <option value="0">Inactive</option>
                    </TaqSelect>
                  </TaqField>
                ) : null}
              </div>
              <div style={{ marginTop: "0.75rem", display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                {editingEmployeeId ? (
                  <>
                    <TaqButton disabled={!name.trim() || updateEmployeeMutation.isPending} onClick={() => updateEmployeeMutation.mutate()}>
                      Save changes
                    </TaqButton>
                    <TaqButton variant="secondary" onClick={cancelEmployeeEdit}>
                      Cancel
                    </TaqButton>
                  </>
                ) : (
                  <TaqButton disabled={!name.trim() || employeeMutation.isPending} onClick={() => employeeMutation.mutate()}>
                    Save employee
                  </TaqButton>
                )}
              </div>
            </TaqPanel>
          ) : null}
          <TaqPanel title="Staff roster">
            <TaqTable
              loading={employeesQuery.isLoading}
              empty="No employees"
              rowKey={(r) => r.id}
              rows={employees}
              columns={[
                {
                  key: "name",
                  header: "Name",
                  render: (r) => (
                    <button
                      type="button"
                      style={{ background: "none", border: "none", cursor: "pointer", color: "var(--taq-emerald)", fontWeight: 600 }}
                      onClick={() => setEmployeeId(r.id)}
                    >
                      {r.name}
                    </button>
                  ),
                },
                { key: "jobTitle", header: "Role" },
                { key: "active", header: "Status", render: (r) => <TaqBadge status={r.active ? "active" : "inactive"} /> },
                {
                  key: "edit",
                  header: "",
                  render: (r) =>
                    canManage ? (
                      <TaqButton variant="secondary" className="text-xs" onClick={() => loadEmployeeEdit(r)}>
                        Edit
                      </TaqButton>
                    ) : (
                      "—"
                    ),
                },
              ]}
            />
          </TaqPanel>
        </>
      ) : null}

      {tab === "attendance" && employeeId && canManage ? (
        <TaqPanel title="Mark attendance">
          <div className="taq-grid-2">
            <TaqField label="Date">
              <TaqInput type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} />
            </TaqField>
            <TaqField label="Status">
              <TaqSelect value={attendanceStatus} onChange={(e) => setAttendanceStatus(e.target.value)}>
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="late">Late</option>
                <option value="half">Half day</option>
              </TaqSelect>
            </TaqField>
          </div>
          <TaqButton style={{ marginTop: "0.75rem" }} disabled={attendanceMutation.isPending} onClick={() => attendanceMutation.mutate()}>
            Mark
          </TaqButton>
          <div style={{ height: "0.75rem" }} />
          <TaqTable
            loading={attendanceQuery.isLoading}
            empty="No attendance"
            rowKey={(r) => String(r.id)}
            rows={attendanceQuery.data ?? []}
            columns={[
              { key: "workDate", header: "Date", render: (r) => String(r.workDate ?? "") },
              { key: "status", header: "Status", render: (r) => <TaqBadge status={String(r.status ?? "")} /> },
            ]}
          />
        </TaqPanel>
      ) : null}

      {tab === "leave" && employeeId && canManage ? (
        <TaqPanel title="Leave">
          <div style={{ height: "0.75rem" }} />
          <div className="taq-grid-2">
            <TaqField label="From">
              <TaqInput type="date" value={leaveFrom} onChange={(e) => setLeaveFrom(e.target.value)} />
            </TaqField>
            <TaqField label="To">
              <TaqInput type="date" value={leaveTo} onChange={(e) => setLeaveTo(e.target.value)} />
            </TaqField>
          </div>
          <TaqButton style={{ marginTop: "0.75rem" }} disabled={!leaveFrom || !leaveTo || leaveMutation.isPending} onClick={() => leaveMutation.mutate()}>
            Request leave
          </TaqButton>
          <TaqTable
            loading={leaveQuery.isLoading}
            empty="No leave"
            rowKey={(r) => String(r.id)}
            rows={leaveQuery.data ?? []}
            columns={[
              { key: "fromDate", header: "From", render: (r) => String(r.fromDate ?? "") },
              { key: "toDate", header: "To", render: (r) => String(r.toDate ?? "") },
              { key: "status", header: "Status", render: (r) => <TaqBadge status={String(r.status ?? "")} /> },
              {
                key: "approve",
                header: "",
                render: (r) =>
                  r.status !== "approved" ? (
                    <TaqButton variant="secondary" className="text-xs" disabled={approveLeaveMutation.isPending} onClick={() => approveLeaveMutation.mutate(String(r.id))}>
                      Approve
                    </TaqButton>
                  ) : (
                    "—"
                  ),
              },
            ]}
          />
        </TaqPanel>
      ) : null}

      {tab === "payroll" && employeeId && canManage ? (
        <TaqPanel title="Payroll">
          <div className="taq-grid-2">
            <TaqField label="Period">
              <TaqInput value={payrollPeriod} onChange={(e) => setPayrollPeriod(e.target.value)} placeholder="March 2026" />
            </TaqField>
            <TaqField label="Amount PKR">
              <TaqInput type="number" value={payrollAmount} onChange={(e) => setPayrollAmount(e.target.value)} />
            </TaqField>
          </div>
          <TaqButton style={{ marginTop: "0.75rem" }} disabled={!payrollPeriod.trim() || payrollMutation.isPending} onClick={() => payrollMutation.mutate()}>
            Post payroll
          </TaqButton>
          <TaqTable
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
                  <TaqButton variant="secondary" className="text-xs" onClick={() => printPayrollSlip(r, selectedEmployee?.name ?? "Staff")}>
                    Print slip
                  </TaqButton>
                ),
              },
            ]}
          />
        </TaqPanel>
      ) : null}

      {tab === "performance" && employeeId && canManage ? (
        <TaqPanel title="Performance rating">
          <div style={{ height: "0.75rem" }} />
          <div className="taq-grid-2">
            <TaqField label="Rating">
              <TaqSelect value={perfRating} onChange={(e) => setPerfRating(e.target.value)}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={String(n)}>
                    {n} stars
                  </option>
                ))}
              </TaqSelect>
            </TaqField>
            <TaqField label="Note">
              <TaqInput value={perfNote} onChange={(e) => setPerfNote(e.target.value)} />
            </TaqField>
          </div>
          <TaqButton style={{ marginTop: "0.75rem" }} disabled={performanceMutation.isPending} onClick={() => performanceMutation.mutate()}>
            Save rating
          </TaqButton>
          <TaqTable
            loading={performanceQuery.isLoading}
            empty="No ratings"
            rowKey={(r) => String(r.id)}
            rows={performanceQuery.data ?? []}
            columns={[
              { key: "rating", header: "Rating", render: (r) => String(r.rating ?? "") },
              { key: "note", header: "Note", render: (r) => String(r.note ?? "—") },
              { key: "createdAt", header: "When", render: (r) => String(r.createdAt ?? "").slice(0, 10) },
            ]}
          />
        </TaqPanel>
      ) : null}

      {tab !== "employees" && !employeeId ? (
        <p style={{ color: "var(--taq-muted)", fontSize: "0.875rem" }}>Select an employee to use this tab.</p>
      ) : null}
    </TaqPageShell>
  );
}
