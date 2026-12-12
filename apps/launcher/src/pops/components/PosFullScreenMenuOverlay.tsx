import { menuItemDisplayPrice, type MenuItem as ApiMenuItem } from "@platform/contracts";
import { useEffect, useMemo, useState } from "react";
import { resolveMenuImageUrl } from "../lib/menuImageUrl";
import { resolvePosSellableVariants, type PosCartLine } from "../lib/posCart";
import { posOrderModeLabel, type PosOrderMode } from "../lib/posOrderMode";
import { setPosFullscreenOpenFlag } from "../lib/posTopExperience";

type Category = { id: string; name: string; imageUrl?: string | null };

export type FullScreenOrderModeOption = { id: PosOrderMode; label: string };

type Props = {
  categories: Category[];
  items: ApiMenuItem[];
  initialViewMode: "category" | "all";
  priceLabel?: (item: ApiMenuItem) => { display: number; original?: number };
  onPickItem: (item: ApiMenuItem) => void;
  onClose: () => void;

  /** Full POS controls */
  businessName?: string;
  orderRef: string;
  mode: PosOrderMode;
  orderModes: FullScreenOrderModeOption[];
  onSwitchMode: (mode: PosOrderMode) => void;
  seatingLabel: string | null;
  onSelectTable: () => void;
  onOpenCustomer: () => void;
  showCustomer?: boolean;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  onCustomerNameChange?: (value: string) => void;
  onCustomerPhoneChange?: (value: string) => void;
  onCustomerAddressChange?: (value: string) => void;
  cart: PosCartLine[];
  onBumpQty: (key: string, delta: number) => void;
  onRemoveLine: (key: string) => void;
  subtotal: number;
  service: number;
  servicePct: number;
  tax: number;
  taxPct: number;
  discount: number;
  deliveryCharge: number;
  total: number;
  showTax?: boolean;
  orderPending?: boolean;
  payPending?: boolean;
  onOrder: () => void;
  onPay: () => void;
  onPrintOrder: () => void;
  onPrintInvoice: () => void;
  onClearTicket?: () => void;
  orderButtonLabel?: string;
  payButtonLabel?: string;
  canOrder?: boolean;
  canPay?: boolean;
};

export function PosFullScreenMenuOverlay({
  categories,
  items,
  initialViewMode,
  priceLabel,
  onPickItem,
  onClose,
  businessName,
  orderRef,
  mode,
  orderModes,
  onSwitchMode,
  seatingLabel,
  onSelectTable,
  onOpenCustomer,
  showCustomer = true,
  customerName = "",
  customerPhone = "",
  customerAddress = "",
  onCustomerNameChange,
  onCustomerPhoneChange,
  onCustomerAddressChange,
  cart,
  onBumpQty,
  onRemoveLine,
  subtotal,
  service,
  servicePct,
  tax,
  taxPct,
  discount,
  deliveryCharge,
  total,
  showTax = true,
  orderPending,
  payPending,
  onOrder,
  onPay,
  onPrintOrder,
  onPrintInvoice,
  onClearTicket,
  orderButtonLabel = "Order",
  payButtonLabel = "Pay",
  canOrder = true,
  canPay = true,
}: Props): JSX.Element {
  const [viewMode, setViewMode] = useState<"category" | "all">(initialViewMode);
  const [categoryId, setCategoryId] = useState<string | null>(categories[0]?.id ?? null);
  const [search, setSearch] = useState("");
  const [customerOpen, setCustomerOpen] = useState(false);

  useEffect(() => {
    setPosFullscreenOpenFlag(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      setPosFullscreenOpenFlag(false);
    };
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent): void {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    setViewMode(initialViewMode);
  }, [initialViewMode]);

  useEffect(() => {
    if (!categoryId && categories[0]?.id) setCategoryId(categories[0].id);
  }, [categories, categoryId]);

  const activeCategoryId = categoryId ?? categories[0]?.id ?? null;
  const q = search.trim().toLowerCase();

  const filtered = useMemo(() => {
    const list = items.filter((m) => {
      if (!m.isActive) return false;
      const catOk =
        viewMode === "all" || Boolean(q) || !activeCategoryId || m.categoryId === activeCategoryId;
      if (!catOk) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        (m.barcode?.toLowerCase().includes(q) ?? false) ||
        m.variants.some((v) => v.label.toLowerCase().includes(q))
      );
    });
    return [...list].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  }, [items, viewMode, activeCategoryId, q]);

  const cartCount = cart.reduce((n, l) => n + l.qty, 0);

  return (
    <div
      className="fixed inset-0 z-[45] flex flex-col bg-[var(--bg,#f8fafc)] text-[color:var(--ink)] dark:bg-slate-950"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pos-fullscreen-menu-title"
    >
      {/* Top chrome */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[color:var(--line)] bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0 flex-1">
          <h2
            id="pos-fullscreen-menu-title"
            className="truncate text-sm font-semibold text-[color:var(--ink)] dark:text-white"
          >
            {businessName?.trim() || "Full screen POS"}
          </h2>
          <p className="text-[10px] text-[color:var(--muted)]">
            Menu · order · table · pay — Esc to exit
          </p>
        </div>

        <div className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-lg bg-[var(--brand-cream)] p-1 ring-1 ring-[color:var(--line)]">
          {orderModes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onSwitchMode(m.id)}
              className={`shrink-0 rounded-md px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide transition ${
                mode === m.id
                  ? "bg-[var(--pos-accent,var(--brand))] text-[color:var(--pos-accent-fg,var(--brand-fg,#172033))] shadow-sm"
                  : "text-[color:var(--muted)] hover:bg-white hover:text-[color:var(--ink)]"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {mode === "dine-in" ? (
          <button
            type="button"
            onClick={onSelectTable}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ring-1 transition ${
              seatingLabel && seatingLabel !== "Select table"
                ? "bg-amber-50 text-amber-900 ring-amber-400 dark:bg-amber-500/15 dark:text-amber-100 dark:ring-amber-500/40"
                : "bg-white text-slate-600 ring-slate-300 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"
            }`}
          >
            {seatingLabel ?? "Select table"}
          </button>
        ) : null}

        {showCustomer ? (
          <button
            type="button"
            onClick={() => {
              setCustomerOpen((v) => !v);
              onOpenCustomer();
            }}
            className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700"
          >
            Customer
          </button>
        ) : null}

        <div
          className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-900"
          role="group"
        >
          <button
            type="button"
            onClick={() => setViewMode("category")}
            className={`rounded px-2.5 py-1.5 text-[11px] font-semibold ${
              viewMode === "category"
                ? "bg-[var(--brand)] text-[color:var(--brand-fg,#172033)]"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Category wise
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode("all");
              setCategoryId(null);
            }}
            className={`rounded px-2.5 py-1.5 text-[11px] font-semibold ${
              viewMode === "all"
                ? "bg-[var(--brand)] text-[color:var(--brand-fg,#172033)]"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            All items
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
        >
          Back to ticket
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
        >
          Close
        </button>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Menu column */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col border-r border-[color:var(--line)] dark:border-slate-800">
          <div className="shrink-0 border-b border-[color:var(--line)] bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900/50">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item by name or barcode… (F9)"
              className="w-full rounded-xl border border-[color:var(--line)] bg-[var(--brand-cream)] px-4 py-2.5 text-sm text-[color:var(--ink)] outline-none placeholder:text-[color:var(--muted)] focus:border-[color:var(--brand)] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          {viewMode === "category" && categories.length > 0 ? (
            <div className="shrink-0 border-b border-[color:var(--line)] bg-[var(--brand-cream)] px-3 py-2 dark:border-slate-800 dark:bg-slate-900/40">
              <div className="grid max-h-40 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7">
                {categories.map((c, index) => {
                  const active = activeCategoryId === c.id;
                  const img = resolveMenuImageUrl(c.imageUrl);
                  const count = items.filter((m) => m.isActive && m.categoryId === c.id).length;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategoryId(c.id)}
                      className={`flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-center transition ${
                        active
                          ? "bg-[var(--brand)] text-[color:var(--brand-fg,#172033)] shadow-sm"
                          : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700"
                      }`}
                    >
                      {img ? (
                        <img src={img} alt="" className="h-9 w-9 rounded-md object-cover" />
                      ) : null}
                      <span className="line-clamp-2 w-full text-[10px] font-semibold leading-tight">
                        {index + 1}. {c.name}
                        <span className={active ? "opacity-80" : "text-amber-700 dark:text-amber-300"}>
                          {" "}
                          ({count})
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto p-3">
            <p className="mb-2 text-[10px] text-[color:var(--muted)]">
              {filtered.length === 0
                ? "No items to show."
                : `${filtered.length} item${filtered.length === 1 ? "" : "s"}`}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {filtered.map((item) => {
                const img = resolveMenuImageUrl(item.imageUrl);
                const variants = resolvePosSellableVariants(item);
                const hasPicker = variants.length > 1;
                const priced = priceLabel?.(item);
                const display = priced?.display ?? menuItemDisplayPrice(item);
                const original = priced?.original;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70"
                  >
                    {img ? (
                      <img src={img} alt="" className="mb-2 h-20 w-full rounded-lg object-cover" />
                    ) : (
                      <div className="mb-2 flex h-16 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500 dark:bg-slate-950 dark:text-slate-500">
                        {item.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-h-0 flex-1">
                      <div className="line-clamp-2 text-xs font-semibold leading-snug text-slate-900 dark:text-slate-100">
                        {item.featured ? <span className="mr-0.5 text-amber-500">★</span> : null}
                        {item.name}
                      </div>
                      {hasPicker ? (
                        <div className="mt-1 space-y-0.5">
                          {variants.slice(0, 3).map((v) => (
                            <div
                              key={v.id}
                              className="flex justify-between gap-1 text-[10px] text-slate-600 dark:text-slate-400"
                            >
                              <span className="truncate">{v.label}</span>
                              <span className="font-semibold tabular-nums text-amber-800 dark:text-amber-200">
                                {v.price.toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="mt-1 text-sm font-bold tabular-nums text-amber-800 dark:text-amber-200">
                          {display.toLocaleString()}
                          {original != null && original !== display ? (
                            <span className="ml-1 text-[10px] font-normal text-slate-400 line-through">
                              {original.toLocaleString()}
                            </span>
                          ) : null}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onPickItem(item)}
                      className="mt-2 w-full rounded-lg bg-[var(--brand)] py-1.5 text-[11px] font-bold uppercase tracking-wide text-[color:var(--brand-fg,#172033)] hover:bg-[var(--brand-dark)]"
                    >
                      {hasPicker ? "Choose" : "Add"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Ticket column */}
        <aside className="flex w-full max-w-md shrink-0 flex-col bg-white dark:bg-slate-900 sm:w-[22rem] lg:w-[24rem]">
          <div className="shrink-0 border-b border-[color:var(--line)] bg-[var(--brand-cream)] px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[color:var(--muted)]">
                  Current order · {posOrderModeLabel(mode)}
                </div>
                <div className="font-mono text-sm font-bold text-[color:var(--ink)] dark:text-white">
                  {orderRef}
                </div>
              </div>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 ring-1 ring-slate-200 dark:bg-slate-950 dark:text-slate-200 dark:ring-slate-700">
                {cartCount} item{cartCount === 1 ? "" : "s"}
              </span>
            </div>
            {mode === "dine-in" ? (
              <button
                type="button"
                onClick={onSelectTable}
                className="mt-2 w-full rounded-lg border border-amber-400/50 bg-amber-50 px-2.5 py-1.5 text-left text-xs font-semibold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100"
              >
                {seatingLabel ?? "Select table"}
              </button>
            ) : null}
            {showCustomer ? (
              <button
                type="button"
                onClick={() => setCustomerOpen((v) => !v)}
                className="mt-1.5 w-full rounded-lg border border-dashed border-slate-300 px-2.5 py-1.5 text-left text-[11px] text-slate-600 hover:border-slate-400 dark:border-slate-700 dark:text-slate-400"
              >
                {customerName.trim() || customerPhone.trim()
                  ? `${customerName.trim() || "Customer"}${customerPhone.trim() ? ` · ${customerPhone.trim()}` : ""}`
                  : "Tap to enter customer details"}
              </button>
            ) : null}
            {showCustomer && customerOpen ? (
              <div className="mt-2 space-y-1.5 rounded-lg border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-950">
                <input
                  value={customerName}
                  onChange={(e) => onCustomerNameChange?.(e.target.value)}
                  placeholder="Customer name"
                  className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <input
                  value={customerPhone}
                  onChange={(e) => onCustomerPhoneChange?.(e.target.value)}
                  placeholder="Phone"
                  className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                {mode === "delivery" ? (
                  <input
                    value={customerAddress}
                    onChange={(e) => onCustomerAddressChange?.(e.target.value)}
                    placeholder="Address"
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-amber-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => setCustomerOpen(false)}
                  className="w-full rounded-md bg-slate-900 py-1.5 text-[11px] font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  Done
                </button>
              </div>
            ) : null}
          </div>

          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto p-3">
            {cart.length === 0 ? (
              <div className="flex min-h-[8rem] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center dark:border-slate-700 dark:bg-slate-950/40">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">No items yet</p>
                <p className="mt-1 text-[11px] text-slate-500">Tap Add on menu items</p>
              </div>
            ) : (
              <ul className="space-y-2">
                {cart.map((line) => (
                  <li
                    key={line.key}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {line.lineLabel}
                        </div>
                        <div className="mt-0.5 text-[10px] tabular-nums text-slate-500">
                          {line.unitPrice.toLocaleString()} × {line.qty}
                        </div>
                      </div>
                      <div className="text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                        {(line.unitPrice * line.qty).toLocaleString()}
                      </div>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1">
                      <button
                        type="button"
                        className="h-7 w-7 rounded-md bg-white text-sm font-bold ring-1 ring-slate-300 dark:bg-slate-900 dark:ring-slate-700"
                        onClick={() => onBumpQty(line.key, -1)}
                      >
                        −
                      </button>
                      <span className="min-w-[1.5rem] text-center text-xs font-semibold">{line.qty}</span>
                      <button
                        type="button"
                        className="h-7 w-7 rounded-md bg-white text-sm font-bold ring-1 ring-slate-300 dark:bg-slate-900 dark:ring-slate-700"
                        onClick={() => onBumpQty(line.key, 1)}
                      >
                        +
                      </button>
                      <button
                        type="button"
                        className="ml-auto text-[10px] font-semibold text-rose-600 hover:underline"
                        onClick={() => onRemoveLine(line.key)}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="shrink-0 border-t border-[color:var(--line)] bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/80">
            <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium text-slate-900 dark:text-slate-200">
                  {subtotal.toLocaleString()}
                </span>
              </div>
              {discount > 0 ? (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Discount</span>
                  <span className="tabular-nums">− {discount.toLocaleString()}</span>
                </div>
              ) : null}
              {service > 0 ? (
                <div className="flex justify-between">
                  <span>Service {servicePct}%</span>
                  <span className="tabular-nums font-medium text-slate-900 dark:text-slate-200">
                    {service.toLocaleString()}
                  </span>
                </div>
              ) : null}
              {showTax && tax > 0 ? (
                <div className="flex justify-between">
                  <span>Tax {taxPct}%</span>
                  <span className="tabular-nums font-medium text-slate-900 dark:text-slate-200">
                    {tax.toLocaleString()}
                  </span>
                </div>
              ) : null}
              {deliveryCharge > 0 ? (
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span className="tabular-nums font-medium text-slate-900 dark:text-slate-200">
                    {deliveryCharge.toLocaleString()}
                  </span>
                </div>
              ) : null}
              <div className="flex items-center justify-between border-t border-slate-200 pt-2 dark:border-slate-800">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">Total</span>
                <span className="text-xl font-bold tabular-nums text-[color:var(--brand-dark)] dark:text-amber-400">
                  {total.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!canOrder || cart.length === 0 || orderPending}
                onClick={onOrder}
                className="h-10 rounded-lg bg-[var(--brand)] text-xs font-bold text-[color:var(--brand-fg,#172033)] disabled:opacity-40"
              >
                {orderPending ? "…" : orderButtonLabel}
              </button>
              <button
                type="button"
                disabled={!canPay || cart.length === 0 || payPending}
                onClick={onPay}
                className="h-10 rounded-lg bg-[var(--brand-yellow,#fbbf24)] text-xs font-bold text-[color:var(--brand-yellow-fg,#172033)] disabled:opacity-40"
              >
                {payPending ? "…" : payButtonLabel}
              </button>
              <button
                type="button"
                disabled={cart.length === 0 || orderPending}
                onClick={onPrintOrder}
                className="h-9 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Print order
              </button>
              <button
                type="button"
                disabled={cart.length === 0 || payPending}
                onClick={onPrintInvoice}
                className="h-9 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Print invoice
              </button>
            </div>
            {onClearTicket ? (
              <button
                type="button"
                onClick={onClearTicket}
                className="mt-2 w-full rounded-lg py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                New order / clear ticket
              </button>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
