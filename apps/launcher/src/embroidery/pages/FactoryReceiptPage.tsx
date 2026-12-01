import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  fetchEmbroideryDeliveries,
  fetchEmbroideryDesigns,
  fetchEmbroideryJobs,
  fetchEmbroideryOrders,
} from "../api/embroidery";
import { useEmbroideryAccess } from "../hooks/useEmbroidery";
import { EmbButton, EmbField, EmbPageShell, EmbPanel, EmbSelect } from "../ui/EmbUi";

/** Printable factory challan / delivery receipt — embroidery only (no POS/ice-cream). */
export function FactoryReceiptPage(): JSX.Element {
  const { branchId, branch } = useEmbroideryAccess();
  const branchName = branch?.name ?? "";
  const [jobId, setJobId] = useState("");
  const [deliveryId, setDeliveryId] = useState("");

  const jobsQuery = useQuery({
    queryKey: ["embroidery", "jobs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryJobs(branchId),
  });
  const deliveriesQuery = useQuery({
    queryKey: ["embroidery", "deliveries", jobId || "all"],
    queryFn: () => fetchEmbroideryDeliveries(jobId || undefined),
  });
  const designsQuery = useQuery({
    queryKey: ["embroidery", "designs", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryDesigns(branchId),
  });
  const ordersQuery = useQuery({
    queryKey: ["embroidery", "orders", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchEmbroideryOrders(branchId),
  });

  const job = useMemo(
    () => (jobsQuery.data ?? []).find((j) => j.id === jobId) ?? null,
    [jobsQuery.data, jobId],
  );
  const delivery = useMemo(
    () => (deliveriesQuery.data ?? []).find((d) => d.id === deliveryId) ?? null,
    [deliveriesQuery.data, deliveryId],
  );
  const design = useMemo(() => {
    if (!job?.designId) return null;
    return (designsQuery.data ?? []).find((d) => d.id === job.designId) ?? null;
  }, [designsQuery.data, job]);
  const order = useMemo(() => {
    if (!job?.customerOrderId) return null;
    return (ordersQuery.data ?? []).find((o) => o.id === job.customerOrderId) ?? null;
  }, [ordersQuery.data, job]);

  const printedAt = new Date().toLocaleString();

  function printReceipt(): void {
    window.print();
  }

  return (
    <EmbPageShell
      title="Factory receipt"
      subtitle="Printable challan / delivery receipt for embroidery jobs — factory only."
      error={jobsQuery.error instanceof Error ? jobsQuery.error.message : null}
      actions={
        <EmbButton type="button" onClick={printReceipt} disabled={!job}>
          Print receipt
        </EmbButton>
      }
    >
      <EmbPanel title="Select job">
        <div className="grid gap-3 sm:grid-cols-2">
          <EmbField label="Job">
            <EmbSelect
              value={jobId}
              onChange={(e) => {
                setJobId(e.target.value);
                setDeliveryId("");
              }}
            >
              <option value="">Select job…</option>
              {(jobsQuery.data ?? []).map((j) => (
                <option key={j.id} value={j.id}>
                  {j.jobNumber} · {j.stage}
                </option>
              ))}
            </EmbSelect>
          </EmbField>
          <EmbField label="Delivery (optional)">
            <EmbSelect
              value={deliveryId}
              onChange={(e) => setDeliveryId(e.target.value)}
              disabled={!jobId}
            >
              <option value="">Latest / none</option>
              {(deliveriesQuery.data ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {(d.challanNumber || d.id.slice(0, 8)) +
                    ` · qty ${d.deliveredQty}` +
                    (d.invoiceRef ? ` · ${d.invoiceRef}` : "")}
                </option>
              ))}
            </EmbSelect>
          </EmbField>
        </div>
      </EmbPanel>

      {job ? (
        <div
          id="factory-receipt-print"
          className="rounded-xl border border-slate-300 bg-white p-6 text-slate-900 shadow-sm print:border-0 print:shadow-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-700">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-teal-700 dark:text-teal-300">
                Factory receipt
              </div>
              <h2 className="mt-1 text-2xl font-extrabold">Embroidery Factory</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Branch: {branchName || "—"} · Printed {printedAt}
              </p>
            </div>
            <div className="text-right text-sm">
              <div className="font-semibold">Job {job.jobNumber}</div>
              <div className="text-slate-600 dark:text-slate-400">Stage: {job.stage}</div>
              {delivery?.challanNumber ? (
                <div className="mt-1 font-semibold text-teal-700 dark:text-teal-300">
                  Challan {delivery.challanNumber}
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Customer / order
              </div>
              <div className="mt-1 text-sm font-semibold">
                {order?.customerId ? `Customer ${order.customerId.slice(0, 8)}…` : "Walk-in / floor job"}
              </div>
              {order?.orderNumber ? (
                <div className="text-sm text-slate-600 dark:text-slate-400">
                  Order {order.orderNumber}
                </div>
              ) : null}
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Design
              </div>
              <div className="mt-1 text-sm font-semibold">
                {design?.name || design?.code || "—"}
              </div>
              {design?.stitchCount != null ? (
                <div className="text-sm text-slate-600 dark:text-slate-400">
                  Stitches: {design.stitchCount.toLocaleString()}
                </div>
              ) : null}
            </div>
          </div>

          <table className="mt-6 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-500 dark:border-slate-700">
                <th className="py-2 pr-2">Item</th>
                <th className="py-2 pr-2">Qty</th>
                <th className="py-2 pr-2">Amount (PKR)</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-100 dark:border-slate-800">
                <td className="py-2 pr-2 font-medium">
                  Embroidery job {job.jobNumber}
                  {design?.name ? ` — ${design.name}` : ""}
                </td>
                <td className="py-2 pr-2">
                  {delivery?.deliveredQty ??
                    (job.lines?.reduce((sum, line) => sum + (line.quantity || 0), 0) || "—")}
                </td>
                <td className="py-2 pr-2">
                  {(
                    delivery?.invoiceAmountPkr ??
                    job.invoiceAmountPkr ??
                    0
                  ).toLocaleString()}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="mt-4 flex flex-wrap justify-between gap-4 text-sm">
            <div className="text-slate-600 dark:text-slate-400">
              {delivery?.invoiceRef ? `Invoice ref: ${delivery.invoiceRef}` : "No invoice ref"}
              {delivery?.notes ? ` · ${delivery.notes}` : ""}
              {job.notes ? ` · Job notes: ${job.notes}` : ""}
            </div>
            <div className="text-right font-extrabold">
              Total PKR{" "}
              {(
                delivery?.invoiceAmountPkr ??
                job.invoiceAmountPkr ??
                0
              ).toLocaleString()}
            </div>
          </div>

          <div className="mt-8 grid gap-8 sm:grid-cols-2 print:mt-12">
            <div className="border-t border-slate-300 pt-2 text-xs text-slate-500 dark:border-slate-600">
              Prepared by / Digitizer
            </div>
            <div className="border-t border-slate-300 pt-2 text-xs text-slate-500 dark:border-slate-600">
              Received by / Customer
            </div>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-500">Select a job to preview the factory receipt.</p>
      )}

      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #factory-receipt-print, #factory-receipt-print * { visibility: visible !important; }
          #factory-receipt-print {
            position: absolute; left: 0; top: 0; width: 100%;
            border: none !important; box-shadow: none !important;
          }
        }
      `}</style>
    </EmbPageShell>
  );
}
