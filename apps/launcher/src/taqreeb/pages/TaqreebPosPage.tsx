import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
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
} from "../ui/TaqUi";

type CartLine = {
  key: string;
  itemId?: string | null;
  label: string;
  qty: number;
  unitPricePkr: number;
  kitchenFlag: boolean;
};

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

function printPosSlip(sale: TaqreebPosSale, hallName: string): void {
  const lines = (sale.lines ?? [])
    .map(
      (l) =>
        `<tr><td>${l.qty}× ${l.label}</td><td style="text-align:right">${formatPkr(l.lineTotalPkr ?? num(l.unitPricePkr) * l.qty)}</td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html><head><title>POS ${sale.id.slice(0, 8)}</title>
    <style>body{font-family:Georgia,serif;padding:24px;color:#1a2822;background:linear-gradient(180deg,#faf8f4,#fff)}
    h1{font-size:1.5rem;margin:0 0 4px;color:#0b3d2e}.gold{color:#c6a15b;letter-spacing:.12em;text-transform:uppercase;font-size:.7rem}
    table{width:100%;border-collapse:collapse;margin-top:14px}td{padding:8px 0;border-bottom:1px solid #e8e0d4;font-size:0.9rem}
    .muted{color:#5c6b64;font-size:0.8rem}.total{margin-top:18px;font-size:1.2rem;font-weight:700;color:#0b3d2e}</style></head><body>
    <p class="gold">Taqreeb Hall</p>
    <h1>Front desk slip</h1>
    <p class="muted">${hallName} · ${sale.customerName ?? "Walk-in"} · ${sale.createdAt?.slice(0, 16)?.replace("T", " ") ?? ""}</p>
    <table>${lines}</table>
    <p class="total">Total ${formatPkr(sale.totalPkr)}</p>
    <script>window.onload=function(){window.print()}<\/script></body></html>`;
  const w = window.open("", "_blank", "noopener,noreferrer,width=480,height=640");
  if (!w) return;
  w.document.write(html);
  w.document.close();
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
  const [lastSale, setLastSale] = useState<TaqreebPosSale | null>(null);

  const hallsQuery = useQuery({
    queryKey: ["taqreeb", "halls", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebHalls(branchId),
  });

  const itemsQuery = useQuery({
    queryKey: ["taqreeb", "pos-items", branchId],
    enabled: Boolean(branchId),
    queryFn: () => fetchTaqreebPosItems(branchId),
  });

  const dayStart = new Date(`${today}T00:00:00`);
  const dayEnd = new Date(`${today}T23:59:59`);
  const bookingsQuery = useQuery({
    queryKey: ["taqreeb", "bookings", "pos-today", branchId, hallId, today],
    enabled: Boolean(branchId),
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
    mutationFn: (opts: { sendToKitchen: boolean; recordPayment: boolean }) => {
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
        lines: cart.map((l) => ({
          itemId: l.itemId ?? null,
          label: l.label,
          qty: l.qty,
          unitPricePkr: l.unitPricePkr,
          kitchenFlag: l.kitchenFlag,
        })),
      });
    },
    onSuccess: (sale) => {
      setLastSale(sale);
      setCart([]);
      setNote("");
      invalidate(["pos-sales", "kitchen", "payments", "bookings"]);
      const kt = sale.kitchenTicket ? " · kitchen ticket sent" : "";
      setNotice(`Sale ${formatPkr(sale.totalPkr)} recorded${kt}`);
    },
  });

  return (
    <TaqPageShell
      className="taq-pos-shell"
      eyebrow="Front desk"
      title="Hall POS"
      subtitle="Banquet extras desk — pick a hall, attach today’s event or walk-in, charge and feed the kitchen."
      error={checkout.error instanceof Error ? checkout.error.message : null}
      actions={
        <Link className="taq-btn taq-btn--gold" to="/pops/taqreeb/kitchen">
          Kitchen board →
        </Link>
      }
    >
      {notice ? (
        <TaqNotice variant="success">
          {notice}{" "}
          {lastSale ? (
            <TaqButton
              variant="ghost"
              className="text-xs"
              onClick={() => printPosSlip(lastSale, selectedHall?.name ?? lastSale.hallName ?? "Hall")}
            >
              Print slip
            </TaqButton>
          ) : null}
          <button type="button" className="taq-btn taq-btn--ghost" style={{ marginLeft: 8 }} onClick={() => setNotice(null)}>
            Dismiss
          </button>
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
                    <small>No booking payment link</small>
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
                onClick={() => checkout.mutate({ sendToKitchen: true, recordPayment: Boolean(bookingId) })}
              >
                {checkout.isPending ? "Saving…" : `Charge ${formatPkr(total)}`}
              </TaqButton>
              <TaqButton
                variant="primary"
                disabled={!canManage || checkout.isPending || !hallId || kitchenCount === 0}
                onClick={() => checkout.mutate({ sendToKitchen: true, recordPayment: Boolean(bookingId) })}
              >
                Charge + kitchen ({kitchenCount})
              </TaqButton>
              <TaqButton
                variant="ghost"
                disabled={!canManage || checkout.isPending || !hallId || cart.length === 0}
                onClick={() => checkout.mutate({ sendToKitchen: false, recordPayment: Boolean(bookingId) })}
              >
                Desk only — skip kitchen
              </TaqButton>
            </div>
            <p className="taq-pos-hint">
              {bookingId ? "Payment posts to the selected booking." : "Walk-in sale — no booking payment link."}
            </p>
          </div>
        </aside>
      </div>
    </TaqPageShell>
  );
}
