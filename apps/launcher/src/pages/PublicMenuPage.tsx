import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  PAYMENT_METHOD_LABELS,
  type MenuItem,
  type PaymentMethod,
} from "@platform/contracts";
import { getApiBaseUrl } from "../lib/apiBase";
import {
  createGuestOrder,
  createGuestServiceRequest,
  fetchGuestOrderStatus,
  submitGuestFeedback,
  submitGuestPay,
} from "../pops/api/guest";
import { fetchPublicRestaurantMenu } from "../pops/api/menu";
import "./publicMenu.css";

type CartLine = {
  key: string;
  menuItemId?: string;
  label: string;
  qty: number;
  unitPrice: number;
};

type PayRow = { id: string; method: PaymentMethod; amount: string };

type JourneyStep = "menu" | "status" | "pay" | "feedback" | "done";

const GUEST_PAY_METHODS: PaymentMethod[] = ["cash", "card", "wallet", "bank"];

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

function storageKey(menuToken: string, tableToken: string): string {
  return `guest-order:${menuToken}:${tableToken}`;
}

export function PublicMenuPage(): JSX.Element {
  const { menuToken = "", tableToken = "" } = useParams<{
    menuToken: string;
    tableToken?: string;
  }>();
  const hasTable = Boolean(tableToken.trim());
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [notes, setNotes] = useState("");
  const [step, setStep] = useState<JourneyStep>("menu");
  const [guestOrderToken, setGuestOrderToken] = useState<string | null>(null);
  const [orderRef, setOrderRef] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [googleReviewUrl, setGoogleReviewUrl] = useState<string | null>(null);
  const [payRows, setPayRows] = useState<PayRow[]>([
    { id: "p1", method: "cash", amount: "" },
  ]);
  const [payNote, setPayNote] = useState("");

  useEffect(() => {
    if (!hasTable || !menuToken.trim()) return;
    try {
      const raw = sessionStorage.getItem(storageKey(menuToken, tableToken));
      if (!raw) return;
      const parsed = JSON.parse(raw) as { guestOrderToken?: string; orderRef?: string; step?: JourneyStep };
      if (parsed.guestOrderToken) {
        setGuestOrderToken(parsed.guestOrderToken);
        setOrderRef(parsed.orderRef ?? parsed.guestOrderToken);
        setStep(parsed.step && parsed.step !== "menu" ? parsed.step : "status");
      }
    } catch {
      /* ignore */
    }
  }, [hasTable, menuToken, tableToken]);

  useEffect(() => {
    if (!hasTable || !menuToken.trim() || !guestOrderToken) return;
    try {
      sessionStorage.setItem(
        storageKey(menuToken, tableToken),
        JSON.stringify({ guestOrderToken, orderRef, step }),
      );
    } catch {
      /* ignore */
    }
  }, [hasTable, menuToken, tableToken, guestOrderToken, orderRef, step]);

  const menuQuery = useQuery({
    queryKey: ["public-menu", menuToken, tableToken || ""],
    enabled: Boolean(menuToken.trim()),
    queryFn: () => fetchPublicRestaurantMenu(menuToken, tableToken || undefined),
    staleTime: 30_000,
    retry: 1,
  });

  const statusQuery = useQuery({
    queryKey: ["guest-order-status", guestOrderToken],
    enabled: Boolean(guestOrderToken) && (step === "status" || step === "pay"),
    queryFn: () => fetchGuestOrderStatus(guestOrderToken!),
    refetchInterval: step === "status" ? 8_000 : false,
  });

  const categories = menuQuery.data?.categories ?? [];
  const items = menuQuery.data?.items ?? [];
  const guestMode = Boolean(menuQuery.data && !menuQuery.data.viewOnly && menuQuery.data.table);

  const itemsByCategory = useMemo(() => {
    const map = new Map<string, typeof items>();
    for (const item of items) {
      const list = map.get(item.categoryId) ?? [];
      list.push(item);
      map.set(item.categoryId, list);
    }
    return map;
  }, [items]);

  const visibleCategories = useMemo(
    () => categories.filter((c) => (itemsByCategory.get(c.id)?.length ?? 0) > 0),
    [categories, itemsByCategory],
  );

  const cartTotal = useMemo(
    () => cart.reduce((sum, line) => sum + line.qty * line.unitPrice, 0),
    [cart],
  );

  useEffect(() => {
    if (visibleCategories.length === 0) return;
    if (!activeCategoryId || !visibleCategories.some((c) => c.id === activeCategoryId)) {
      setActiveCategoryId(visibleCategories[0]?.id ?? null);
    }
  }, [visibleCategories, activeCategoryId]);

  useEffect(() => {
    if (visibleCategories.length === 0) return;
    const nodes = visibleCategories
      .map((c) => document.getElementById(`pm-cat-${c.id}`))
      .filter((n): n is HTMLElement => Boolean(n));
    if (nodes.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const top = visible[0]?.target.id?.replace(/^pm-cat-/, "");
        if (top) setActiveCategoryId(top);
      },
      { rootMargin: "-30% 0px -55% 0px", threshold: [0.1, 0.35, 0.6] },
    );
    for (const node of nodes) observer.observe(node);
    return () => observer.disconnect();
  }, [visibleCategories, menuQuery.dataUpdatedAt]);

  function scrollToCategory(categoryId: string): void {
    setActiveCategoryId(categoryId);
    document.getElementById(`pm-cat-${categoryId}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function addToCart(item: MenuItem, variant?: { label: string; price: number }): void {
    const unitPrice = variant?.price ?? item.price;
    const label = variant ? `${item.name} (${variant.label})` : item.name;
    const key = `${item.id}:${variant?.label ?? "default"}`;
    setCart((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) => (l.key === key ? { ...l, qty: Math.min(50, l.qty + 1) } : l));
      }
      return [
        ...prev,
        { key, menuItemId: item.id, label, qty: 1, unitPrice },
      ];
    });
    setActionMsg(null);
  }

  function changeQty(key: string, delta: number): void {
    setCart((prev) =>
      prev
        .map((l) => (l.key === key ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0),
    );
  }

  const placeOrderMutation = useMutation({
    mutationFn: () =>
      createGuestOrder({
        menuToken,
        tableToken,
        lines: cart.map((l) => ({
          menuItemId: l.menuItemId,
          label: l.label,
          qty: l.qty,
          unitPrice: l.unitPrice,
        })),
        notes: notes.trim() || undefined,
      }),
    onSuccess: (res) => {
      setGuestOrderToken(res.guestOrderToken);
      setOrderRef(res.orderRef);
      setCart([]);
      setNotes("");
      setStep("status");
      setActionMsg("Order sent to kitchen");
    },
    onError: (err: Error) => setActionMsg(err.message),
  });

  const callStaffMutation = useMutation({
    mutationFn: (kind: "call_waiter" | "request_bill" | "water" | "help") =>
      createGuestServiceRequest({ menuToken, tableToken, kind }),
    onSuccess: () => setActionMsg("Staff notified — someone will come shortly"),
    onError: (err: Error) => setActionMsg(err.message),
  });

  const dueTotal = statusQuery.data?.totalPkr ?? 0;
  const payAmounts = payRows.map((r) => Math.max(0, Math.floor(Number(r.amount) || 0)));
  const paySum = payAmounts.reduce((s, n) => s + n, 0);
  const payBalanced = dueTotal > 0 && paySum === dueTotal;

  useEffect(() => {
    if (step !== "pay" || dueTotal <= 0) return;
    setPayRows((prev) => {
      if (prev.length === 1 && !prev[0].amount) {
        return [{ ...prev[0], amount: String(dueTotal) }];
      }
      return prev;
    });
  }, [step, dueTotal]);

  function splitEven(parts: number): void {
    if (dueTotal <= 0 || parts < 2) return;
    const base = Math.floor(dueTotal / parts);
    const rows: PayRow[] = [];
    let left = dueTotal;
    for (let i = 0; i < parts; i++) {
      const amount = i === parts - 1 ? left : base;
      left -= amount;
      rows.push({
        id: `split-${i}-${Date.now()}`,
        method: GUEST_PAY_METHODS[i % GUEST_PAY_METHODS.length]!,
        amount: String(amount),
      });
    }
    setPayRows(rows);
  }

  const payMutation = useMutation({
    mutationFn: (action: "request_staff" | "settle") => {
      if (!guestOrderToken) throw new Error("No order to pay");
      if (!payBalanced) throw new Error(`Split must total ${formatPrice(dueTotal)}`);
      return submitGuestPay({
        menuToken,
        tableToken,
        guestOrderToken,
        action,
        payments: payRows.map((r, i) => ({
          method: r.method,
          amount: payAmounts[i] ?? 0,
        })),
        note: payNote.trim() || undefined,
      });
    },
    onSuccess: (res) => {
      setActionMsg(res.message);
      void statusQuery.refetch();
      if (res.paid) setStep("feedback");
    },
    onError: (err: Error) => setActionMsg(err.message),
  });

  const feedbackMutation = useMutation({
    mutationFn: () =>
      submitGuestFeedback({
        menuToken,
        tableToken,
        rating,
        comment: feedbackComment.trim() || undefined,
        orderRef: orderRef ?? undefined,
      }),
    onSuccess: (res) => {
      setGoogleReviewUrl(res.googleReviewUrl);
      setStep("done");
      setActionMsg(res.thankYouMessage);
      try {
        sessionStorage.removeItem(storageKey(menuToken, tableToken));
      } catch {
        /* ignore */
      }
    },
    onError: (err: Error) => setActionMsg(err.message),
  });

  if (!menuToken.trim()) {
    return (
      <div className="public-menu-state">
        <div>
          <h1>Menu not found</h1>
          <p>This QR link is missing a restaurant code.</p>
        </div>
      </div>
    );
  }

  if (menuQuery.isLoading) {
    return (
      <div className="public-menu-state">
        <div>
          <h1>Opening menu</h1>
          <p>Loading this restaurant’s dishes…</p>
        </div>
      </div>
    );
  }

  if (menuQuery.isError || !menuQuery.data) {
    return (
      <div className="public-menu-state">
        <div>
          <h1>Menu unavailable</h1>
          <p>
            {menuQuery.error instanceof Error
              ? menuQuery.error.message
              : "This restaurant menu could not be loaded."}
          </p>
        </div>
      </div>
    );
  }

  const data = menuQuery.data;
  const tableNumber = data.table?.number;

  return (
    <div className={`public-menu${guestMode ? " is-guest" : ""}`}>
      <header className="public-menu-hero">
        <div className="public-menu-hero-inner">
          <p className="public-menu-kicker">
            {guestMode
              ? `Table ${tableNumber ?? "—"} · Order here`
              : "Digital menu · View only"}
          </p>
          <h1 className="public-menu-title">{data.restaurantName}</h1>
          <p className="public-menu-sub">
            {guestMode
              ? `${data.branchName}. Order from your table, track kitchen status, call staff, then pay at counter.`
              : `${data.branchName}. Browse dishes and prices — ordering from this QR is not available.`}
          </p>
          {guestMode ? (
            <div className="public-menu-steps" aria-label="Guest journey">
              {(
                [
                  ["menu", "Order"],
                  ["status", "Status"],
                  ["pay", "Pay"],
                  ["feedback", "Review"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`public-menu-step${step === id || (id === "menu" && step === "menu") ? " is-active" : ""}${
                    guestOrderToken && id !== "menu" ? "" : id !== "menu" && !guestOrderToken ? " is-locked" : ""
                  }`}
                  disabled={id !== "menu" && !guestOrderToken && id !== "feedback"}
                  onClick={() => {
                    if (id === "menu") setStep("menu");
                    else if (guestOrderToken) setStep(id);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </header>

      {actionMsg ? <p className="public-menu-toast">{actionMsg}</p> : null}

      {guestMode && step === "status" && guestOrderToken ? (
        <section className="public-menu-panel">
          <h2>Order status</h2>
          {statusQuery.isLoading ? <p>Checking kitchen…</p> : null}
          {statusQuery.data ? (
            <>
              <p className="public-menu-status-label">{statusQuery.data.statusLabel}</p>
              <p className="public-menu-status-meta">
                Ref {statusQuery.data.orderRef} · {formatPrice(statusQuery.data.totalPkr)}
              </p>
              {statusQuery.data.readyHint ? (
                <p className="public-menu-status-hint">{statusQuery.data.readyHint}</p>
              ) : null}
            </>
          ) : null}
          <div className="public-menu-actions">
            <button
              type="button"
              className="public-menu-btn"
              disabled={callStaffMutation.isPending}
              onClick={() => callStaffMutation.mutate("call_waiter")}
            >
              Call staff
            </button>
            <button
              type="button"
              className="public-menu-btn public-menu-btn-secondary"
              onClick={() => setStep("pay")}
            >
              Ready to pay
            </button>
            <button
              type="button"
              className="public-menu-btn public-menu-btn-secondary"
              onClick={() => setStep("menu")}
            >
              Add more
            </button>
          </div>
        </section>
      ) : null}

      {guestMode && step === "pay" ? (
        <section className="public-menu-panel">
          <h2>Payment</h2>
          <p>
            {statusQuery.data?.paid
              ? "This bill is already paid."
              : data.paymentHint ??
                "Pay at table / counter, or record a split. Online JazzCash gateway comes next."}
          </p>
          <p className="public-menu-status-meta">Amount due · {formatPrice(dueTotal)}</p>

          {statusQuery.data?.paid ? (
            <div className="public-menu-actions">
              <button type="button" className="public-menu-btn" onClick={() => setStep("feedback")}>
                Leave feedback
              </button>
            </div>
          ) : (
            <>
              <div className="public-menu-pay-tools">
                <button type="button" className="public-menu-btn public-menu-btn-secondary" onClick={() => splitEven(2)}>
                  Split 2 ways
                </button>
                <button type="button" className="public-menu-btn public-menu-btn-secondary" onClick={() => splitEven(3)}>
                  Split 3 ways
                </button>
                <button type="button" className="public-menu-btn public-menu-btn-secondary" onClick={() => splitEven(4)}>
                  Split 4 ways
                </button>
              </div>

              <ul className="public-menu-pay-rows">
                {payRows.map((row, index) => (
                  <li key={row.id}>
                    <select
                      value={row.method}
                      onChange={(e) => {
                        const method = e.target.value as PaymentMethod;
                        setPayRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, method } : r)),
                        );
                      }}
                    >
                      {GUEST_PAY_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {PAYMENT_METHOD_LABELS[m]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={row.amount}
                      onChange={(e) => {
                        const amount = e.target.value;
                        setPayRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, amount } : r)),
                        );
                      }}
                      aria-label={`Amount for payment ${index + 1}`}
                    />
                    {payRows.length > 1 ? (
                      <button
                        type="button"
                        className="public-menu-pay-remove"
                        onClick={() => setPayRows((prev) => prev.filter((r) => r.id !== row.id))}
                      >
                        Remove
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>

              <div className="public-menu-pay-tools">
                <button
                  type="button"
                  className="public-menu-btn public-menu-btn-secondary"
                  onClick={() =>
                    setPayRows((prev) => [
                      ...prev,
                      { id: `p-${Date.now()}`, method: "card", amount: "0" },
                    ])
                  }
                >
                  Add split line
                </button>
                <span className={`public-menu-pay-sum${payBalanced ? " is-ok" : ""}`}>
                  Entered {formatPrice(paySum)}
                  {payBalanced ? " · balanced" : ` · need ${formatPrice(dueTotal)}`}
                </span>
              </div>

              <textarea
                className="public-menu-notes"
                placeholder="Note for staff (optional) — e.g. card machine / bank ref"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                rows={2}
              />

              <p className="public-menu-status-hint">
                Online JazzCash / EasyPaisa checkout is not live yet — use Wallet or Bank transfer
                for digital pay, or Card/Cash with staff.
              </p>

              <div className="public-menu-actions">
                <button
                  type="button"
                  className="public-menu-btn"
                  disabled={!payBalanced || payMutation.isPending}
                  onClick={() => payMutation.mutate("request_staff")}
                >
                  {payMutation.isPending ? "Sending…" : "Ask staff to collect"}
                </button>
                <button
                  type="button"
                  className="public-menu-btn public-menu-btn-secondary"
                  disabled={!payBalanced || payMutation.isPending}
                  onClick={() => payMutation.mutate("settle")}
                >
                  Record payment now
                </button>
                <button
                  type="button"
                  className="public-menu-btn public-menu-btn-secondary"
                  disabled
                  title="Gateway coming soon"
                >
                  Online pay (soon)
                </button>
                <button
                  type="button"
                  className="public-menu-btn public-menu-btn-secondary"
                  onClick={() => setStep("feedback")}
                >
                  Skip to feedback
                </button>
              </div>
            </>
          )}
        </section>
      ) : null}

      {guestMode && step === "feedback" ? (
        <section className="public-menu-panel">
          <h2>How was your visit?</h2>
          <div className="public-menu-rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={`public-menu-star${rating >= n ? " is-on" : ""}`}
                onClick={() => setRating(n)}
              >
                {n}★
              </button>
            ))}
          </div>
          <textarea
            className="public-menu-notes"
            placeholder="Optional comment…"
            value={feedbackComment}
            onChange={(e) => setFeedbackComment(e.target.value)}
            rows={3}
          />
          <div className="public-menu-actions">
            <button
              type="button"
              className="public-menu-btn"
              disabled={feedbackMutation.isPending}
              onClick={() => feedbackMutation.mutate()}
            >
              {feedbackMutation.isPending ? "Sending…" : "Submit feedback"}
            </button>
          </div>
        </section>
      ) : null}

      {guestMode && step === "done" ? (
        <section className="public-menu-panel">
          <h2>Thank you</h2>
          <p>{actionMsg ?? "Thanks for dining with us."}</p>
          {googleReviewUrl ? (
            <a className="public-menu-btn" href={googleReviewUrl} target="_blank" rel="noreferrer">
              Leave a Google review
            </a>
          ) : null}
        </section>
      ) : null}

      {(step === "menu" || !guestMode) && visibleCategories.length > 1 ? (
        <nav className="public-menu-chip-row" aria-label="Menu categories">
          {visibleCategories.map((category) => (
            <button
              key={category.id}
              type="button"
              className={`public-menu-chip${activeCategoryId === category.id ? " is-active" : ""}`}
              onClick={() => scrollToCategory(category.id)}
            >
              {category.name}
            </button>
          ))}
        </nav>
      ) : null}

      {(step === "menu" || !guestMode) ? (
        <main className="public-menu-main">
          {visibleCategories.length === 0 ? (
            <p className="public-menu-empty">No menu items are published yet.</p>
          ) : (
            visibleCategories.map((category, index) => {
              const catItems = itemsByCategory.get(category.id) ?? [];
              const catImage = resolveImageUrl(category.imageUrl);
              return (
                <section
                  key={category.id}
                  id={`pm-cat-${category.id}`}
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
                      const variants = (item.variants ?? []).filter((v) => v.isActive !== false);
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
                                    disabled={!guestMode}
                                    onClick={() => guestMode && addToCart(item, v)}
                                  >
                                    {v.label} · {formatPrice(v.price)}
                                    {guestMode ? " +" : ""}
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <div className="public-menu-item-price-row">
                                <p className="public-menu-price">{formatPrice(item.price)}</p>
                                {guestMode ? (
                                  <button
                                    type="button"
                                    className="public-menu-add"
                                    onClick={() => addToCart(item)}
                                  >
                                    Add
                                  </button>
                                ) : null}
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

          <p className="public-menu-footer">
            {guestMode
              ? `Table ${tableNumber} · guest ordering · powered for dine-in`
              : "Unique restaurant QR · menu view only · powered for walk-in browsing"}
          </p>
        </main>
      ) : null}

      {guestMode && step === "menu" && cart.length > 0 ? (
        <aside className="public-menu-cart" aria-label="Your order">
          <div className="public-menu-cart-inner">
            <div className="public-menu-cart-head">
              <strong>Your order</strong>
              <span>{formatPrice(cartTotal)}</span>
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
            <textarea
              className="public-menu-notes"
              placeholder="Notes for kitchen (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
            <button
              type="button"
              className="public-menu-btn"
              disabled={placeOrderMutation.isPending}
              onClick={() => placeOrderMutation.mutate()}
            >
              {placeOrderMutation.isPending ? "Sending…" : "Send to kitchen"}
            </button>
          </div>
        </aside>
      ) : null}
    </div>
  );
}
