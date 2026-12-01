import { useMutation, useQuery } from "@tanstack/react-query";
import { taqreebPaymentStatuses } from "@platform/contracts";
import { useState } from "react";
import {
  createTaqreebExpenseApi,
  createTaqreebInvoiceApi,
  createTaqreebPaymentApi,
  fetchTaqreebBookings,
  fetchTaqreebCashflowReport,
  fetchTaqreebExpenses,
  fetchTaqreebInvoices,
  fetchTaqreebPayments,
  fetchTaqreebProfitReport,
  formatPkr,
  updateTaqreebExpenseApi,
  updateTaqreebPaymentApi,
  type TaqreebBooking,
  type TaqreebExpense,
  type TaqreebInvoice,
  type TaqreebPayment,
} from "../api/client";
import { useInvalidateTaqreeb, useTaqreebAccess } from "../hooks/useTaqreeb";
import {
  TaqBadge,
  TaqBarChart,
  TaqButton,
  TaqField,
  TaqInput,
  TaqKpi,
  TaqNotice,
  TaqPageShell,
  TaqPanel,
  TaqSelect,
  TaqTable,
  TaqTabs,
} from "../ui/TaqUi";

type FinTab = "payments" | "expenses" | "invoices" | "summary";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function printTaqreebInvoice(inv: TaqreebInvoice, booking?: TaqreebBooking | null): void {
  const bookingLabel = booking?.title ?? inv.bookingId;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Invoice ${escapeHtml(inv.invoiceNo)}</title>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=Figtree:wght@400;600&display=swap');
      body{font-family:Figtree,Segoe UI,sans-serif;margin:0;padding:28px;color:#1a2822;background:#faf8f4}
      .brand{border-bottom:3px solid #c6a15b;padding-bottom:14px;margin-bottom:22px}
      .brand h1{margin:0;font-family:'Cormorant Garamond',serif;font-size:28px;color:#0b3d2e}
      .brand p{margin:6px 0 0;font-size:12px;color:#5c6b64}
      table{width:100%;border-collapse:collapse;font-size:13px;margin-top:16px}
      th,td{border:1px solid #e8d4a8;padding:10px;text-align:left}
      th{background:#f0ebe3;color:#0b3d2e}
      .total{font-size:20px;color:#0b3d2e;font-weight:700}
    </style></head><body>
    <div class="brand"><h1>Taqreeb Hall</h1><p>Branded invoice</p></div>
    <p><strong>Invoice #</strong> ${escapeHtml(inv.invoiceNo)}</p>
    <p><strong>Booking</strong> ${escapeHtml(bookingLabel)}</p>
    <table>
      <tr><th>Description</th><th>PKR</th></tr>
      <tr><td>Hall booking — ${escapeHtml(bookingLabel)}</td><td>${escapeHtml(String(inv.totalPkr))}</td></tr>
      <tr><th>Paid</th><td>${escapeHtml(String(inv.paidPkr))}</td></tr>
      <tr><th>Balance</th><td class="total">${escapeHtml(String(Number(inv.totalPkr) - Number(inv.paidPkr)))}</td></tr>
    </table>
    ${inv.note ? `<p style="margin-top:16px;font-size:12px;color:#5c6b64">${escapeHtml(inv.note)}</p>` : ""}
    <script>window.onload=function(){window.print()}<\/script>
    </body></html>`;
  const w = window.open("", "_blank", "noopener,noreferrer,width=720,height=900");
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
}

export function TaqreebFinancePage(): JSX.Element {
  const { branchId, canManage } = useTaqreebAccess();
  const invalidate = useInvalidateTaqreeb();
  const [tab, setTab] = useState<FinTab>("summary");
  const [filterBooking, setFilterBooking] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [expenseCategory, setExpenseCategory] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [invoiceBooking, setInvoiceBooking] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(null);
  const [payEditAmount, setPayEditAmount] = useState("");
  const [payEditStatus, setPayEditStatus] = useState("paid");
  const [payEditNote, setPayEditNote] = useState("");
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [expEditCategory, setExpEditCategory] = useState("");
  const [expEditAmount, setExpEditAmount] = useState("");
  const [expEditNote, setExpEditNote] = useState("");

  const bookingsQuery = useQuery({
    queryKey: ["taqreeb", "bookings", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebBookings({ branchId }),
  });
  const paymentsQuery = useQuery({
    queryKey: ["taqreeb", "payments", filterBooking],
    queryFn: () => fetchTaqreebPayments(filterBooking || undefined),
  });
  const expensesQuery = useQuery({
    queryKey: ["taqreeb", "expenses", branchId, filterBooking],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebExpenses({ branchId, bookingId: filterBooking || undefined }),
  });
  const invoicesQuery = useQuery({
    queryKey: ["taqreeb", "invoices", filterBooking],
    queryFn: () => fetchTaqreebInvoices(filterBooking || undefined),
  });
  const profitQuery = useQuery({
    queryKey: ["taqreeb", "reports", "profit", "finance"],
    queryFn: () => fetchTaqreebProfitReport(),
  });
  const cashflowQuery = useQuery({
    queryKey: ["taqreeb", "reports", "cashflow", "finance"],
    queryFn: () => fetchTaqreebCashflowReport(),
  });

  const payMutation = useMutation({
    mutationFn: () =>
      createTaqreebPaymentApi({
        bookingId,
        amountPkr: Math.max(1, Number(payAmount) || 0),
        method: payMethod as "cash" | "bank" | "card" | "other",
        status: "paid",
      }),
    onSuccess: () => {
      invalidate(["payments", "dashboard"]);
      setPayAmount("");
      setNotice("Payment recorded");
    },
  });

  const expenseMutation = useMutation({
    mutationFn: () =>
      createTaqreebExpenseApi({
        branchId,
        bookingId: bookingId || null,
        category: expenseCategory.trim(),
        amountPkr: Math.max(1, Number(expenseAmount) || 0),
      }),
    onSuccess: () => {
      invalidate(["expenses", "dashboard"]);
      setExpenseAmount("");
      setNotice("Expense saved");
    },
  });

  const payUpdateMutation = useMutation({
    mutationFn: () =>
      updateTaqreebPaymentApi(editingPaymentId!, {
        amountPkr: Math.max(1, Number(payEditAmount) || 0),
        status: payEditStatus as (typeof taqreebPaymentStatuses)[number],
        note: payEditNote.trim() || null,
      }),
    onSuccess: () => {
      invalidate(["payments", "dashboard"]);
      setEditingPaymentId(null);
      setNotice("Payment updated");
    },
  });

  const expenseUpdateMutation = useMutation({
    mutationFn: () =>
      updateTaqreebExpenseApi(editingExpenseId!, {
        category: expEditCategory.trim(),
        amountPkr: Math.max(1, Number(expEditAmount) || 0),
        note: expEditNote.trim() || null,
      }),
    onSuccess: () => {
      invalidate(["expenses", "dashboard"]);
      setEditingExpenseId(null);
      setNotice("Expense updated");
    },
  });

  const invoiceMutation = useMutation({
    mutationFn: () => createTaqreebInvoiceApi({ bookingId: invoiceBooking }),
    onSuccess: () => {
      invalidate(["invoices"]);
      setNotice("Invoice created");
    },
  });

  const bookings = bookingsQuery.data ?? [];
  const bookingById = new Map(bookings.map((b) => [b.id, b]));
  const profit = profitQuery.data ?? {};
  const cashflow = cashflowQuery.data ?? {};
  const summaryBars = [
    { label: "Revenue", value: Number(profit.revenuePkr ?? 0) },
    { label: "Expenses", value: Number(profit.expensesPkr ?? 0) },
    { label: "Profit", value: Number(profit.profitPkr ?? 0) },
    { label: "Inflow", value: Number(cashflow.inflowPkr ?? 0) },
    { label: "Outflow", value: Number(cashflow.outflowPkr ?? 0) },
    { label: "Net cash", value: Number(cashflow.netPkr ?? 0) },
  ];

  function loadPaymentEdit(p: TaqreebPayment): void {
    setEditingPaymentId(p.id);
    setPayEditAmount(String(Number(p.amountPkr) || 0));
    setPayEditStatus(p.status);
    setPayEditNote(p.note ?? "");
  }

  function loadExpenseEdit(e: TaqreebExpense): void {
    setEditingExpenseId(e.id);
    setExpEditCategory(e.category);
    setExpEditAmount(String(Number(e.amountPkr) || 0));
    setExpEditNote(e.note ?? "");
  }

  const tabs: { id: FinTab; label: string }[] = [
    { id: "summary", label: "Summary" },
    { id: "payments", label: "Payments" },
    { id: "expenses", label: "Expenses" },
    { id: "invoices", label: "Invoices" },
  ];

  return (
    <TaqPageShell
      title="Finance"
      subtitle="Payments, expenses, invoices, and cashflow — filter by booking when needed."
      error={paymentsQuery.error instanceof Error ? paymentsQuery.error.message : null}
    >
      {notice ? <TaqNotice>{notice}</TaqNotice> : null}

      <TaqTabs tabs={tabs} active={tab} onChange={setTab} />

      <TaqField label="Filter by booking">
        <TaqSelect value={filterBooking} onChange={(e) => setFilterBooking(e.target.value)} style={{ maxWidth: "20rem" }}>
          <option value="">All bookings</option>
          {bookings.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </TaqSelect>
      </TaqField>

      {tab === "summary" ? (
        <>
          <div className="taq-grid-kpi" style={{ display: "grid", gap: "0.75rem" }}>
            <TaqKpi label="Profit" value={profit.profitPkr != null ? formatPkr(profit.profitPkr as number | string) : "—"} />
            <TaqKpi label="Revenue" value={profit.revenuePkr != null ? formatPkr(profit.revenuePkr as number | string) : "—"} />
            <TaqKpi label="Cash inflow" value={cashflow.inflowPkr != null ? formatPkr(cashflow.inflowPkr as number | string) : "—"} />
            <TaqKpi label="Net cash" value={cashflow.netPkr != null ? formatPkr(cashflow.netPkr as number | string) : "—"} />
          </div>
          <TaqPanel title="Summary chart">
            <TaqBarChart
              title="Profit & cashflow"
              items={summaryBars.map((r) => ({ label: r.label, count: r.value }))}
              labelKey="label"
              valueKey="count"
              formatValue={(n) => formatPkr(n)}
            />
          </TaqPanel>
        </>
      ) : null}

      {tab === "payments" ? (
        <>
          {canManage && editingPaymentId ? (
            <TaqPanel title="Edit payment">
              <div className="taq-grid-2">
                <TaqField label="Amount PKR">
                  <TaqInput type="number" min={1} value={payEditAmount} onChange={(e) => setPayEditAmount(e.target.value)} />
                </TaqField>
                <TaqField label="Status">
                  <TaqSelect value={payEditStatus} onChange={(e) => setPayEditStatus(e.target.value)}>
                    {taqreebPaymentStatuses.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </TaqSelect>
                </TaqField>
                <TaqField label="Note">
                  <TaqInput value={payEditNote} onChange={(e) => setPayEditNote(e.target.value)} />
                </TaqField>
              </div>
              <div style={{ marginTop: "0.75rem", display: "flex", gap: "0.5rem" }}>
                <TaqButton disabled={!payEditAmount || payUpdateMutation.isPending} onClick={() => payUpdateMutation.mutate()}>
                  Save
                </TaqButton>
                <TaqButton variant="secondary" onClick={() => setEditingPaymentId(null)}>
                  Cancel
                </TaqButton>
              </div>
            </TaqPanel>
          ) : null}
          {canManage ? (
            <TaqPanel title="Record payment">
              <div className="taq-grid-2">
                <TaqField label="Booking">
                  <TaqSelect value={bookingId} onChange={(e) => setBookingId(e.target.value)}>
                    <option value="">Select booking</option>
                    {bookings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                      </option>
                    ))}
                  </TaqSelect>
                </TaqField>
                <TaqField label="Amount PKR">
                  <TaqInput type="number" min={1} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
                </TaqField>
                <TaqField label="Method">
                  <TaqSelect value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                    <option value="cash">Cash</option>
                    <option value="bank">Bank</option>
                    <option value="card">Card</option>
                    <option value="other">Other</option>
                  </TaqSelect>
                </TaqField>
              </div>
              <TaqButton style={{ marginTop: "0.75rem" }} disabled={!bookingId || !payAmount || payMutation.isPending} onClick={() => payMutation.mutate()}>
                Save payment
              </TaqButton>
            </TaqPanel>
          ) : null}
          <TaqPanel title="Payments">
            <TaqTable
              loading={paymentsQuery.isLoading}
              empty="No payments"
              rowKey={(r) => r.id}
              rows={paymentsQuery.data ?? []}
              columns={[
                { key: "bookingId", header: "Booking", render: (r) => bookingById.get(r.bookingId)?.title ?? r.bookingId.slice(0, 8) },
                { key: "amountPkr", header: "Amount", render: (r) => formatPkr(r.amountPkr) },
                { key: "method", header: "Method" },
                { key: "status", header: "Status", render: (r) => <TaqBadge status={r.status} /> },
                {
                  key: "edit",
                  header: "",
                  render: (r) =>
                    canManage ? (
                      <TaqButton variant="secondary" className="text-xs" onClick={() => loadPaymentEdit(r)}>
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

      {tab === "expenses" ? (
        <>
          {canManage && editingExpenseId ? (
            <TaqPanel title="Edit expense">
              <div className="taq-grid-2">
                <TaqField label="Category">
                  <TaqInput value={expEditCategory} onChange={(e) => setExpEditCategory(e.target.value)} />
                </TaqField>
                <TaqField label="Amount PKR">
                  <TaqInput type="number" min={1} value={expEditAmount} onChange={(e) => setExpEditAmount(e.target.value)} />
                </TaqField>
                <TaqField label="Note">
                  <TaqInput value={expEditNote} onChange={(e) => setExpEditNote(e.target.value)} />
                </TaqField>
              </div>
              <div style={{ marginTop: "0.75rem", display: "flex", gap: "0.5rem" }}>
                <TaqButton
                  disabled={!expEditCategory.trim() || !expEditAmount || expenseUpdateMutation.isPending}
                  onClick={() => expenseUpdateMutation.mutate()}
                >
                  Save
                </TaqButton>
                <TaqButton variant="secondary" onClick={() => setEditingExpenseId(null)}>
                  Cancel
                </TaqButton>
              </div>
            </TaqPanel>
          ) : null}
          {canManage ? (
            <TaqPanel title="Add expense">
              <div className="taq-grid-2">
                <TaqField label="Category">
                  <TaqInput value={expenseCategory} onChange={(e) => setExpenseCategory(e.target.value)} />
                </TaqField>
                <TaqField label="Amount PKR">
                  <TaqInput type="number" min={1} value={expenseAmount} onChange={(e) => setExpenseAmount(e.target.value)} />
                </TaqField>
              </div>
              <TaqButton style={{ marginTop: "0.75rem" }} disabled={!expenseCategory.trim() || !expenseAmount || expenseMutation.isPending} onClick={() => expenseMutation.mutate()}>
                Save expense
              </TaqButton>
            </TaqPanel>
          ) : null}
          <TaqPanel title="Expenses">
            <TaqTable
              loading={expensesQuery.isLoading}
              empty="No expenses"
              rowKey={(r) => r.id}
              rows={expensesQuery.data ?? []}
              columns={[
                { key: "category", header: "Category" },
                { key: "amountPkr", header: "Amount", render: (r) => formatPkr(r.amountPkr) },
                { key: "expenseDate", header: "Date" },
                { key: "note", header: "Note", render: (r) => r.note ?? "—" },
                {
                  key: "edit",
                  header: "",
                  render: (r) =>
                    canManage ? (
                      <TaqButton variant="secondary" className="text-xs" onClick={() => loadExpenseEdit(r)}>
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

      {tab === "invoices" ? (
        <>
          {canManage ? (
            <TaqPanel title="Generate invoice">
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "flex-end" }}>
                <TaqField label="Booking">
                  <TaqSelect value={invoiceBooking} onChange={(e) => setInvoiceBooking(e.target.value)} style={{ minWidth: "14rem" }}>
                    <option value="">Select booking</option>
                    {bookings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                      </option>
                    ))}
                  </TaqSelect>
                </TaqField>
                <TaqButton disabled={!invoiceBooking || invoiceMutation.isPending} onClick={() => invoiceMutation.mutate()}>
                  Create invoice
                </TaqButton>
              </div>
            </TaqPanel>
          ) : null}
          <TaqPanel title="Invoices">
            <TaqTable
              loading={invoicesQuery.isLoading}
              empty="No invoices"
              rowKey={(r) => r.id}
              rows={invoicesQuery.data ?? []}
              columns={[
                { key: "invoiceNo", header: "Invoice #" },
                { key: "totalPkr", header: "Total", render: (r) => formatPkr(r.totalPkr) },
                { key: "paidPkr", header: "Paid", render: (r) => formatPkr(r.paidPkr) },
                {
                  key: "print",
                  header: "",
                  render: (r) => (
                    <TaqButton variant="secondary" className="text-xs" onClick={() => printTaqreebInvoice(r, bookingById.get(r.bookingId))}>
                      Print
                    </TaqButton>
                  ),
                },
              ]}
            />
          </TaqPanel>
        </>
      ) : null}
    </TaqPageShell>
  );
}