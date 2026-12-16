import { Button } from "@platform/ui";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_VALUES,
  type BillPayment,
  type PaymentMethod,
} from "@platform/contracts";
import { useEffect, useMemo, useState } from "react";
import {
  PKR_CASH_DENOMINATIONS,
  emptyDenominationQty,
  parseDenominationQty,
  rowTotalForDenomination,
  sumDenominationCash,
} from "../lib/cashDenominations";
import {
  balanceDue,
  computeCheckoutTotals,
  isPartialPayment,
  paymentSummary,
  paymentsShortfallMessage,
  taxPctForPayments,
} from "../lib/posCheckout";
import { loadPosSettings, POS_SETTINGS_CHANGED_EVENT, isTaxEnabledForOrderMode } from "../lib/posSettings";
import type { PosOrderMode } from "../lib/posOrderMode";
import { usePopsStore } from "../../stores/popsStore";
import { useCurrency } from "../hooks/useCurrency";

/** Checkout labels: wallet = Online (user-facing). */
const CHECKOUT_METHOD_LABELS: Record<PaymentMethod, string> = {
  ...PAYMENT_METHOD_LABELS,
  wallet: "Online",
  bank: "Bank / Online",
};

export type CheckoutModalMode = "pay" | "hold" | "invoice";

type Props = {
  mode: CheckoutModalMode;
  /** POS order channel — used so tax can be off for specific order types. */
  orderMode?: PosOrderMode | string | null;
  title: string;
  subtotal: number;
  discount: number;
  servicePct: number;
  taxPct: number;
  total: number;
  service: number;
  tax: number;
  deliveryCharge?: number;
  isSubmitting?: boolean;
  onClose: () => void;
  onValidationError?: (message: string) => void;
  onConfirm: (payload: {
    servicePct: number;
    taxPct: number;
    payments: BillPayment[];
    status: "completed" | "held";
    /** Cash tendered when customer pays with larger note (Change Due on slip). */
    cashReceived?: number;
  }) => void;
};

export function PosCheckoutModal({
  mode,
  orderMode = null,
  title,
  subtotal,
  discount,
  servicePct: initialServicePct,
  taxPct: initialTaxPct,
  deliveryCharge = 0,
  isSubmitting = false,
  onClose,
  onValidationError,
  onConfirm,
}: Props): JSX.Element {
  const branch = usePopsStore((s) => s.branch);
  const { symbol: moneySymbol, format: formatMoneyAmount } = useCurrency();
  const [settingsTick, setSettingsTick] = useState(0);
  useEffect(() => {
    function refresh(): void {
      setSettingsTick((n) => n + 1);
    }
    window.addEventListener(POS_SETTINGS_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(POS_SETTINGS_CHANGED_EVENT, refresh);
  }, []);

  // Settings page is the source of truth for POS tax — do not overlay Accounting API rates.
  const posSettings = useMemo(
    () => loadPosSettings(branch?.code),
    [branch?.code, settingsTick],
  );
  const [taxPctInput, setTaxPctInput] = useState(initialTaxPct);
  const [payments, setPayments] = useState<BillPayment[]>([
    { method: "cash", amount: 0 },
  ]);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [allowPartial, setAllowPartial] = useState(false);
  const [showDenominations, setShowDenominations] = useState(false);
  const [denomQty, setDenomQty] = useState<Record<number, string>>(() => emptyDenominationQty());

  // Keep checkout tax in sync with Settings whenever they change.
  useEffect(() => {
    if (!posSettings.taxEnabled) {
      setTaxPctInput(0);
      return;
    }
    if (posSettings.taxByPaymentMethod) return;
    setTaxPctInput(posSettings.taxPct > 0 ? posSettings.taxPct : initialTaxPct);
  }, [posSettings, initialTaxPct]);

  const effectiveTaxPct = useMemo(() => {
    if (!isTaxEnabledForOrderMode(posSettings, orderMode)) return 0;
    if (posSettings.taxByPaymentMethod) {
      return taxPctForPayments(posSettings, payments);
    }
    return taxPctInput;
  }, [posSettings, payments, taxPctInput, orderMode]);

  const liveServicePct = useMemo(() => {
    if (Number.isFinite(initialServicePct)) return Math.max(0, initialServicePct);
    return Math.max(0, posSettings.servicePct);
  }, [initialServicePct, posSettings.servicePct]);

  const totals = useMemo(
    () =>
      computeCheckoutTotals(
        [{ qty: 1, unitPrice: subtotal }],
        discount,
        liveServicePct,
        effectiveTaxPct,
        deliveryCharge,
      ),
    [subtotal, discount, liveServicePct, effectiveTaxPct, deliveryCharge],
  );

  // Keep the single auto payment row matched to live total (tax/method changes).
  // Without this, Pay posts a stale amount → server 400 "Payments do not cover bill total".
  useEffect(() => {
    if (allowPartial) return;
    setPayments((prev) => {
      if (prev.length !== 1) return prev;
      if (prev[0].amount === totals.total) return prev;
      return [{ ...prev[0], amount: totals.total }];
    });
  }, [totals.total, allowPartial]);

  useEffect(() => {
    if (posSettings.taxByPaymentMethod) {
      setTaxPctInput(effectiveTaxPct);
    }
  }, [effectiveTaxPct, posSettings.taxByPaymentMethod]);

  useEffect(() => {
    function onKey(e: KeyboardEvent): void {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const isHold = mode === "hold";
  const paid = payments.reduce((s, p) => s + p.amount, 0);
  const change = paid - totals.total;
  const due = balanceDue(totals.total, payments);
  const checkoutMode = allowPartial ? ("partial" as const) : ("full" as const);
  const shortfallMessage = !isHold
    ? paymentsShortfallMessage(payments, totals.total, checkoutMode)
    : null;
  const cashDenomTotal = sumDenominationCash(denomQty);
  const primaryMethod = payments[0]?.method ?? "cash";

  function updatePayment(index: number, patch: Partial<BillPayment>): void {
    setPaymentError(null);
    setPayments((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function addPaymentRow(): void {
    setPayments((prev) => {
      const usedMethods = new Set(prev.map((row) => row.method));
      const nextMethod = PAYMENT_METHOD_VALUES.find((method) => !usedMethods.has(method)) ?? "card";
      const paidSoFar = prev.reduce((sum, row) => sum + row.amount, 0);
      const remaining = Math.max(0, totals.total - paidSoFar);
      return [...prev, { method: nextMethod, amount: remaining }];
    });
  }

  function applyDenominationToCash(): void {
    setPayments((prev) => {
      const next = [...prev];
      const cashIndex = next.findIndex((p) => p.method === "cash");
      if (cashIndex >= 0) {
        next[cashIndex] = { ...next[cashIndex], amount: cashDenomTotal };
      } else {
        next.unshift({ method: "cash", amount: cashDenomTotal });
      }
      return next;
    });
    setPaymentError(null);
  }

  function handleConfirm(): void {
    if (isHold) {
      onConfirm({
        servicePct: liveServicePct,
        taxPct: effectiveTaxPct,
        payments: [],
        status: "held",
      });
      return;
    }

    // Full pay: keep accounting payments at bill total, but remember cash tendered for Change Due.
    let finalPayments = payments.filter((p) => p.amount > 0);
    const cashTendered = finalPayments
      .filter((p) => p.method === "cash")
      .reduce((sum, p) => sum + p.amount, 0);
    const cashReceived = cashTendered > totals.total ? cashTendered : undefined;
    if (!allowPartial && finalPayments.length === 1) {
      finalPayments = [{ ...finalPayments[0], amount: totals.total }];
    } else if (!allowPartial && cashReceived != null) {
      // Cap cash line to bill share so books stay balanced; tendered kept separately.
      finalPayments = finalPayments.map((p) =>
        p.method === "cash" ? { ...p, amount: Math.min(p.amount, totals.total) } : p,
      );
      const paidNow = finalPayments.reduce((s, p) => s + p.amount, 0);
      if (paidNow < totals.total) {
        const cashIdx = finalPayments.findIndex((p) => p.method === "cash");
        if (cashIdx >= 0) {
          finalPayments[cashIdx] = {
            ...finalPayments[cashIdx],
            amount: finalPayments[cashIdx].amount + (totals.total - paidNow),
          };
        }
      }
    }

    const err = paymentsShortfallMessage(finalPayments, totals.total, checkoutMode);
    if (err) {
      setPaymentError(err);
      onValidationError?.(err);
      return;
    }

    const partial = isPartialPayment(finalPayments, totals.total);
    setPaymentError(null);
    onConfirm({
      servicePct: liveServicePct,
      taxPct: effectiveTaxPct,
      payments: finalPayments,
      status: partial || allowPartial ? "held" : "completed",
      cashReceived,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 p-4 dark:bg-black/65"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="flex max-h-[min(90vh,100dvh)] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[var(--line)] bg-white shadow-panel dark:border-slate-700 dark:bg-slate-900"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-[var(--line)] bg-[var(--brand-cream)] px-4 py-3 dark:border-slate-800 dark:bg-transparent">
          <h2 className="text-sm font-semibold text-[var(--ink)] dark:text-white">{title}</h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            {isHold
              ? "Save this ticket as on hold — pay later from Orders."
              : "Record payment methods, denominations, or partial payment."}
          </p>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div className="block text-slate-400">
              <span className="text-[11px]">Service charge</span>
              <div className="mt-1 rounded-md border border-slate-800 bg-slate-950/60 px-2 py-1.5 text-sm text-slate-300">
                {liveServicePct}%
              </div>
            </div>
            <label className="block text-slate-400">
              Sales tax (%)
              <input
                type="number"
                min={0}
                max={30}
                value={effectiveTaxPct}
                onChange={(e) => setTaxPctInput(Number(e.target.value) || 0)}
                disabled={posSettings.taxByPaymentMethod || !posSettings.taxEnabled}
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-white disabled:opacity-60"
              />
            </label>
          </div>

          {posSettings.taxByPaymentMethod ? (
            <p className="text-[10px] text-slate-500">
              Live tax by payment (from Settings): cash {posSettings.cashTaxPct}% · card{" "}
              {posSettings.cardTaxPct}% · online {posSettings.onlineTaxPct}%
            </p>
          ) : !posSettings.taxEnabled ? (
            <p className="text-[10px] text-amber-600/90">
              Tax is OFF in Settings — not added to this bill.
            </p>
          ) : null}

          <div className="space-y-3 rounded-xl border border-[var(--line)] bg-[var(--brand-cream)] p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex min-h-[1.75rem] items-center justify-between text-sm text-slate-600 dark:text-slate-400">
              <span>Subtotal (original)</span>
              <span className="tabular-nums font-medium text-slate-900 dark:text-slate-200">
                {formatMoneyAmount(subtotal)}
              </span>
            </div>
            {discount > 0 ? (
              <div className="flex min-h-[1.75rem] items-center justify-between text-sm text-emerald-700 dark:text-emerald-400">
                <span>Discount</span>
                <span className="tabular-nums font-medium">− {formatMoneyAmount(discount)}</span>
              </div>
            ) : null}
            {discount > 0 ? (
              <div className="flex min-h-[1.75rem] items-center justify-between text-sm text-slate-600 dark:text-slate-400">
                <span>After discount</span>
                <span className="tabular-nums font-medium text-slate-900 dark:text-slate-200">
                  {formatMoneyAmount(Math.max(0, subtotal - discount))}
                </span>
              </div>
            ) : null}
            {totals.service > 0 ? (
              <div className="flex min-h-[1.75rem] items-center justify-between text-sm text-slate-600 dark:text-slate-400">
                <span>Service {liveServicePct}%</span>
                <span className="tabular-nums font-medium text-slate-900 dark:text-slate-200">
                  {formatMoneyAmount(totals.service)}
                </span>
              </div>
            ) : null}
            {posSettings.taxEnabled && totals.tax > 0 ? (
              <div className="flex min-h-[1.75rem] items-center justify-between text-sm text-slate-600 dark:text-slate-400">
                <span>
                  Tax {effectiveTaxPct}%
                  {posSettings.taxByPaymentMethod ? " · live" : ""}
                </span>
                <span className="tabular-nums font-medium text-slate-900 dark:text-slate-200">
                  {formatMoneyAmount(totals.tax)}
                </span>
              </div>
            ) : null}
            {posSettings.taxEnabled && posSettings.taxByPaymentMethod ? (
              <div className="rounded-md bg-white/70 px-2.5 py-2 text-[11px] leading-relaxed text-slate-600 dark:bg-slate-900/60 dark:text-slate-400">
                Rates: cash {posSettings.cashTaxPct}% · card {posSettings.cardTaxPct}% · online{" "}
                {posSettings.onlineTaxPct}% · default {posSettings.taxPct}% · service{" "}
                {posSettings.servicePct}%
              </div>
            ) : null}
            {deliveryCharge > 0 ? (
              <div className="flex min-h-[1.75rem] items-center justify-between text-sm text-slate-600 dark:text-slate-400">
                <span>Delivery</span>
                <span className="tabular-nums font-medium text-slate-900 dark:text-slate-200">
                  {formatMoneyAmount(deliveryCharge)}
                </span>
              </div>
            ) : null}
            <div className="flex items-center justify-between border-t border-[var(--line)] pt-3.5 text-base font-semibold text-[var(--ink)] dark:border-slate-800 dark:text-white">
              <span>Total</span>
              <span className="text-2xl tabular-nums text-[var(--brand-dark)] dark:text-amber-400">
                {formatMoneyAmount(totals.total)}
              </span>
            </div>
          </div>

          {!isHold ? (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <div className="text-[11px] font-medium text-[var(--ink)] dark:text-slate-300">Payment methods</div>
                <label className="flex items-center gap-1.5 text-[10px] text-slate-400">
                  <input
                    type="checkbox"
                    checked={allowPartial}
                    onChange={(e) => setAllowPartial(e.target.checked)}
                  />
                  Partial payment
                </label>
              </div>
              <ul className="space-y-2">
                {payments.map((row, index) => (
                  <li key={index} className="grid grid-cols-[1fr_1fr_auto] gap-2 sm:grid-cols-12">
                    <select
                      className="min-w-0 rounded-lg border border-[var(--line)] bg-white px-2 py-1.5 text-xs text-[var(--ink)] dark:border-slate-700 dark:bg-slate-950 dark:text-white sm:col-span-5"
                      value={row.method}
                      onChange={(e) =>
                        updatePayment(index, { method: e.target.value as PaymentMethod })
                      }
                    >
                      {PAYMENT_METHOD_VALUES.map((m) => (
                        <option key={m} value={m}>
                          {CHECKOUT_METHOD_LABELS[m]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      className="min-w-0 rounded-lg border border-[var(--line)] bg-white px-2 py-1.5 text-right text-xs text-[var(--ink)] dark:border-slate-700 dark:bg-slate-950 dark:text-white sm:col-span-5"
                      value={row.amount || ""}
                      onChange={(e) => updatePayment(index, { amount: Number(e.target.value) || 0 })}
                      placeholder="Amount"
                    />
                    {payments.length > 1 ? (
                      <button
                        type="button"
                        className="px-1 text-[10px] text-red-300 sm:col-span-2"
                        onClick={() => setPayments((prev) => prev.filter((_, i) => i !== index))}
                      >
                        ✕
                      </button>
                    ) : (
                      <span className="sm:col-span-2" />
                    )}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="mt-2 text-[11px] font-semibold text-[var(--brand-dark)] hover:text-[var(--brand)]"
                onClick={addPaymentRow}
              >
                + Add payment method
              </button>

              {primaryMethod === "cash" ? (
                <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/40 p-2">
                  <button
                    type="button"
                    className="text-[11px] font-medium text-amber-300"
                    onClick={() => setShowDenominations((v) => !v)}
                  >
                    {showDenominations ? "Hide" : "Show"} cash denominations
                  </button>
                  {showDenominations ? (
                    <div className="mt-2 space-y-1">
                      {PKR_CASH_DENOMINATIONS.map((d) => (
                        <div
                          key={d.value}
                          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-12"
                        >
                          <span className="text-[10px] text-slate-400 sm:col-span-3">
                            {moneySymbol} {d.label}
                          </span>
                          <input
                            type="number"
                            min={0}
                            className="min-w-0 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-right text-[10px] text-white sm:col-span-4"
                            value={denomQty[d.value] ?? ""}
                            onChange={(e) =>
                              setDenomQty((prev) => ({ ...prev, [d.value]: e.target.value }))
                            }
                            placeholder="Qty"
                          />
                          <span className="text-right text-[10px] tabular-nums text-slate-500 sm:col-span-5">
                            {formatMoneyAmount(
                              rowTotalForDenomination(d.value, denomQty[d.value] ?? ""),
                            )}
                          </span>
                        </div>
                      ))}
                      <div className="flex items-center justify-between border-t border-slate-800 pt-2">
                        <span className="text-[10px] text-slate-400">
                          Total: {formatMoneyAmount(cashDenomTotal)}
                        </span>
                        <button
                          type="button"
                          className="text-[10px] text-emerald-300"
                          onClick={applyDenominationToCash}
                        >
                          Apply to cash
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {paid > 0 ? (
                <p className={`mt-2 text-[10px] ${change < 0 && !allowPartial ? "text-red-300" : "text-slate-500"}`}>
                  {paymentSummary(payments)} · Paid {formatMoneyAmount(paid)}
                  {change > 0 ? ` · Change ${formatMoneyAmount(change)}` : ""}
                  {due > 0 && allowPartial ? ` · Balance due ${formatMoneyAmount(due)}` : ""}
                  {change < 0 && !allowPartial
                    ? ` · Short ${formatMoneyAmount(Math.abs(change))}`
                    : ""}
                </p>
              ) : null}
              {paymentError || shortfallMessage ? (
                <p className="mt-2 text-[11px] font-medium text-amber-300">
                  {paymentError ?? shortfallMessage}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-[var(--line)] bg-[var(--brand-cream)] p-3 dark:border-slate-800 dark:bg-transparent">
          <Button type="button" variant="ghost" className="h-9 text-xs" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            className="h-9 text-xs"
            disabled={isSubmitting}
            onClick={handleConfirm}
          >
            {isSubmitting
              ? "…"
              : isHold
                ? "Hold bill"
                : allowPartial && due > 0
                  ? "Save partial payment"
                  : mode === "invoice"
                    ? "Print invoice"
                    : "Complete payment"}
          </Button>
        </div>
      </div>
    </div>
  );
}
