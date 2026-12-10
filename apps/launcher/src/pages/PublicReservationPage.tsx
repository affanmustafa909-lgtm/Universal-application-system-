import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import type { MenuItem, ReservationDishLine } from "@platform/contracts";
import { getApiBaseUrl } from "../lib/apiBase";
import { fetchPublicRestaurantMenu } from "../pops/api/menu";
import {
  createPublicReservation,
  fetchPublicReservationInfo,
  fetchPublicReservationStatus,
} from "../pops/api/reservations";
import "./publicMenu.css";

type CartLine = {
  key: string;
  menuItemId?: string;
  label: string;
  qty: number;
  unitPrice: number;
};

function tomorrowLocalDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

function formatPrice(pkr: number): string {
  return `Rs ${pkr.toLocaleString("en-PK")}`;
}

function resolveImageUrl(url: string | null | undefined): string | null {
  if (!url?.trim()) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith("data:")) return url;
  if (url.startsWith("/")) return `${getApiBaseUrl().replace(/\/$/, "")}${url}`;
  return url;
}

function businessLetter(name: string): string {
  const t = name.trim();
  return t ? t.slice(0, 1).toUpperCase() : "M";
}

function linesSummary(lines: ReservationDishLine[] | undefined): string {
  if (!lines?.length) return "";
  return lines.map((l) => `${l.label} ×${l.qty}`).join(", ");
}

export function PublicReservationPage(): JSX.Element {
  const { reservationToken = "" } = useParams<{ reservationToken: string }>();
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestCount, setGuestCount] = useState(2);
  const [date, setDate] = useState(tomorrowLocalDate());
  const [time, setTime] = useState("19:00");
  const [notes, setNotes] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const [lookupRef, setLookupRef] = useState("");
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const infoQuery = useQuery({
    queryKey: ["public-reservation", reservationToken],
    enabled: Boolean(reservationToken.trim()),
    queryFn: () => fetchPublicReservationInfo(reservationToken),
    retry: 1,
  });

  const menuToken = infoQuery.data?.menuToken?.trim() ?? "";

  const menuQuery = useQuery({
    queryKey: ["public-reservation-menu", menuToken],
    enabled: Boolean(menuToken),
    queryFn: () => fetchPublicRestaurantMenu(menuToken),
    retry: 1,
  });

  const preferredAt = useMemo(() => {
    if (!date || !time) return "";
    const iso = new Date(`${date}T${time}:00`);
    return Number.isNaN(iso.getTime()) ? "" : iso.toISOString();
  }, [date, time]);

  const cartTotal = useMemo(
    () => cart.reduce((sum, line) => sum + line.qty * line.unitPrice, 0),
    [cart],
  );

  const visibleCategories = useMemo(() => {
    const cats = menuQuery.data?.categories ?? [];
    const items = (menuQuery.data?.items ?? []).filter((i) => i.isActive !== false);
    const used = new Set(items.map((i) => i.categoryId));
    return cats
      .filter((c) => used.has(c.id))
      .slice()
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }, [menuQuery.data]);

  const itemsByCategory = useMemo(() => {
    const map = new Map<string, MenuItem[]>();
    for (const item of menuQuery.data?.items ?? []) {
      if (item.isActive === false) continue;
      const list = map.get(item.categoryId) ?? [];
      list.push(item);
      map.set(item.categoryId, list);
    }
    for (const [, list] of map) {
      list.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    }
    return map;
  }, [menuQuery.data]);

  function addToCart(item: MenuItem, variant?: { label: string; price: number }): void {
    const unitPrice = variant?.price ?? item.price;
    const label = variant ? `${item.name} (${variant.label})` : item.name;
    const key = `${item.id}:${variant?.label ?? "default"}`;
    setCart((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) => (l.key === key ? { ...l, qty: Math.min(50, l.qty + 1) } : l));
      }
      return [...prev, { key, menuItemId: item.id, label, qty: 1, unitPrice }];
    });
    setCartOpen(false);
  }

  function changeQty(key: string, delta: number): void {
    setCart((prev) => {
      const next = prev
        .map((l) => (l.key === key ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0);
      if (next.length === 0) setCartOpen(false);
      return next;
    });
  }

  const cartItemCount = useMemo(() => cart.reduce((n, l) => n + l.qty, 0), [cart]);

  const createMutation = useMutation({
    mutationFn: () =>
      createPublicReservation({
        reservationToken,
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        guestCount,
        preferredAt,
        durationMinutes: infoQuery.data?.defaultDurationMinutes ?? 90,
        partyNotes: notes.trim() || undefined,
        lines: cart.map((l) => ({
          menuItemId: l.menuItemId,
          label: l.label,
          qty: l.qty,
          unitPrice: l.unitPrice,
        })),
      }),
    onSuccess: (res) => {
      setReference(res.reference);
      setActionMsg(null);
    },
    onError: (err: Error) => setActionMsg(err.message),
  });

  const statusQuery = useQuery({
    queryKey: ["public-reservation-status", reservationToken, lookupRef || reference],
    enabled: Boolean(reservationToken.trim() && (lookupRef.trim() || reference)),
    queryFn: () =>
      fetchPublicReservationStatus(reservationToken, lookupRef.trim() || reference!),
    refetchInterval: 15_000,
  });

  if (!reservationToken.trim()) {
    return (
      <div className="public-menu-state">
        <div>
          <h1>Reservation link invalid</h1>
          <p>This URL is missing a restaurant reservation code.</p>
        </div>
      </div>
    );
  }

  if (infoQuery.isLoading) {
    return (
      <div className="public-menu-state">
        <div>
          <h1>Loading reservation</h1>
          <p>Fetching this restaurant&apos;s booking details…</p>
        </div>
      </div>
    );
  }

  if (infoQuery.isError || !infoQuery.data) {
    return (
      <div className="public-menu-state">
        <div>
          <h1>Reservation unavailable</h1>
          <p>
            {infoQuery.error instanceof Error
              ? infoQuery.error.message
              : "This reservation link could not be loaded."}
          </p>
        </div>
      </div>
    );
  }

  const info = infoQuery.data;
  const bookingOpen = info.enabled !== false;

  return (
    <div className="public-menu">
      <header className="public-menu-hero">
        <div className="public-menu-hero-inner">
          <span className="public-menu-view-badge">Table reservation</span>
          <h1 className="public-menu-title">{info.restaurantName}</h1>
          <p className="public-menu-sub">
            Submit a request only — this is not an instant confirmation. Pick dishes you want
            ready, then our staff will call to confirm table and timing.
          </p>
          <p className="public-menu-branch">{info.branchName}</p>
        </div>
      </header>

      {!bookingOpen ? (
        <p className="public-menu-toast public-menu-toast-warn">
          Online reservations are paused. Please call the restaurant directly.
        </p>
      ) : null}

      {actionMsg ? <p className="public-menu-toast public-menu-toast-warn">{actionMsg}</p> : null}

      {reference ? (
        <section className="public-menu-panel">
          <h2>Request submitted</h2>
          <p className="public-menu-panel-lead">
            Your booking is <strong>pending</strong> — not confirmed yet. Keep your phone handy;
            the restaurant will call you shortly.
          </p>
          <p>
            Reference: <strong>{reference}</strong>
          </p>
          {createMutation.data?.lines?.length ? (
            <p className="public-menu-panel-lead">
              Dishes: {linesSummary(createMutation.data.lines)}
            </p>
          ) : null}
          {statusQuery.data ? (
            <p className="public-menu-panel-lead">
              Status: <strong>{statusQuery.data.status}</strong>
              {statusQuery.data.message ? ` — ${statusQuery.data.message}` : ""}
              {statusQuery.data.tableNumber
                ? ` · Table ${statusQuery.data.tableNumber}`
                : ""}
            </p>
          ) : null}
          {statusQuery.data?.lines?.length ? (
            <p className="public-menu-panel-lead">
              Pre-order: {linesSummary(statusQuery.data.lines)}
            </p>
          ) : null}
          {createMutation.data?.message ? (
            <p className="public-menu-panel-lead">{createMutation.data.message}</p>
          ) : null}
        </section>
      ) : bookingOpen ? (
        <>
          <section className="public-menu-panel">
            <h2>Request a table</h2>
            <p className="public-menu-panel-lead">
              Up to {info.maxGuests} guests per request. Preferred duration about{" "}
              {info.defaultDurationMinutes} minutes. Dish selection is optional.
            </p>
            <div className="public-menu-order-block">
              <label className="public-menu-mode-hint" style={{ display: "block" }}>
                Your name
                <input
                  className="public-menu-notes"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  autoComplete="name"
                />
              </label>
              <label className="public-menu-mode-hint" style={{ display: "block" }}>
                Mobile phone
                <input
                  className="public-menu-notes"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  autoComplete="tel"
                  inputMode="tel"
                />
              </label>
              <label className="public-menu-mode-hint" style={{ display: "block" }}>
                Number of guests
                <input
                  type="number"
                  min={1}
                  max={info.maxGuests}
                  className="public-menu-notes"
                  value={guestCount}
                  onChange={(e) => setGuestCount(Number(e.target.value) || 1)}
                />
              </label>
              <label className="public-menu-mode-hint" style={{ display: "block" }}>
                Date
                <input
                  type="date"
                  className="public-menu-notes"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <label className="public-menu-mode-hint" style={{ display: "block" }}>
                Preferred time
                <input
                  type="time"
                  className="public-menu-notes"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </label>
              <label className="public-menu-mode-hint" style={{ display: "block" }}>
                Notes (optional)
                <textarea
                  className="public-menu-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  placeholder="Birthday, high chair, outdoor seating…"
                />
              </label>
            </div>
          </section>

          {menuToken ? (
            <section className="public-menu-panel">
              <h2>Select dishes (optional)</h2>
              <p className="public-menu-panel-lead">
                Browse the menu and add what you&apos;d like ready when you arrive. Staff will
                confirm with you — this is not a final order yet.
              </p>
              {menuQuery.isLoading ? (
                <p className="public-menu-panel-lead">Loading menu…</p>
              ) : null}
              {menuQuery.isError ? (
                <p className="public-menu-toast public-menu-toast-warn">
                  Menu could not be loaded. You can still submit the table request.
                </p>
              ) : null}

              {visibleCategories.length > 1 ? (
                <nav className="public-menu-chip-row" aria-label="Menu categories">
                  {visibleCategories.map((category) => (
                    <button
                      key={category.id}
                      type="button"
                      className={`public-menu-chip${
                        activeCategoryId === category.id ? " is-active" : ""
                      }`}
                      onClick={() => {
                        setActiveCategoryId(category.id);
                        document
                          .getElementById(`res-cat-${category.id}`)
                          ?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                    >
                      {category.name}
                    </button>
                  ))}
                </nav>
              ) : null}

              <main
                className="public-menu-main"
                style={{ paddingBottom: cart.length ? "5rem" : undefined }}
              >
                {visibleCategories.length === 0 && !menuQuery.isLoading ? (
                  <p className="public-menu-empty">No menu items are published yet.</p>
                ) : (
                  visibleCategories.map((category, index) => {
                    const catItems = itemsByCategory.get(category.id) ?? [];
                    const catImage = resolveImageUrl(category.imageUrl);
                    return (
                      <section
                        key={category.id}
                        id={`res-cat-${category.id}`}
                        className="public-menu-section"
                        style={{ animationDelay: `${Math.min(index, 6) * 0.04}s` }}
                      >
                        <div className="public-menu-section-head">
                          {catImage ? <img src={catImage} alt="" /> : null}
                          <h2>{category.name}</h2>
                        </div>
                        <ul className="public-menu-list">
                          {catItems.map((item) => {
                            const image = resolveImageUrl(item.imageUrl);
                            const variants = (item.variants ?? []).filter(
                              (v) => v.isActive !== false,
                            );
                            const showVariants = variants.length > 1;
                            return (
                              <li key={item.id} className="public-menu-item">
                                {image ? (
                                  <img className="public-menu-item-media" src={image} alt="" />
                                ) : (
                                  <div className="public-menu-item-fallback" aria-hidden>
                                    {businessLetter(item.name)}
                                  </div>
                                )}
                                <div className="public-menu-item-body">
                                  <div className="public-menu-item-top">
                                    <div className="min-w-0">
                                      <p className="public-menu-item-name">{item.name}</p>
                                      {item.secondaryName ? (
                                        <p className="public-menu-item-secondary" dir="auto">
                                          {item.secondaryName}
                                        </p>
                                      ) : null}
                                    </div>
                                    {item.featured ? (
                                      <span className="public-menu-featured">Featured</span>
                                    ) : null}
                                  </div>
                                  {showVariants ? (
                                    <div className="public-menu-variants">
                                      {variants.map((v) => (
                                        <button
                                          key={v.id ?? `${v.label}-${v.price}`}
                                          type="button"
                                          className="public-menu-variant"
                                          onClick={() => addToCart(item, v)}
                                        >
                                          {v.label} · {formatPrice(v.price)} +
                                        </button>
                                      ))}
                                    </div>
                                  ) : (
                                    <div className="public-menu-item-price-row">
                                      <p className="public-menu-price">
                                        {formatPrice(item.price)}
                                      </p>
                                      <button
                                        type="button"
                                        className="public-menu-add"
                                        onClick={() => addToCart(item)}
                                      >
                                        Add
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    );
                  })
                )}
              </main>

              {cart.length > 0 && !cartOpen ? (
                <button
                  type="button"
                  className="public-menu-cart-fab"
                  onClick={() => setCartOpen(true)}
                  aria-label={`Open cart, ${cartItemCount} items, ${formatPrice(cartTotal)}`}
                >
                  <span className="public-menu-cart-fab-count">{cartItemCount}</span>
                  <span className="public-menu-cart-fab-label">Cart</span>
                  <span className="public-menu-cart-fab-total">{formatPrice(cartTotal)}</span>
                </button>
              ) : null}

              {cart.length > 0 && cartOpen ? (
                <aside className="public-menu-cart is-open" aria-label="Selected dishes">
                  <button
                    type="button"
                    className="public-menu-cart-backdrop"
                    aria-label="Close cart"
                    onClick={() => setCartOpen(false)}
                  />
                  <div className="public-menu-cart-inner">
                    <div className="public-menu-cart-head">
                      <strong>Selected dishes</strong>
                      <div className="public-menu-cart-head-actions">
                        <span>{formatPrice(cartTotal)}</span>
                        <button
                          type="button"
                          className="public-menu-cart-close"
                          onClick={() => setCartOpen(false)}
                          aria-label="Close cart"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                    <ul className="public-menu-cart-list">
                      {cart.map((line) => (
                        <li key={line.key}>
                          <span>
                            {line.label} · {formatPrice(line.unitPrice)}
                          </span>
                          <span className="public-menu-cart-qty">
                            <button type="button" onClick={() => changeQty(line.key, -1)}>
                              −
                            </button>
                            {line.qty}
                            <button type="button" onClick={() => changeQty(line.key, 1)}>
                              +
                            </button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </aside>
              ) : null}
            </section>
          ) : (
            <p className="public-menu-panel-lead" style={{ padding: "0 1rem" }}>
              Menu browse is unavailable for this link — you can still request a table.
            </p>
          )}

          <section className="public-menu-panel">
            <button
              type="button"
              className="public-menu-btn"
              disabled={
                createMutation.isPending ||
                !guestName.trim() ||
                !guestPhone.trim() ||
                !preferredAt
              }
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending
                ? "Submitting…"
                : cart.length > 0
                  ? `Submit request · ${cart.length} dish${cart.length === 1 ? "" : "es"}`
                  : "Submit request (pending confirmation)"}
            </button>
          </section>
        </>
      ) : null}

      <section className="public-menu-panel">
        <h2>Check request status</h2>
        <p className="public-menu-panel-lead">
          Enter the reference from your submission.
        </p>
        <input
          className="public-menu-notes"
          value={lookupRef}
          onChange={(e) => setLookupRef(e.target.value)}
          placeholder="e.g. R-AB12CD34"
        />
        {statusQuery.data && (lookupRef.trim() || reference) ? (
          <div style={{ marginTop: "0.75rem" }}>
            <p className="public-menu-panel-lead">
              {statusQuery.data.status}: {statusQuery.data.message ?? "—"}
              {statusQuery.data.tableNumber ? ` · Table ${statusQuery.data.tableNumber}` : ""}
            </p>
            {statusQuery.data.lines?.length ? (
              <p className="public-menu-panel-lead">
                Dishes: {linesSummary(statusQuery.data.lines)}
              </p>
            ) : null}
          </div>
        ) : null}
        {statusQuery.isError ? (
          <p className="public-menu-toast public-menu-toast-warn">
            {(statusQuery.error as Error).message}
          </p>
        ) : null}
      </section>
    </div>
  );
}
