import type { BillPayment } from "@platform/contracts";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { printTicketAsync } from "../../pops/lib/printTicket";
import { getPrintersForSection, resolveReceiptPrinter } from "../../pops/lib/printerRouting";
import { usePopsStore } from "../../stores/popsStore";
import { useSessionStore } from "../../stores/sessionStore";
import {
  createTaqreebPosSaleApi,
  fetchTaqreebBookings,
  fetchTaqreebHalls,
  fetchTaqreebPosItems,
  formatPkr,
  num,
  type TaqreebBooking,
  type TaqreebPosItem,
  type TaqreebPosSale,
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
} from "../ui/TaqUi";

type CartLine = {
  key: string;
  itemId?: string | null;
  label: string;
  qty: number;
  unitPricePkr: number;
  kitchenFlag: boolean;
};

type TaqPayMethod = "cash" | "bank" | "card" | "other";

function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function bookingLocalYmd(startsAt?: string | null): string {
  if (!startsAt) return "";
  const d = new Date(startsAt);
  if (Number.isNaN(d.getTime())) return String(startsAt).slice(0, 10);
  return ymd(d);
}

async function printPosSlip(
  sale: TaqreebPosSale,
  hallName: string,
  opts?: { payments?: BillPayment[]; cashReceived?: number },
): Promise<{ ok: boolean; error?: string }> {
  const branch = usePopsStore.getState().branch;
  const userId = useSessionStore.getState().claims?.sub ?? null;
  const branchCode = branch?.code ?? "TQ";
  const printer =
    resolveReceiptPrinter(branchCode, userId) ??
    getPrintersForSection(branchCode, "counter")[0] ??
    null;
  const lines = (sale.lines ?? []).map((l) => ({
    label: l.label,
    qty: l.qty,
    unitPrice: num(l.unitPricePkr),
  }));
  if (lines.length === 0) return { ok: false, error: "Sale has no lines to print." };
  const total = num(sale.totalPkr);
  try {
    const ok = await printTicketAsync({
      kind: "receipt",
      systemId: "taqreeb",
      branchName: branch?.name ?? "Taqreeb Hall",
      branchCode,
      orderRef: sale.id.slice(0, 8).toUpperCase(),
      billRef: `POS-${sale.id.slice(0, 8).toUpperCase()}`,
      modeLabel: "Hall POS",
      tableLabel: hallName,
      waiterName: "Front desk",
      customerName: sale.customerName ?? "Walk-in",
      notes: sale.note ?? undefined,
      printerName: printer?.name ?? "Hall POS slip",
      systemPrinterName: printer?.systemPrinterName,
      copies: printer?.copies ?? 1,
      paperSize: printer?.paperSize,
      textScale: printer?.textScale,
      lines,
      subtotal: total,
      discount: 0,
      service: 0,
      tax: 0,
      total,
      servicePct: 0,
      discountPct: 0,
      payments: opts?.payments,
      cashReceived: opts?.cashReceived,
    });
    return ok ? { ok: true } : { ok: false, error: "Print dialog did not open." };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Print failed" };
  }
}

export function TaqreebPosPage(): JSX.Element {
  const { branchId, canManage } = useTaqreebAccess();
  const invalidate = useInvalidateTaqreeb();
  const today = ymd(new Date());
  const [hallId, setHallId] = useState("");
  const [bookingId, setBookingId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [note, setNote] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customLabel, setCustomLabel] = useState("");
  const [customPrice, setCustomPrice] = useState("0");
  const [customKitchen, setCustomKitchen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<"success" | "error">("success");
  const [lastSale, setLastSale] = useState<TaqreebPosSale | null>(null);
  const [lastPayMeta, setLastPayMeta] = useState<{
    payments: BillPayment[];
    cashReceived?: number;
  } | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [pendingSendKitchen, setPendingSendKitchen] = useState(true);
  const [printBusy, setPrintBusy] = useState(false);
  const [payMethod, setPayMethod] = useState<TaqPayMethod>("cash");
  const [cashTendered, setCashTendered] = useState("");

  const hallsQuery = useQuery({
    queryKey: ["taqreeb", "halls", branchId],
    queryFn: () => fetchTaqreebHalls(branchId),
  });

  const itemsQuery = useQuery({
    queryKey: ["taqreeb", "pos-items", branchId],
    queryFn: () => fetchTaqreebPosItems(branchId),
  });

  const dayStart = new Date(`${today}T00:00:00`);
  const dayEnd = new Date(`${today}T23:59:59`);
  const bookingsQuery = useQuery({
    queryKey: ["taqreeb", "bookings", "pos-today", branchId, hallId, today],
    queryFn: () =>
      fetchTaqreebBookings({
        branchId,
        hallId: hallId || undefined,
        from: dayStart.toISOString(),
        to: dayEnd.toISOString(),
      }),
  });

  const halls = hallsQuery.data ?? [];
  const items = (itemsQuery.data ?? []).filter((i) => i.active !== false);

  useEffect(() => {
    if (hallId) return;
    const first = halls.find((h) => h.active !== false) ?? halls[0];
    if (first?.id) setHallId(first.id);
  }, [halls, hallId]);

  useEffect(() => {
    if (!hallId) return;
    const catalog = document.querySelector(".taq-pos-panel--catalog");
    if (!(catalog instanceof HTMLElement)) return;
    const rect = catalog.getBoundingClientRect();
    if (rect.top > window.innerHeight * 0.62) {
      catalog.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [hallId]);
  const todayBookings = useMemo(() => {
    const list = bookingsQuery.data ?? [];
    return list.filter((b) => bookingLocalYmd(b.startsAt) === today && b.status !== "cancelled");
  }, [bookingsQuery.data, today]);

  const selectedBooking: TaqreebBooking | undefined = todayBookings.find((b) => b.id === bookingId);
  const selectedHall = halls.find((h) => h.id === hallId);
  const total = cart.reduce((s, l) => s + l.qty * l.unitPricePkr, 0);
  const kitchenCount = cart.filter((l) => l.kitchenFlag).length;
  const itemCount = cart.reduce((s, l) => s + l.qty, 0);

  const catalogByCategory = useMemo(() => {
    const map = new Map<string, TaqreebPosItem[]>();
    for (const item of items) {
      const key = item.category || "extras";
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [items]);

  function addItem(item: TaqreebPosItem): void {
    setCart((prev) => {
      const existing = prev.find((l) => l.itemId === item.id);
      if (existing) {
        return prev.map((l) => (l.key === existing.key ? { ...l, qty: l.qty + 1 } : l));
      }
      return [
        ...prev,
        {
          key: `item-${item.id}`,
          itemId: item.id,
          label: item.name,
          qty: 1,
          unitPricePkr: num(item.pricePkr),
          kitchenFlag: Boolean(item.kitchenFlag),
        },
      ];
    });
  }

  function addCustom(): void {
    const label = customLabel.trim() || "Custom amount";
    const price = Number(customPrice) || 0;
    setCart((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}`,
        itemId: null,
        label,
        qty: 1,
        unitPricePkr: price,
        kitchenFlag: customKitchen,
      },
    ]);
    setCustomLabel("");
    setCustomPrice("0");
    setCustomKitchen(false);
  }

  function setQty(key: string, qty: number): void {
    setCart((prev) =>
      prev.map((l) => (l.key === key ? { ...l, qty: Math.max(1, qty) } : l)).filter((l) => l.qty > 0),
    );
  }

  function removeLine(key: string): void {
    setCart((prev) => prev.filter((l) => l.key !== key));
  }

  const checkout = useMutation({
    mutationFn: (opts: {
      sendToKitchen: boolean;
      recordPayment: boolean;
      paymentMethod: TaqPayMethod;
      cashReceivedPkr?: number;
      payments: BillPayment[];
    }) => {
      if (!hallId) throw new Error("Select a hall first");
      if (cart.length === 0) throw new Error("Cart is empty");
      return createTaqreebPosSaleApi({
        hallId,
        bookingId: bookingId || null,
        customerName: customerName.trim() || selectedBooking?.title || "Walk-in",
        note: note.trim() || null,
        branchId,
        recordPayment: opts.recordPayment,
        sendToKitchen: opts.sendToKitchen,
        paymentMethod: opts.paymentMethod,
        cashReceivedPkr: opts.cashReceivedPkr ?? null,
        lines: cart.map((l) => ({
          itemId: l.itemId ?? null,
          label: l.label,
          qty: l.qty,
          unitPricePkr: l.unitPricePkr,
          kitchenFlag: l.kitchenFlag,
        })),
      }).then((sale) => ({ sale, payMeta: { payments: opts.payments, cashReceived: opts.cashReceivedPkr } }));
    },
    onSuccess: async ({ sale, payMeta }) => {
      setLastSale(sale);
      setLastPayMeta(payMeta);
      setCart([]);
      setNote("");
      setPayOpen(false);
      invalidate(["pos-sales", "kitchen", "payments", "bookings"]);
      const kt = sale.kitchenTicket ? " · kitchen ticket sent" : "";
      setNoticeTone("success");
      setNotice(`Sale ${formatPkr(sale.totalPkr)} recorded${kt}`);
      setPrintBusy(true);
      const printed = await printPosSlip(sale, selectedHall?.name ?? sale.hallName ?? "Hall", payMeta);
      setPrintBusy(false);
      if (!printed.ok) {
        setNoticeTone("error");
        setNotice(`Sale saved, but print failed: ${printed.error ?? "unknown error"}`);
      }
    },
  });

  function openPayment(sendToKitchen: boolean): void {
    if (!hallId) {
      setNoticeTone("error");
      setNotice("Select a hall first");
      return;
    }
    if (cart.length === 0) {
      setNoticeTone("error");
      setNotice("Cart is empty");
      return;
    }
    setPendingSendKitchen(sendToKitchen);
    setPayMethod("cash");
    setCashTendered(String(total || ""));
    setPayOpen(true);
  }

  function confirmPayment(): void {
    const tendered = payMethod === "cash" ? Number(cashTendered) || total : total;
    if (payMethod === "cash" && tendered + 0.0001 < total) {
      setNoticeTone("error");
      setNotice(`Cash received (${formatPkr(tendered)}) is less than due (${formatPkr(total)})`);
      return;
    }
    const payments: BillPayment[] = [{ method: payMethod === "other" ? "wallet" : payMethod, amount: total }];
    checkout.mutate({
      sendToKitchen: pendingSendKitchen,
      recordPayment: Boolean(bookingId),
      paymentMethod: payMethod,
      cashReceivedPkr: payMethod === "cash" ? tendered : undefined,
      payments,
    });
  }

  async function handlePrintSlip(): Promise<void> {
    if (!lastSale) return;
    setPrintBusy(true);
    const printed = await printPosSlip(
      lastSale,
      selectedHall?.name ?? lastSale.hallName ?? "Hall",
      lastPayMeta ?? undefined,
    );
    setPrintBusy(false);
    if (!printed.ok) {
      setNoticeTone("error");
      setNotice(printed.error ?? "Print failed");
      return;
    }
    setNoticeTone("success");
    setNotice("Print dialog opened");
  }

  return (
    <TaqPageShell
      className="taq-pos-shell"
      eyebrow="Front desk"
      title="Hall POS"
      subtitle="Banquet extras desk — pick a hall, attach today’s event or walk-in, charge and feed the kitchen."
      error={
        (checkout.error instanceof Error ? checkout.error.message : null) ??
        (hallsQuery.error instanceof Error ? hallsQuery.error.message : null) ??
        (itemsQuery.error instanceof Error ? itemsQuery.error.message : null)
      }
      actions={
        <Link className="taq-btn taq-btn--gold" to="/pops/taqreeb/kitchen">
          Kitchen board →
        </Link>
      }
    >
      {notice ? (
        <TaqNotice variant={noticeTone}>
          {notice}{" "}
          {lastSale ? (
            <TaqButton variant="ghost" className="text-xs" disabled={printBusy} onClick={() => void handlePrintSlip()}>
              {printBusy ? "Printing…" : "Print slip"}
            </TaqButton>
          ) : null}
          <button type="button" className="taq-btn taq-btn--ghost" style={{ marginLeft: 8 }} onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </TaqNotice>
      ) : null}

      {hallsQuery.isLoading || itemsQuery.isLoading ? (
        <TaqNotice>Loading halls and extras catalog…</TaqNotice>
      ) : null}

      {!hallsQuery.isLoading && halls.length === 0 ? (
        <TaqNotice variant="error">
          No halls found. Add a hall in Settings before using Hall POS.
        </TaqNotice>
      ) : null}

      {hallId && !itemsQuery.isLoading && items.length === 0 ? (
        <TaqNotice variant="error">
          Extras catalog is empty. Refresh the page or re-seed the demo catalog.
        </TaqNotice>
      ) : null}

      <div className="taq-pos-statusbar">
        <div>
          <span className="taq-pos-statusbar__label">Desk</span>
          <strong>{selectedHall?.name ?? "Choose a hall"}</strong>
        </div>
        <div>
          <span className="taq-pos-statusbar__label">Guest</span>
          <strong>{bookingId ? selectedBooking?.title ?? "Booking" : "Walk-in"}</strong>
        </div>
        <div>
          <span className="taq-pos-statusbar__label">Cart</span>
          <strong>
            {itemCount} item{itemCount === 1 ? "" : "s"} · {formatPkr(total)}
          </strong>
        </div>
        <div>
          <span className="taq-pos-statusbar__label">Kitchen lines</span>
          <strong>{kitchenCount}</strong>
        </div>
      </div>

      <div className="taq-pos-layout">
        <div className="taq-pos-rail taq-pos-rail--left">
          <TaqPanel label="Venue" title="Halls" className="taq-pos-panel">
            <div className="taq-pos-hall-grid">
              {halls.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className={`taq-pos-hall-card ${hallId === h.id ? "taq-pos-hall-card--active" : ""}`}
                  onClick={() => {
                    setHallId(h.id);
                    setBookingId("");
                  }}
                >
                  <span className="taq-pos-hall-card__mark" aria-hidden />
                  <strong>{h.name}</strong>
                  <small>
                    Cap {h.capacity} · {formatPkr(h.ratePkr)}
                  </small>
                </button>
              ))}
            </div>
            {!hallId ? <p className="taq-pos-hint">Select a hall to unlock the catalog.</p> : null}
          </TaqPanel>

          <TaqPanel label="Today" title="Events" className="taq-pos-panel">
            {!hallId ? (
              <div className="taq-pos-empty">
                <span>Hall first</span>
                <p>Today’s bookings appear after you pick a venue.</p>
              </div>
            ) : todayBookings.length === 0 ? (
              <div className="taq-pos-empty">
                <span>Open floor</span>
                <p>No events today — charge as walk-in.</p>
              </div>
            ) : (
              <ul className="taq-pos-booking-list">
                <li>
                  <button
                    type="button"
                    className={`taq-pos-booking ${!bookingId ? "taq-pos-booking--active" : ""}`}
                    onClick={() => setBookingId("")}
                  >
                    <span className="taq-pos-booking__eyebrow">Mode</span>
                    <strong>Walk-in guest</strong>
                    <small>Pay at desk — no booking ledger link</small>
                  </button>
                </li>
                {todayBookings.map((b) => (
                  <li key={b.id}>
                    <button
                      type="button"
                      className={`taq-pos-booking ${bookingId === b.id ? "taq-pos-booking--active" : ""}`}
                      onClick={() => {
                        setBookingId(b.id);
                        setCustomerName(b.title);
                      }}
                    >
                      <span className="taq-pos-booking__eyebrow">{b.startsAt?.slice(11, 16) ?? "Event"}</span>
                      <strong>{b.title}</strong>
                      <small>
                        <TaqBadge status={b.status} /> charge posts to booking
                      </small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </TaqPanel>
        </div>

        <TaqPanel
          label="Menu"
          title="Extras catalog"
          className="taq-pos-panel taq-pos-panel--catalog"
          action={
            hallId ? (
              <span className="taq-pos-live-pill">{selectedHall?.name}</span>
            ) : (
              <span className="taq-pos-live-pill taq-pos-live-pill--muted">Locked</span>
            )
          }
        >
          {!hallId ? (
            <div className="taq-pos-empty taq-pos-empty--wide">
              <span>Catalog waiting</span>
              <p>Choose Grand Ballroom or Garden Pavilion to sell extras.</p>
            </div>
          ) : (
            <>
              {catalogByCategory.map(([category, list]) => (
                <div key={category} className="taq-pos-cat-block">
                  <h3 className="taq-pos-cat-title">{category}</h3>
                  <div className="taq-pos-catalog">
                    {list.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`taq-pos-item ${item.kitchenFlag ? "taq-pos-item--kitchen" : ""}`}
                        disabled={!canManage}
                        onClick={() => addItem(item)}
                      >
                        <span className="taq-pos-item__top">
                          {item.kitchenFlag ? <em>Kitchen</em> : <em className="taq-pos-item__desk">Desk</em>}
                        </span>
                        <strong>{item.name}</strong>
                        <span className="taq-pos-item__price">{formatPkr(item.pricePkr)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div className="taq-pos-custom">
                <h3 className="taq-pos-cat-title">Custom line</h3>
                <div className="taq-pos-custom-grid">
                  <TaqField label="Label">
                    <TaqInput value={customLabel} onChange={(e) => setCustomLabel(e.target.value)} placeholder="e.g. Extra stage flowers" />
                  </TaqField>
                  <TaqField label="Price (PKR)">
                    <TaqInput type="number" value={customPrice} onChange={(e) => setCustomPrice(e.target.value)} />
                  </TaqField>
                </div>
                <div className="taq-pos-custom-row">
                  <label className="taq-pos-check">
                    <input type="checkbox" checked={customKitchen} onChange={(e) => setCustomKitchen(e.target.checked)} />
                    Send to kitchen
                  </label>
                  <TaqButton variant="secondary" disabled={!canManage} onClick={addCustom}>
                    Add to cart
                  </TaqButton>
                </div>
              </div>
            </>
          )}
        </TaqPanel>

        <aside className="taq-pos-checkout">
          <div className="taq-pos-checkout__hero">
            <span>Due now</span>
            <strong>{formatPkr(total)}</strong>
            <small>
              {selectedHall?.name ?? "No hall"} · {bookingId ? "Booking charge" : "Walk-in"}
            </small>
          </div>

          <div className="taq-pos-checkout__body">
            <TaqField label="Customer / event name">
              <TaqInput
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={selectedBooking?.title ?? "Walk-in guest"}
              />
            </TaqField>
            <TaqField label="Note">
              <TaqInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional desk note" />
            </TaqField>

            {cart.length === 0 ? (
              <div className="taq-pos-empty">
                <span>Empty tray</span>
                <p>Tap catalog tiles to build the slip.</p>
              </div>
            ) : (
              <ul className="taq-pos-cart">
                {cart.map((l) => (
                  <li key={l.key} className="taq-pos-cart__line">
                    <div className="taq-pos-cart__main">
                      <strong>{l.label}</strong>
                      {l.kitchenFlag ? <span className="taq-pos-tag">Kitchen</span> : null}
                      <div className="taq-pos-cart-meta">
                        <button type="button" className="taq-pos-qty" onClick={() => setQty(l.key, l.qty - 1)} aria-label="Decrease">
                          −
                        </button>
                        <span>{l.qty}</span>
                        <button type="button" className="taq-pos-qty" onClick={() => setQty(l.key, l.qty + 1)} aria-label="Increase">
                          +
                        </button>
                        <span className="taq-pos-cart__amt">{formatPkr(l.qty * l.unitPricePkr)}</span>
                      </div>
                    </div>
                    <button type="button" className="taq-pos-remove" onClick={() => removeLine(l.key)} aria-label="Remove">
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="taq-pos-actions">
              <TaqButton
                variant="gold"
                disabled={!canManage || checkout.isPending || !hallId || cart.length === 0}
                onClick={() => openPayment(kitchenCount > 0)}
              >
                {checkout.isPending
                  ? "Saving…"
                  : kitchenCount > 0
                    ? `Pay + kitchen ${formatPkr(total)}`
                    : `Pay ${formatPkr(total)}`}
              </TaqButton>
              {kitchenCount > 0 ? (
                <TaqButton
                  variant="ghost"
                  disabled={!canManage || checkout.isPending || !hallId || cart.length === 0}
                  onClick={() => openPayment(false)}
                >
                  Pay desk only — skip kitchen
                </TaqButton>
              ) : null}
            </div>
            <p className="taq-pos-hint">
              {bookingId
                ? "Opens payment — amount posts to the selected booking."
                : "Opens payment — walk-in sale is marked paid at the desk."}
            </p>
          </div>
        </aside>
      </div>

      {cart.length > 0 ? (
        <div className="taq-pos-dock">
          <div className="taq-pos-dock__meta">
            <strong>{selectedHall?.name ?? "Hall"}</strong>
            <span>
              {itemCount} item{itemCount === 1 ? "" : "s"} · {formatPkr(total)}
              {kitchenCount > 0 ? ` · ${kitchenCount} kitchen` : ""}
            </span>
          </div>
          <TaqButton
            variant="gold"
            disabled={!canManage || checkout.isPending || !hallId}
            onClick={() => openPayment(kitchenCount > 0)}
          >
            {checkout.isPending ? "Saving…" : `Pay ${formatPkr(total)}`}
          </TaqButton>
        </div>
      ) : null}

      {payOpen
        ? createPortal(
            <div className="taq-root taq-pos-pay-overlay" role="dialog" aria-modal="true" aria-labelledby="taq-pos-pay-title">
              <div className="taq-pos-pay-card">
                <div className="taq-pos-pay-card__head">
                  <p className="taq-pos-pay-card__eyebrow">Payment</p>
                  <h2 id="taq-pos-pay-title">Complete Hall POS payment</h2>
                  <p>
                    {selectedHall?.name ?? "Hall"} · {bookingId ? selectedBooking?.title ?? "Booking" : "Walk-in"}
                  </p>
                </div>
                <div className="taq-pos-pay-card__body">
                  <div className="taq-pos-pay-due">
                    <span>Due now</span>
                    <strong>{formatPkr(total)}</strong>
                  </div>
                  <TaqField label="Method">
                    <TaqSelect value={payMethod} onChange={(e) => setPayMethod(e.target.value as TaqPayMethod)}>
                      <option value="cash">Cash</option>
                      <option value="card">Card</option>
                      <option value="bank">Bank / Online</option>
                      <option value="other">Other</option>
                    </TaqSelect>
                  </TaqField>
                  {payMethod === "cash" ? (
                    <TaqField label="Cash received (PKR)">
                      <TaqInput
                        type="number"
                        min={0}
                        value={cashTendered}
                        onChange={(e) => setCashTendered(e.target.value)}
                      />
                    </TaqField>
                  ) : null}
                  {payMethod === "cash" && Number(cashTendered) > total ? (
                    <p className="taq-pos-pay-change">
                      Change due <strong>{formatPkr(Number(cashTendered) - total)}</strong>
                    </p>
                  ) : null}
                  <div className="taq-pos-pay-actions">
                    <TaqButton variant="ghost" disabled={checkout.isPending} onClick={() => setPayOpen(false)}>
                      Cancel
                    </TaqButton>
                    <TaqButton variant="gold" disabled={checkout.isPending} onClick={() => confirmPayment()}>
                      {checkout.isPending ? "Saving…" : `Confirm ${formatPkr(total)}`}
                    </TaqButton>
                  </div>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </TaqPageShell>
  );
}
