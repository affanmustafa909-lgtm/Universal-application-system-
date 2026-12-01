import { useMutation, useQuery } from "@tanstack/react-query";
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
  type TaqreebBooking,
  type TaqreebInvoice,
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
  EmbKpiCard,
  EmbStatusBadge,
} from "../../embroidery/ui/EmbUi";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function printTaqreebInvoice(inv: TaqreebInvoice, booking?: TaqreebBooking | null): void {
  const bookingLabel = booking?.title ?? inv.bookingId;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Invoice ${escapeHtml(inv.invoiceNo)}</title>
    <style>
      body{font-family:Segoe UI,Arial,sans-serif;margin:0;padding:24px;color:#0f172a}
      .brand{border-bottom:3px solid #0d9488;padding-bottom:12px;margin-bottom:20px}
      .brand h1{margin:0;font-size:22px;color:#0d9488}
      .brand p{margin:4px 0 0;font-size:12px;color:#64748b}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px}
      .box{border:1px solid #e2e8f0;border-radius:8px;padding:12px}
      .label{font-size:10px;text-transform:uppercase;color:#64748b}
      .val{font-size:16px;font-weight:600;margin-top:4px}
      table{width:100%;border-collapse:collapse;font-size:13px}
      th,td{border:1px solid #e2e8f0;padding:8px;text-align:left}
      th{background:#f8fafc}
      .total{font-size:18px;color:#0d9488;font-weight:700}
    </style></head><body>
    <div class="brand"><h1>Taqreeb Hall</h1><p>Invoice</p></div>
    <div class="grid">
      <div class="box"><div class="label">Invoice #</div><div class="val">${escapeHtml(inv.invoiceNo)}</div></div>
      <div class="box"><div class="label">Booking</div><div class="val">${escapeHtml(bookingLabel)}</div></div>
    </div>
    <table>
      <tr><th>Description</th><th>Amount (PKR)</th></tr>
      <tr><td>Hall booking — ${escapeHtml(bookingLabel)}</td><td>${escapeHtml(String(inv.totalPkr))}</td></tr>
      <tr><th>Paid to date</th><td>${escapeHtml(String(inv.paidPkr))}</td></tr>
      <tr><th>Balance</th><td class="total">${escapeHtml(String(Number(inv.totalPkr) - Number(inv.paidPkr)))}</td></tr>
    </table>
    ${inv.note ? `<p style="margin-top:16px;font-size:12px;color:#64748b">${escapeHtml(inv.note)}</p>` : ""}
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
  const [bookingId, setBookingId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [expenseCategory, setExpenseCategory] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [invoiceBooking, setInvoiceBooking] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const bookingsQuery = useQuery({
    queryKey: ["taqreeb", "bookings", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebBookings({ branchId }),
  });
  const paymentsQuery = useQuery({
    queryKey: ["taqreeb", "payments"],
    queryFn: () => fetchTaqreebPayments(),
  });
  const expensesQuery = useQuery({
    queryKey: ["taqreeb", "expenses", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebExpenses({ branchId }),
  });
  const invoicesQuery = useQuery({
    queryKey: ["taqreeb", "invoices"],
    queryFn: () => fetchTaqreebInvoices(),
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

  const invoiceMutation = useMutation({
    mutationFn: () => createTaqreebInvoiceApi({ bookingId: invoiceBooking }),
    onSuccess: () => {
      invalidate(["invoices"]);
      setNotice("Invoice created");
    },
  });

  const bookings = bookingsQuery.data ?? [];
  const bookingById = new Map(bookings.map((b) => [b.id, b]));
  const profit = profitQuery.data;
  const cashflow = cashflowQuery.data;

  return (
    <EmbPageShell
      title="Finance"
      subtitle="Payments, expenses, and invoices per booking."
      error={paymentsQuery.error instanceof Error ? paymentsQuery.error.message : null}
    >
      {notice ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </div>
      ) : null}

      <EmbPanel title="Summary">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <EmbKpiCard
            label="Profit"
            value={profit?.profitPkr != null ? formatPkr(profit.profitPkr as number | string) : "—"}
          />
          <EmbKpiCard
            label="Revenue"
            value={profit?.revenuePkr != null ? formatPkr(profit.revenuePkr as number | string) : "—"}
          />
          <EmbKpiCard
            label="Cash inflow"
            value={cashflow?.inflowPkr != null ? formatPkr(cashflow.inflowPkr as number | string) : "—"}
          />
          <EmbKpiCard
            label="Net cash"
            value={cashflow?.netPkr != null ? formatPkr(cashflow.netPkr as number | string) : "—"}
          />
        </div>
      </EmbPanel>

      {canManage ? (
        <EmbPanel title="Record payment">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <EmbField label="Booking">
              <EmbSelect value={bookingId} onChange={(e) => setBookingId(e.target.value)}>
                <option value="">Select booking</option>
                {bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </EmbSelect>
            </EmbField>
            <EmbField label="Amount PKR">
              <EmbInput type="number" min={1} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            </EmbField>
            <EmbField label="Method">
              <EmbSelect value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                <option value="cash">Cash</option>
                <option value="bank">Bank</option>
                <option value="card">Card</option>
                <option value="other">Other</option>
              </EmbSelect>
            </EmbField>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <EmbButton disabled={!bookingId || !payAmount || payMutation.isPending} onClick={() => payMutation.mutate()}>
              Save payment
            </EmbButton>
          </div>
        </EmbPanel>
      ) : null}

      {canManage ? (
        <EmbPanel title="Add expense">
          <div className="grid gap-3 sm:grid-cols-3">
            <EmbField label="Category">
              <EmbInput value={expenseCategory} onChange={(e) => setExpenseCategory(e.target.value)} />
            </EmbField>
            <EmbField label="Amount PKR">
              <EmbInput type="number" min={1} value={expenseAmount} onChange={(e) => setExpenseAmount(e.target.value)} />
            </EmbField>
          </div>
          <div className="mt-3">
            <EmbButton
              disabled={!expenseCategory.trim() || !expenseAmount || expenseMutation.isPending}
              onClick={() => expenseMutation.mutate()}
            >
              Save expense
            </EmbButton>
          </div>
        </EmbPanel>
      ) : null}

      {canManage ? (
        <EmbPanel title="Generate invoice">
          <div className="flex flex-wrap items-end gap-3">
            <EmbField label="Booking">
              <EmbSelect value={invoiceBooking} onChange={(e) => setInvoiceBooking(e.target.value)} className="min-w-[14rem]">
                <option value="">Select booking</option>
                {bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </EmbSelect>
            </EmbField>
            <EmbButton disabled={!invoiceBooking || invoiceMutation.isPending} onClick={() => invoiceMutation.mutate()}>
              Create invoice
            </EmbButton>
          </div>
        </EmbPanel>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <EmbPanel title="Payments">
          <EmbDataTable
            loading={paymentsQuery.isLoading}
            empty="No payments"
            rowKey={(r) => r.id}
            rows={paymentsQuery.data ?? []}
            columns={[
              { key: "bookingId", header: "Booking", render: (r) => r.bookingId.slice(0, 8) },
              { key: "amountPkr", header: "Amount", render: (r) => formatPkr(r.amountPkr) },
              { key: "method", header: "Method" },
              { key: "status", header: "Status", render: (r) => <EmbStatusBadge status={r.status} /> },
            ]}
          />
        </EmbPanel>
        <EmbPanel title="Expenses">
          <EmbDataTable
            loading={expensesQuery.isLoading}
            empty="No expenses"
            rowKey={(r) => r.id}
            rows={expensesQuery.data ?? []}
            columns={[
              { key: "category", header: "Category" },
              { key: "amountPkr", header: "Amount", render: (r) => formatPkr(r.amountPkr) },
              { key: "expenseDate", header: "Date" },
            ]}
          />
        </EmbPanel>
      </div>

      <EmbPanel title="Invoices">
        <EmbDataTable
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
                <EmbButton variant="secondary" className="text-xs" onClick={() => printTaqreebInvoice(r, bookingById.get(r.bookingId))}>
                  Print
                </EmbButton>
              ),
            },
          ]}
        />
      </EmbPanel>
    </EmbPageShell>
  );
}