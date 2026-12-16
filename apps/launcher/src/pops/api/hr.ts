import {
  applyDutyTemplatesSchema,
  attendanceRecordSchema,
  bulkDutyAssignmentsSchema,
  createAttendanceSchema,
  createDutyStationSchema,
  createDutyTemplateSchema,
  createEmployeeAdvanceSchema,
  createEmployeeSchema,
  createHrPayrollRunSchema,
  createLeaveRequestSchema,
  createStaffFoodSchema,
  dutyBoardSchema,
  dutyStationSchema,
  dutyTemplateSchema,
  employeeSchema,
  employeeAdvanceSchema,
  hrDashboardSchema,
  hrPayrollRunSchema,
  leaveRequestSchema,
  payPayrollSchema,
  salarySlipSchema,
  saveDutiesAsTemplatesSchema,
  staffFoodListSchema,
  staffFoodRecordSchema,
  employeeAdvanceSummarySchema,
  updateAttendanceSchema,
  updateDutyStationSchema,
  updateEmployeeSchema,
  updateLeaveRequestSchema,
  upsertDutyAssignmentSchema,
  type ApplyDutyTemplates,
  type BulkDutyAssignments,
  type CreateAttendance,
  type CreateDutyStation,
  type CreateDutyTemplate,
  type CreateEmployee,
  type CreateEmployeeAdvance,
  type CreateHrPayrollRun,
  type CreateLeaveRequest,
  type CreateStaffFood,
  type DutyBoard,
  type DutyStation,
  type DutyTemplate,
  type Employee,
  type EmployeeAdvance,
  type EmployeeAdvanceSummary,
  type LeaveRequest,
  type PayPayroll,
  type SalarySlip,
  type SaveDutiesAsTemplates,
  type StaffFoodList,
  type UpdateAttendance,
  type UpdateDutyStation,
  type UpdateEmployee,
  type UpsertDutyAssignment,
} from "@platform/contracts";
import { authFetch } from "../../lib/authFetch";

export async function fetchHrDashboard(branchCode: string) {
  const params = new URLSearchParams({ branchCode });
  const res = await authFetch(`/v1/hr/dashboard?${params}`);
  if (!res.ok) throw new Error(await readError(res));
  return hrDashboardSchema.parse(await res.json());
}

export async function fetchEmployees(branchCode: string): Promise<Employee[]> {
  const params = new URLSearchParams({ branchCode });
  const res = await authFetch(`/v1/hr/employees?${params}`);
  if (!res.ok) throw new Error(await readError(res));
  const json = (await res.json()) as { employees: unknown[] };
  return employeeSchema.array().parse(json.employees);
}

export async function createEmployee(input: CreateEmployee) {
  const body = createEmployeeSchema.parse(input);
  const res = await authFetch("/v1/hr/employees", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return employeeSchema.parse(await res.json());
}

export async function updateEmployee(employeeId: string, input: UpdateEmployee) {
  const body = updateEmployeeSchema.parse(input);
  const res = await authFetch(`/v1/hr/employees/${employeeId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return employeeSchema.parse(await res.json());
}

export async function syncEmployeesFromUsers(branchCode: string): Promise<Employee[]> {
  const params = new URLSearchParams({ branchCode });
  const res = await authFetch(`/v1/hr/employees/sync-from-users?${params}`, { method: "POST" });
  if (!res.ok) throw new Error(await readError(res));
  const json = (await res.json()) as { employees: unknown[] };
  return employeeSchema.array().parse(json.employees);
}

export async function fetchAttendance(branchCode: string, date?: string) {
  const params = new URLSearchParams({ branchCode });
  if (date) params.set("date", date);
  const res = await authFetch(`/v1/hr/attendance?${params}`);
  if (!res.ok) throw new Error(await readError(res));
  const json = (await res.json()) as { branchCode: string; date: string; records: unknown[] };
  return {
    branchCode: json.branchCode,
    date: json.date,
    records: attendanceRecordSchema.array().parse(json.records),
  };
}

export async function createAttendance(input: CreateAttendance) {
  const body = createAttendanceSchema.parse(input);
  const res = await authFetch("/v1/hr/attendance", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return attendanceRecordSchema.parse(await res.json());
}

export async function updateAttendance(attendanceId: string, input: UpdateAttendance) {
  const body = updateAttendanceSchema.parse(input);
  const res = await authFetch(`/v1/hr/attendance/${attendanceId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return attendanceRecordSchema.parse(await res.json());
}

export async function fetchLeaveRequests(branchCode: string): Promise<LeaveRequest[]> {
  const params = new URLSearchParams({ branchCode });
  const res = await authFetch(`/v1/hr/leave?${params}`);
  if (!res.ok) throw new Error(await readError(res));
  const json = (await res.json()) as { requests: unknown[] };
  return leaveRequestSchema.array().parse(json.requests);
}

export async function createLeaveRequest(input: CreateLeaveRequest) {
  const body = createLeaveRequestSchema.parse(input);
  const res = await authFetch("/v1/hr/leave", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return leaveRequestSchema.parse(await res.json());
}

export async function reviewLeaveRequest(leaveId: string, status: "approved" | "rejected") {
  const body = updateLeaveRequestSchema.parse({ status });
  const res = await authFetch(`/v1/hr/leave/${leaveId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return leaveRequestSchema.parse(await res.json());
}

export async function deleteHrPayrollRun(payrollId: string): Promise<void> {
  const res = await authFetch(`/v1/hr/payroll/${payrollId}`, { method: "DELETE" });
  if (!res.ok) throw new Error(await readError(res));
}

export async function fetchHrPayrollRuns(branchCode: string) {
  const params = new URLSearchParams({ branchCode });
  const res = await authFetch(`/v1/hr/payroll?${params}`);
  if (!res.ok) throw new Error(await readError(res));
  const json = (await res.json()) as { runs: unknown[] };
  return hrPayrollRunSchema.array().parse(json.runs);
}

export async function fetchHrPayrollRun(payrollId: string) {
  const res = await authFetch(`/v1/hr/payroll/${payrollId}`);
  if (!res.ok) throw new Error(await readError(res));
  return hrPayrollRunSchema.parse(await res.json());
}

export async function fetchEmployeeAdvances(
  branchCode: string,
  status?: "open" | "reserved" | "settled",
): Promise<EmployeeAdvanceSummary[]> {
  const params = new URLSearchParams({ branchCode });
  if (status) params.set("status", status);
  try {
    const res = await authFetch(`/v1/hr/advances?${params}`);
    // Older backends / missing migration: treat as empty so local ledger can fill in.
    if (res.status === 404 || res.status === 501) return [];
    if (!res.ok) throw new Error(await readError(res));
    return employeeAdvanceSummarySchema.array().parse(await res.json());
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/404|not found|failed to fetch|network/i.test(msg)) return [];
    throw err;
  }
}

export async function createEmployeeAdvance(input: CreateEmployeeAdvance): Promise<EmployeeAdvance> {
  const body = createEmployeeAdvanceSchema.parse(input);
  const res = await authFetch("/v1/hr/advances", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return employeeAdvanceSchema.parse(await res.json());
}

export async function createHrPayrollRun(input: CreateHrPayrollRun) {
  const { isLikelyOfflineError, newClientRequestId, queueOfflinePayrollRun } = await import(
    "../lib/offlineCashQueue"
  );
  const body = createHrPayrollRunSchema.parse({
    ...input,
    clientRequestId: input.clientRequestId ?? newClientRequestId("pay"),
  });
  try {
    const res = await authFetch("/v1/hr/payroll/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(await readError(res));
    return hrPayrollRunSchema.parse(await res.json());
  } catch (err) {
    if (!isLikelyOfflineError(err)) throw err;
    const queued = queueOfflinePayrollRun(body);
    return {
      id: queued.id,
      payrollRef: `OFFLINE-${queued.id.slice(-6).toUpperCase()}`,
      periodStart: body.periodStart,
      periodEnd: body.periodEnd,
      totalGross: body.employees.reduce((s, e) => s + (e.grossPkr ?? 0) + (e.overtimePkr ?? 0), 0),
      totalDeductions: body.employees.reduce((s, e) => s + (e.deductionsPkr ?? 0), 0),
      totalNet: 0,
      staffCount: body.employees.length,
      status: "draft" as const,
      createdBy: null,
      createdAt: queued.createdAt,
      lines: [],
    };
  }
}

export async function approveHrPayrollRun(payrollId: string) {
  const res = await authFetch(`/v1/hr/payroll/${payrollId}/approve`, { method: "PATCH" });
  if (!res.ok) throw new Error(await readError(res));
  return hrPayrollRunSchema.parse(await res.json());
}

export async function payHrPayrollRun(payrollId: string, input?: PayPayroll) {
  const body = payPayrollSchema.parse(input ?? {});
  const res = await authFetch(`/v1/hr/payroll/${payrollId}/pay`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return hrPayrollRunSchema.parse(await res.json());
}

export async function fetchSalarySlips(branchCode: string, payrollRunId?: string): Promise<SalarySlip[]> {
  const params = new URLSearchParams({ branchCode });
  if (payrollRunId) params.set("payrollRunId", payrollRunId);
  const res = await authFetch(`/v1/hr/salary-slips?${params}`);
  if (!res.ok) throw new Error(await readError(res));
  const json = (await res.json()) as { slips: unknown[] };
  return salarySlipSchema.array().parse(json.slips);
}

export async function fetchStaffFood(branchCode: string): Promise<StaffFoodList> {
  const params = new URLSearchParams({ branchCode });
  const res = await authFetch(`/v1/hr/staff-food?${params}`);
  if (!res.ok) throw new Error(await readError(res));
  return staffFoodListSchema.parse(await res.json());
}

export async function createStaffFoodRecord(input: CreateStaffFood) {
  const body = createStaffFoodSchema.parse(input);
  const res = await authFetch("/v1/hr/staff-food", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return staffFoodRecordSchema.parse(await res.json());
}

export async function deleteStaffFoodRecord(recordId: string) {
  const res = await authFetch(`/v1/hr/staff-food/${recordId}`, { method: "DELETE" });
  if (!res.ok) throw new Error(await readError(res));
  return { ok: true as const };
}

export async function fetchDutyStations(branchCode: string): Promise<DutyStation[]> {
  const params = new URLSearchParams({ branchCode });
  const res = await authFetch(`/v1/hr/stations?${params}`);
  if (!res.ok) throw new Error(await readError(res));
  const json = (await res.json()) as { stations: unknown[] };
  return dutyStationSchema.array().parse(json.stations);
}

export async function createDutyStation(input: CreateDutyStation): Promise<DutyStation> {
  const body = createDutyStationSchema.parse(input);
  const res = await authFetch("/v1/hr/stations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return dutyStationSchema.parse(await res.json());
}

export async function updateDutyStation(
  stationId: string,
  input: UpdateDutyStation,
): Promise<DutyStation> {
  const body = updateDutyStationSchema.parse(input);
  const res = await authFetch(`/v1/hr/stations/${stationId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return dutyStationSchema.parse(await res.json());
}

export async function fetchDutyBoard(branchCode: string, date?: string): Promise<DutyBoard> {
  const params = new URLSearchParams({ branchCode });
  if (date) params.set("date", date);
  const res = await authFetch(`/v1/hr/duties?${params}`);
  if (!res.ok) throw new Error(await readError(res));
  return dutyBoardSchema.parse(await res.json());
}

export async function upsertDutyAssignment(input: UpsertDutyAssignment): Promise<DutyBoard> {
  const body = upsertDutyAssignmentSchema.parse(input);
  const res = await authFetch("/v1/hr/duties", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return dutyBoardSchema.parse(await res.json());
}

export async function bulkUpsertDutyAssignments(input: BulkDutyAssignments): Promise<DutyBoard> {
  const body = bulkDutyAssignmentsSchema.parse(input);
  const res = await authFetch("/v1/hr/duties/bulk", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return dutyBoardSchema.parse(await res.json());
}

export async function deleteDutyAssignment(assignmentId: string): Promise<DutyBoard> {
  const res = await authFetch(`/v1/hr/duties/${assignmentId}`, { method: "DELETE" });
  if (!res.ok) throw new Error(await readError(res));
  return dutyBoardSchema.parse(await res.json());
}

export async function fetchDutyTemplates(branchCode: string): Promise<DutyTemplate[]> {
  const params = new URLSearchParams({ branchCode });
  const res = await authFetch(`/v1/hr/duty-templates?${params}`);
  if (!res.ok) throw new Error(await readError(res));
  const json = (await res.json()) as { templates: unknown[] };
  return dutyTemplateSchema.array().parse(json.templates);
}

export async function createDutyTemplate(
  input: CreateDutyTemplate,
): Promise<{ templates: DutyTemplate[] }> {
  const body = createDutyTemplateSchema.parse(input);
  const res = await authFetch("/v1/hr/duty-templates", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  const json = (await res.json()) as { templates: unknown[] };
  return { templates: dutyTemplateSchema.array().parse(json.templates) };
}

export async function deleteDutyTemplate(
  templateId: string,
): Promise<{ templates: DutyTemplate[] }> {
  const res = await authFetch(`/v1/hr/duty-templates/${templateId}`, { method: "DELETE" });
  if (!res.ok) throw new Error(await readError(res));
  const json = (await res.json()) as { templates: unknown[] };
  return { templates: dutyTemplateSchema.array().parse(json.templates) };
}

export async function saveDutiesAsTemplates(
  input: SaveDutiesAsTemplates,
): Promise<{ templates: DutyTemplate[] }> {
  const body = saveDutiesAsTemplatesSchema.parse(input);
  const res = await authFetch("/v1/hr/duties/save-as-templates", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  const json = (await res.json()) as { templates: unknown[] };
  return { templates: dutyTemplateSchema.array().parse(json.templates) };
}

export async function applyDutyTemplates(input: ApplyDutyTemplates): Promise<DutyBoard> {
  const body = applyDutyTemplatesSchema.parse(input);
  const res = await authFetch("/v1/hr/duties/apply-templates", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return dutyBoardSchema.parse(await res.json());
}

async function readError(res: Response): Promise<string> {
  const err = (await res.json().catch(() => null)) as { message?: string } | null;
  return err?.message ?? `Request failed: ${res.status}`;
}
