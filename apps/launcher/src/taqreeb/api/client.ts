import type {
  CreateTaqreebAttendance,
  CreateTaqreebBooking,
  CreateTaqreebCommunication,
  CreateTaqreebCustomer,
  CreateTaqreebEmployee,
  CreateTaqreebExpense,
  CreateTaqreebHall,
  CreateTaqreebInvoice,
  CreateTaqreebLeave,
  CreateTaqreebPayment,
  CreateTaqreebPayroll,
  CreateTaqreebPerformance,
  UpdateTaqreebBooking,
  UpdateTaqreebCustomer,
  UpdateTaqreebEmployee,
  UpdateTaqreebExpense,
  UpdateTaqreebHall,
  UpdateTaqreebPayment,
} from "@platform/contracts";
import { authFetch } from "../../lib/authFetch";

async function parseError(res: Response, fallback: string): Promise<never> {
  let msg = fallback;
  try {
    const j = (await res.json()) as { message?: string | string[] };
    if (typeof j.message === "string") msg = j.message;
    else if (Array.isArray(j.message)) msg = j.message.join(", ");
  } catch {
    // ignore
  }
  throw new Error(msg);
}

function qs(extra?: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      if (v != null && v !== "") params.set(k, v);
    }
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

async function getJson(path: string, fallback: string): Promise<unknown> {
  const res = await authFetch(path);
  if (!res.ok) await parseError(res, fallback);
  return res.json();
}

async function postJson(path: string, body: unknown, fallback: string): Promise<unknown> {
  const res = await authFetch(path, { method: "POST", body: JSON.stringify(body) });
  if (!res.ok) await parseError(res, fallback);
  return res.json();
}

async function patchJson(path: string, body: unknown, fallback: string): Promise<unknown> {
  const res = await authFetch(path, { method: "PATCH", body: JSON.stringify(body) });
  if (!res.ok) await parseError(res, fallback);
  return res.json();
}

async function deleteJson(path: string, fallback: string): Promise<unknown> {
  const res = await authFetch(path, { method: "DELETE" });
  if (!res.ok) await parseError(res, fallback);
  return res.json().catch(() => ({ deleted: true }));
}

export type TaqreebHall = {
  id: string;
  branchId?: string | null;
  name: string;
  capacity: number;
  ratePkr: number | string;
  active: boolean;
  notes?: string | null;
};

export type TaqreebCustomer = {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  preferences?: string | null;
  notes?: string | null;
};

export type TaqreebBooking = {
  id: string;
  branchId?: string | null;
  hallId: string;
  customerId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  guestCount: number;
  packageName?: string | null;
  packageAmountPkr: number | string;
  status: string;
  notes?: string | null;
  hallName?: string;
  customerName?: string;
};

export type TaqreebPayment = {
  id: string;
  bookingId: string;
  amountPkr: number | string;
  method: string;
  status: string;
  dueDate?: string | null;
  note?: string | null;
};

export type TaqreebExpense = {
  id: string;
  bookingId?: string | null;
  category: string;
  amountPkr: number | string;
  expenseDate?: string | null;
  note?: string | null;
};

export type TaqreebInvoice = {
  id: string;
  bookingId: string;
  invoiceNo: string;
  totalPkr: number | string;
  paidPkr: number | string;
  note?: string | null;
};

export type TaqreebEmployee = {
  id: string;
  name: string;
  jobTitle?: string | null;
  phone?: string | null;
  salaryPkr: number | string;
  active: boolean;
  notes?: string | null;
};

export type TaqreebScheduleSlot = {
  hallId: string;
  hallName?: string;
  bookings: TaqreebBooking[];
};

export type TaqreebDashboard = {
  hallCount?: number;
  activeHalls?: number;
  halls?: number | TaqreebHall[];
  hallsList?: TaqreebHall[];
  bookingCount?: number;
  bookingsTotal?: number;
  confirmedCount?: number;
  bookingsConfirmed?: number;
  upcomingCount?: number;
  revenuePkr?: number;
  paymentsPkr?: number;
  collectedPkr?: number;
  pendingPkr?: number;
  expensePkr?: number;
  expensesPkr?: number;
  profitPkr?: number;
  recentBookings?: TaqreebBooking[];
};

function asArray<T>(json: unknown): T[] {
  return Array.isArray(json) ? (json as T[]) : [];
}

export function num(v: number | string | undefined | null): number {
  if (v == null) return 0;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function formatPkr(v: number | string | undefined | null): string {
  return `Rs ${num(v).toLocaleString()}`;
}

export async function fetchTaqreebDashboard(branchId?: string | null): Promise<TaqreebDashboard> {
  return (await getJson(
    `/v1/taqreeb/dashboard${qs({ branchId: branchId ?? undefined })}`,
    "Failed to load dashboard",
  )) as TaqreebDashboard;
}

export async function fetchTaqreebHalls(branchId?: string | null): Promise<TaqreebHall[]> {
  return asArray(
    await getJson(`/v1/taqreeb/halls${qs({ branchId: branchId ?? undefined })}`, "Failed to load halls"),
  );
}

export async function createTaqreebHallApi(body: CreateTaqreebHall): Promise<TaqreebHall> {
  return (await postJson("/v1/taqreeb/halls", body, "Failed to create hall")) as TaqreebHall;
}

export async function updateTaqreebHallApi(id: string, body: UpdateTaqreebHall): Promise<TaqreebHall> {
  return (await patchJson(`/v1/taqreeb/halls/${id}`, body, "Failed to update hall")) as TaqreebHall;
}

export async function deleteTaqreebHallApi(id: string): Promise<unknown> {
  return deleteJson(`/v1/taqreeb/halls/${id}`, "Failed to delete hall");
}

export async function fetchTaqreebCustomers(): Promise<TaqreebCustomer[]> {
  return asArray(await getJson("/v1/taqreeb/customers", "Failed to load customers"));
}

export async function createTaqreebCustomerApi(body: CreateTaqreebCustomer): Promise<TaqreebCustomer> {
  return (await postJson("/v1/taqreeb/customers", body, "Failed to create customer")) as TaqreebCustomer;
}

export async function updateTaqreebCustomerApi(
  id: string,
  body: UpdateTaqreebCustomer,
): Promise<TaqreebCustomer> {
  return (await patchJson(`/v1/taqreeb/customers/${id}`, body, "Failed to update customer")) as TaqreebCustomer;
}

export async function deleteTaqreebCustomerApi(id: string): Promise<unknown> {
  return deleteJson(`/v1/taqreeb/customers/${id}`, "Failed to delete customer");
}

export async function fetchTaqreebBookings(opts?: {
  branchId?: string | null;
  hallId?: string;
  status?: string;
  from?: string;
  to?: string;
}): Promise<TaqreebBooking[]> {
  return asArray(
    await getJson(
      `/v1/taqreeb/bookings${qs({
        branchId: opts?.branchId ?? undefined,
        hallId: opts?.hallId,
        status: opts?.status,
        from: opts?.from,
        to: opts?.to,
      })}`,
      "Failed to load bookings",
    ),
  );
}

export async function createTaqreebBookingApi(body: CreateTaqreebBooking): Promise<TaqreebBooking> {
  return (await postJson("/v1/taqreeb/bookings", body, "Failed to create booking")) as TaqreebBooking;
}

export async function fetchTaqreebBooking(id: string): Promise<TaqreebBooking> {
  return (await getJson(`/v1/taqreeb/bookings/${id}`, "Failed to load booking")) as TaqreebBooking;
}

export async function updateTaqreebBookingApi(id: string, body: UpdateTaqreebBooking): Promise<TaqreebBooking> {
  return (await patchJson(`/v1/taqreeb/bookings/${id}`, body, "Failed to update booking")) as TaqreebBooking;
}

export async function fetchTaqreebSchedule(from: string, to: string, hallId?: string): Promise<TaqreebScheduleSlot[]> {
  const json = await getJson(
    `/v1/taqreeb/schedule${qs({ from, to, hallId })}`,
    "Failed to load schedule",
  );
  const rows = asArray<Record<string, unknown>>(json);
  // Prefer hall-slot shape { hallId, bookings[] }; also accept flat booking arrays.
  if (rows.length > 0 && Array.isArray(rows[0]?.bookings)) {
    return rows as unknown as TaqreebScheduleSlot[];
  }
  if (rows.length > 0 && typeof rows[0]?.startsAt === "string") {
    const byHall = new Map<string, TaqreebBooking[]>();
    for (const raw of rows) {
      const b = raw as unknown as TaqreebBooking;
      const list = byHall.get(b.hallId) ?? [];
      list.push(b);
      byHall.set(b.hallId, list);
    }
    return [...byHall.entries()].map(([id, bookings]) => ({
      hallId: id,
      hallName: bookings[0]?.hallName,
      bookings,
    }));
  }
  return rows as unknown as TaqreebScheduleSlot[];
}

export type TaqreebDayMarkKind = "blocked" | "hold" | "payment_due" | "paid";

export type TaqreebDayMark = {
  id: string;
  branchId?: string | null;
  hallId?: string | null;
  markDate: string;
  kind: TaqreebDayMarkKind | string;
  note?: string | null;
  createdAt?: string | null;
};

export async function fetchTaqreebDayMarks(opts: {
  from?: string;
  to?: string;
  hallId?: string;
  branchId?: string | null;
}): Promise<TaqreebDayMark[]> {
  return asArray(
    await getJson(
      `/v1/taqreeb/day-marks${qs({
        from: opts.from,
        to: opts.to,
        hallId: opts.hallId,
        branchId: opts.branchId ?? undefined,
      })}`,
      "Failed to load day marks",
    ),
  );
}

export async function createTaqreebDayMarkApi(body: {
  markDate: string;
  kind: TaqreebDayMarkKind;
  hallId?: string | null;
  branchId?: string | null;
  note?: string | null;
}): Promise<TaqreebDayMark> {
  return (await postJson("/v1/taqreeb/day-marks", body, "Failed to mark day")) as TaqreebDayMark;
}

export async function deleteTaqreebDayMarkApi(id: string): Promise<unknown> {
  const res = await authFetch(`/v1/taqreeb/day-marks/${id}`, { method: "DELETE" });
  if (!res.ok) await parseError(res, "Failed to unmark day");
  return res.json().catch(() => ({ deleted: true }));
}

export async function unmarkTaqreebDayApi(body: {
  markDate: string;
  kind?: string;
  hallId?: string | null;
}): Promise<unknown> {
  return postJson("/v1/taqreeb/day-marks/unmark", body, "Failed to unmark day");
}

export async function fetchTaqreebPayments(bookingId?: string): Promise<TaqreebPayment[]> {
  return asArray(
    await getJson(`/v1/taqreeb/payments${qs({ bookingId })}`, "Failed to load payments"),
  );
}

export async function createTaqreebPaymentApi(body: CreateTaqreebPayment): Promise<TaqreebPayment> {
  return (await postJson("/v1/taqreeb/payments", body, "Failed to record payment")) as TaqreebPayment;
}

export async function updateTaqreebPaymentApi(
  id: string,
  body: UpdateTaqreebPayment,
): Promise<TaqreebPayment> {
  return (await patchJson(`/v1/taqreeb/payments/${id}`, body, "Failed to update payment")) as TaqreebPayment;
}

export async function fetchTaqreebExpenses(opts?: {
  bookingId?: string;
  branchId?: string | null;
}): Promise<TaqreebExpense[]> {
  return asArray(
    await getJson(
      `/v1/taqreeb/expenses${qs({
        bookingId: opts?.bookingId,
        branchId: opts?.branchId ?? undefined,
      })}`,
      "Failed to load expenses",
    ),
  );
}

export async function createTaqreebExpenseApi(body: CreateTaqreebExpense): Promise<TaqreebExpense> {
  return (await postJson("/v1/taqreeb/expenses", body, "Failed to create expense")) as TaqreebExpense;
}

export async function updateTaqreebExpenseApi(
  id: string,
  body: UpdateTaqreebExpense,
): Promise<TaqreebExpense> {
  return (await patchJson(`/v1/taqreeb/expenses/${id}`, body, "Failed to update expense")) as TaqreebExpense;
}

export async function fetchTaqreebInvoices(bookingId?: string): Promise<TaqreebInvoice[]> {
  return asArray(
    await getJson(`/v1/taqreeb/invoices${qs({ bookingId })}`, "Failed to load invoices"),
  );
}

export async function createTaqreebInvoiceApi(body: CreateTaqreebInvoice): Promise<TaqreebInvoice> {
  return (await postJson("/v1/taqreeb/invoices", body, "Failed to create invoice")) as TaqreebInvoice;
}

export async function fetchTaqreebProfitReport(from?: string, to?: string): Promise<Record<string, unknown>> {
  return (await getJson(
    `/v1/taqreeb/reports/profit${qs({ from, to })}`,
    "Failed to load profit report",
  )) as Record<string, unknown>;
}

export async function fetchTaqreebCashflowReport(from?: string, to?: string): Promise<Record<string, unknown>> {
  return (await getJson(
    `/v1/taqreeb/reports/cashflow${qs({ from, to })}`,
    "Failed to load cashflow report",
  )) as Record<string, unknown>;
}

export async function fetchTaqreebAnalyticsReport(): Promise<Record<string, unknown>> {
  return (await getJson("/v1/taqreeb/reports/analytics", "Failed to load analytics")) as Record<string, unknown>;
}

export async function fetchTaqreebEmployees(branchId?: string | null): Promise<TaqreebEmployee[]> {
  return asArray(
    await getJson(
      `/v1/taqreeb/employees${qs({ branchId: branchId ?? undefined })}`,
      "Failed to load employees",
    ),
  );
}

export async function createTaqreebEmployeeApi(body: CreateTaqreebEmployee): Promise<TaqreebEmployee> {
  return (await postJson("/v1/taqreeb/employees", body, "Failed to create employee")) as TaqreebEmployee;
}

export async function updateTaqreebEmployeeApi(
  id: string,
  body: UpdateTaqreebEmployee,
): Promise<TaqreebEmployee> {
  return (await patchJson(`/v1/taqreeb/employees/${id}`, body, "Failed to update employee")) as TaqreebEmployee;
}

export async function createTaqreebAttendanceApi(body: CreateTaqreebAttendance): Promise<unknown> {
  return postJson("/v1/taqreeb/attendance", body, "Failed to record attendance");
}

export async function fetchTaqreebAttendance(opts?: {
  employeeId?: string;
  from?: string;
  to?: string;
}): Promise<Array<Record<string, unknown>>> {
  return asArray(
    await getJson(
      `/v1/taqreeb/attendance${qs({
        employeeId: opts?.employeeId,
        from: opts?.from,
        to: opts?.to,
      })}`,
      "Failed to load attendance",
    ),
  );
}

export async function createTaqreebLeaveApi(body: CreateTaqreebLeave): Promise<unknown> {
  return postJson("/v1/taqreeb/leave", body, "Failed to create leave");
}

export async function approveTaqreebLeaveApi(id: string): Promise<unknown> {
  return postJson(`/v1/taqreeb/leave/${id}/approve`, {}, "Failed to approve leave");
}

export async function fetchTaqreebLeave(employeeId?: string): Promise<Array<Record<string, unknown>>> {
  return asArray(
    await getJson(`/v1/taqreeb/leave${qs({ employeeId })}`, "Failed to load leave"),
  );
}

export async function createTaqreebPayrollApi(body: CreateTaqreebPayroll): Promise<unknown> {
  return postJson("/v1/taqreeb/payroll", body, "Failed to record payroll");
}

export async function fetchTaqreebPayroll(employeeId?: string): Promise<Array<Record<string, unknown>>> {
  return asArray(
    await getJson(`/v1/taqreeb/payroll${qs({ employeeId })}`, "Failed to load payroll"),
  );
}

export async function fetchTaqreebPerformance(employeeId?: string): Promise<Array<Record<string, unknown>>> {
  return asArray(
    await getJson(`/v1/taqreeb/performance${qs({ employeeId })}`, "Failed to load performance"),
  );
}

export async function createTaqreebPerformanceApi(body: CreateTaqreebPerformance): Promise<unknown> {
  return postJson("/v1/taqreeb/performance", body, "Failed to record performance");
}

export async function sendTaqreebNotificationApi(body: {
  channel: string;
  templateKey: string;
  recipient?: string | null;
  payloadJson?: string | null;
}): Promise<unknown> {
  return postJson("/v1/taqreeb/notifications/send", body, "Failed to send notification");
}

export type TaqreebNotificationRow = {
  id: string;
  channel?: string;
  templateKey?: string;
  recipient?: string | null;
  status?: string;
  createdAt?: string;
};

export async function fetchTaqreebNotifications(opts?: {
  branchId?: string | null;
  limit?: string;
}): Promise<TaqreebNotificationRow[]> {
  return asArray(
    await getJson(
      `/v1/taqreeb/notifications${qs({
        branchId: opts?.branchId ?? undefined,
        limit: opts?.limit,
      })}`,
      "Failed to load notifications",
    ),
  );
}

export async function scheduleTaqreebRemindersApi(body?: { branchId?: string | null }): Promise<unknown> {
  return postJson("/v1/taqreeb/notifications/schedule-reminders", body ?? {}, "Failed to schedule reminders");
}

export async function createTaqreebCommunicationApi(
  customerId: string,
  body: CreateTaqreebCommunication,
): Promise<unknown> {
  return postJson(`/v1/taqreeb/customers/${customerId}/communications`, body, "Failed to log communication");
}

export async function fetchTaqreebCommunications(customerId: string): Promise<Array<Record<string, unknown>>> {
  return asArray(
    await getJson(`/v1/taqreeb/customers/${customerId}/communications`, "Failed to load communications"),
  );
}

export type TaqreebAiQueryResponse = {
  intent: string;
  question?: string;
  intentsSupported?: string[];
  summary?: unknown;
  message?: string;
  count?: number;
  bookings?: unknown[];
  profit?: Record<string, unknown>;
  cashflow?: Record<string, unknown>;
  [key: string]: unknown;
};

export async function taqreebAiQueryApi(body: { question: string }): Promise<TaqreebAiQueryResponse> {
  return (await postJson("/v1/taqreeb/ai/query", body, "AI query failed")) as TaqreebAiQueryResponse;
}

export type TaqreebPosItem = {
  id: string;
  name: string;
  category: string;
  pricePkr: number | string;
  kitchenFlag: boolean;
  active: boolean;
  sortOrder?: number;
};

export type TaqreebPosSaleLine = {
  id?: string;
  itemId?: string | null;
  label: string;
  qty: number;
  unitPricePkr: number | string;
  kitchenFlag?: boolean;
  lineTotalPkr?: number;
};

export type TaqreebPosSale = {
  id: string;
  hallId: string;
  hallName?: string | null;
  bookingId?: string | null;
  customerName?: string | null;
  totalPkr: number | string;
  status: string;
  note?: string | null;
  lines: TaqreebPosSaleLine[];
  paymentId?: string | null;
  kitchenTicket?: TaqreebKitchenTicket | null;
  createdAt?: string | null;
};

export type TaqreebKitchenTicketStatus = "queued" | "preparing" | "ready" | "served";

export type TaqreebKitchenTicket = {
  id: string;
  hallId: string;
  hallName?: string | null;
  bookingId?: string | null;
  saleId?: string | null;
  title: string;
  notes?: string | null;
  status: TaqreebKitchenTicketStatus | string;
  items: Array<{ label: string; qty: number }>;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export async function fetchTaqreebPosItems(branchId?: string | null): Promise<TaqreebPosItem[]> {
  return asArray(
    await getJson(`/v1/taqreeb/pos/items${qs({ branchId: branchId ?? undefined })}`, "Failed to load POS items"),
  );
}

export async function createTaqreebPosItemApi(body: {
  name: string;
  category?: string;
  pricePkr?: number;
  kitchenFlag?: boolean;
  active?: boolean;
  sortOrder?: number;
  branchId?: string | null;
}): Promise<TaqreebPosItem> {
  return (await postJson("/v1/taqreeb/pos/items", body, "Failed to create POS item")) as TaqreebPosItem;
}

export async function updateTaqreebPosItemApi(
  id: string,
  body: Partial<{
    name: string;
    category: string;
    pricePkr: number;
    kitchenFlag: boolean;
    active: boolean;
    sortOrder: number;
  }>,
): Promise<TaqreebPosItem> {
  return (await patchJson(`/v1/taqreeb/pos/items/${id}`, body, "Failed to update POS item")) as TaqreebPosItem;
}

export async function fetchTaqreebPosSales(opts?: {
  hallId?: string;
  bookingId?: string;
  branchId?: string | null;
}): Promise<TaqreebPosSale[]> {
  return asArray(
    await getJson(
      `/v1/taqreeb/pos/sales${qs({
        hallId: opts?.hallId,
        bookingId: opts?.bookingId,
        branchId: opts?.branchId ?? undefined,
      })}`,
      "Failed to load POS sales",
    ),
  );
}

export async function createTaqreebPosSaleApi(body: {
  hallId: string;
  bookingId?: string | null;
  customerName?: string | null;
  note?: string | null;
  branchId?: string | null;
  recordPayment?: boolean;
  sendToKitchen?: boolean;
  paymentMethod?: "cash" | "bank" | "card" | "other";
  cashReceivedPkr?: number | null;
  lines: Array<{
    itemId?: string | null;
    label: string;
    qty: number;
    unitPricePkr: number;
    kitchenFlag?: boolean;
  }>;
}): Promise<TaqreebPosSale> {
  return (await postJson("/v1/taqreeb/pos/sales", body, "Failed to create POS sale")) as TaqreebPosSale;
}

export async function fetchTaqreebKitchenTickets(opts?: {
  hallId?: string;
  status?: string;
  from?: string;
  to?: string;
  branchId?: string | null;
}): Promise<TaqreebKitchenTicket[]> {
  return asArray(
    await getJson(
      `/v1/taqreeb/kitchen/tickets${qs({
        hallId: opts?.hallId,
        status: opts?.status,
        from: opts?.from,
        to: opts?.to,
        branchId: opts?.branchId ?? undefined,
      })}`,
      "Failed to load kitchen tickets",
    ),
  );
}

export async function createTaqreebKitchenTicketApi(body: {
  hallId: string;
  bookingId?: string | null;
  saleId?: string | null;
  title: string;
  notes?: string | null;
  branchId?: string | null;
  items: Array<{ label: string; qty: number }>;
}): Promise<TaqreebKitchenTicket> {
  return (await postJson(
    "/v1/taqreeb/kitchen/tickets",
    body,
    "Failed to create kitchen ticket",
  )) as TaqreebKitchenTicket;
}

export async function updateTaqreebKitchenTicketApi(
  id: string,
  body: { status?: TaqreebKitchenTicketStatus; notes?: string | null },
): Promise<TaqreebKitchenTicket> {
  return (await patchJson(
    `/v1/taqreeb/kitchen/tickets/${id}`,
    body,
    "Failed to update kitchen ticket",
  )) as TaqreebKitchenTicket;
}