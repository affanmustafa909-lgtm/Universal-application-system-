import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import {
  PAYMENT_METHOD_LABELS,
  type GuestOrderMode,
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

const METHOD_HINTS: Record<PaymentMethod, string> = {
  cash: "Pay cash at table or counter",
  card: "Card machine with staff",
  wallet: "JazzCash / EasyPaisa wallet transfer",
  bank: "Bank transfer — share reference in note",
};

const STATUS_STEPS = [
  { id: "new", label: "Received", hint: "Kitchen has your order" },
  { id: "cooking", label: "Cooking", hint: "Being prepared" },
  { id: "ready", label: "Ready", hint: "Waiter bringing your order" },
  { id: "done", label: "Delivered", hint: "Served to your table" },
] as const;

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
  const queryClient = useQueryClient();
  const hasTable = Boolean(tableToken.trim());
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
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
  const [orderMode, setOrderMode] = useState<GuestOrderMode>("dine-in");
  const [staffPin, setStaffPin] = useState("");
  const [geoHint, setGeoHint] = useState<string | null>(null);

  async function captureGuestSecurity(): Promise<{
    staffPin?: string;
    clientLat?: number;
    clientLng?: number;
  }> {
    const security = menuQuery.data?.security;
    const out: { staffPin?: string; clientLat?: number; clientLng?: number } = {};
    if (security?.pinRequired) {
      if (!/^\d{4,8}$/.test(staffPin.trim())) {
        throw new Error("Enter today's staff PIN (4–8 digits)");
      }
      out.staffPin = staffPin.trim();
    }
    if (security?.geoRequired) {
      setGeoHint("Checking location…");
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error("Location not available on this device"));
          return;
        }
        navigator.geolocation.getCurrentPosition(
          resolve,
          () => reject(new Error("Allow location access to order near the restaurant")),
          { enableHighAccuracy: true, timeout: 12_000 },
        );
      });
      out.clientLat = pos.coords.latitude;
      out.clientLng = pos.coords.longitude;
      setGeoHint(null);
    }
    return out;
  }

  useEffect(() => {
    if (!hasTable || !menuToken.trim()) return;
    try {
      const raw = sessionStorage.getItem(storageKey(menuToken, tableToken));
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        guestOrderToken?: string;
        orderRef?: string;
        step?: JourneyStep;
        orderMode?: GuestOrderMode;
      };
      if (parsed.orderMode === "takeaway" || parsed.orderMode === "dine-in") {
        setOrderMode(parsed.orderMode);
      }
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
    if (!hasTable || !menuToken.trim()) return;
    try {
      sessionStorage.setItem(
        storageKey(menuToken, tableToken),
        JSON.stringify({ guestOrderToken, orderRef, step, orderMode }),
      );
    } catch {
      /* ignore */
    }
  }, [hasTable, menuToken, tableToken, guestOrderToken, orderRef, step, orderMode]);

  const menuQuery = useQuery({
    queryKey: ["public-menu", menuToken, tableToken || ""],
    enabled: Boolean(menuToken.trim()),
    queryFn: () => fetchPublicRestaurantMenu(menuToken, tableToken || undefined),
    staleTime: 8_000,
    refetchInterval: hasTable ? 8_000 : false,
    retry: 1,
  });

  const statusQuery = useQuery({
    queryKey: ["guest-order-status", guestOrderToken],
    enabled: Boolean(guestOrderToken) && (step === "status" || step === "pay"),
    queryFn: () => fetchGuestOrderStatus(guestOrderToken!),
    refetchInterval: step === "status" ? 4_000 : step === "pay" ? 8_000 : false,
  });

  const categories = menuQuery.data?.categories ?? [];
  const items = menuQuery.data?.items ?? [];
  const guestMode = Boolean(menuQuery.data && !menuQuery.data.viewOnly && menuQuery.data.table);

  // After pay, drop local session so the next guest starts clean on a free table.
  useEffect(() => {
    if (!statusQuery.data?.paid || !guestOrderToken) return;
    try {
      if (hasTable && menuToken.trim()) {
        sessionStorage.removeItem(storageKey(menuToken, tableToken));
      }
    } catch {
      /* ignore */
    }
    setGuestOrderToken(null);
    setOrderRef(null);
    void queryClient.invalidateQueries({ queryKey: ["public-menu", menuToken, tableToken || ""] });
    if (step === "status" || step === "pay") setStep("feedback");
  }, [
    statusQuery.data?.paid,
    guestOrderToken,
    hasTable,
    menuToken,
    tableToken,
    queryClient,
    step,
  ]);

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
    // Keep browsing — cart panel opens only when guest taps the cart button.
    setCartOpen(false);
    setActionMsg(null);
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

  const placeOrderMutation = useMutation({
    mutationFn: async () => {
      const sec = await captureGuestSecurity();
      return createGuestOrder({
        menuToken,
        tableToken,
        orderMode,
        ...(guestOrderToken ? { guestOrderToken } : {}),
        lines: cart.map((l) => ({
          menuItemId: l.menuItemId,
          label: l.label,
          qty: l.qty,
          unitPrice: l.unitPrice,
        })),
        notes: notes.trim() || undefined,
        idempotencyKey:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `idemp-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        ...sec,
      });
    },
    onSuccess: (res) => {
      setGuestOrderToken(res.guestOrderToken);
      setOrderRef(res.orderRef);
      setCart([]);
      setCartOpen(false);
      setNotes("");
      setStep("status");
      void queryClient.invalidateQueries({ queryKey: ["public-menu", menuToken, tableToken || ""] });
      const modeLabel = res.orderMode === "takeaway" ? "Takeaway" : "Dine-in";
      setActionMsg(
        res.priority === "priority"
          ? `${modeLabel} order updated — kitchen marked as priority`
          : `${modeLabel} order sent to kitchen`,
      );
    },
    onError: (err: Error) => setActionMsg(err.message),
  });

  const callStaffMutation = useMutation({
    mutationFn: async (kind: "call_waiter" | "request_bill" | "water" | "help") => {
      const sec = await captureGuestSecurity();
      return createGuestServiceRequest({ menuToken, tableToken, kind, ...sec });
    },
    onSuccess: () => {
      setActionMsg("Staff notified — someone will come shortly");
      void queryClient.invalidateQueries({ queryKey: ["guest-order-status", guestOrderToken] });
    },
    onError: (err: Error) => setActionMsg(err.message),
  });

  const staffCall = statusQuery.data?.staffCall ?? null;
  const staffCallBanner = staffCall
    ? staffCall.status === "acked"
      ? "Waiter is on the way to your table"
      : "Staff notified — someone will come shortly"
    : null;

  useEffect(() => {
    if (staffCall) setActionMsg(null);
  }, [staffCall]);

  const dueTotal = statusQuery.data?.totalPkr ?? 0;
  const payAmounts = payRows.map((r) => Math.max(0, Math.floor(Number(r.amount) || 0)));
  const paySum = payAmounts.reduce((s, n) => s + n, 0);
  const payBalanced = dueTotal > 0 && paySum === dueTotal;

  useEffect(() => {
    if (step !== "pay" || dueTotal <= 0) return;
    // Single tender always defaults to the full bill (re-sync if total changes after add-more).
    setPayRows((prev) => {
      if (prev.length !== 1) return prev;
      const current = Math.floor(Number(prev[0].amount) || 0);
      if (current === dueTotal) return prev;
      return [{ ...prev[0], amount: String(dueTotal) }];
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
    mutationFn: async (action: "request_staff" | "settle") => {
      if (!guestOrderToken) throw new Error("No order to pay");
      if (!payBalanced) throw new Error(`Split must total ${formatPrice(dueTotal)}`);
      const sec = await captureGuestSecurity();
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
        ...sec,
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
  const showBranding = data.showBranding !== false;
  const tableBooked = guestMode && data.tableStatus === "booked";
  const ownsSession =
    Boolean(guestOrderToken) &&
    (!data.activeOrderRef || guestOrderToken === data.activeOrderRef);
  const tableBusyForNewGuest = Boolean(tableBooked && !ownsSession);
  const canPlaceOrder = orderMode === "takeaway" || !tableBusyForNewGuest;
  const kitchenStatus = statusQuery.data?.status ?? "new";
  const statusOrder = STATUS_STEPS.map((s) => s.id);
  const currentStatusIdx = statusOrder.indexOf(kitchenStatus);
  const primaryMethod = payRows[0]?.method ?? "cash";

  function selectPrimaryMethod(method: PaymentMethod): void {
    if (payRows.length <= 1) {
      setPayRows([{ id: "p1", method, amount: dueTotal > 0 ? String(dueTotal) : "" }]);
      return;
    }
    setPayRows((prev) => prev.map((r, i) => (i === 0 ? { ...r, method } : r)));
  }

  return (
    <div className={`public-menu${guestMode ? " is-guest" : ""}`}>
      <header className="public-menu-hero">
        <div className="public-menu-hero-inner">
          <div className="public-menu-brand-row">
            {guestMode ? (
              <span className="public-menu-table-badge">Table {tableNumber ?? "—"}</span>
            ) : (
              <span className="public-menu-view-badge">View only</span>
            )}
            {guestMode && tableBooked ? (
              <span className="public-menu-table-badge public-menu-table-busy">
                {ownsSession ? "Your order" : "Table in use"}
              </span>
            ) : null}
          </div>
          {showBranding ? <h1 className="public-menu-title">{data.restaurantName}</h1> : null}
          <p className="public-menu-sub">
            {guestMode
              ? tableBusyForNewGuest
                ? "This table has an open order — you can browse the menu. Ordering unlocks after payment, or continue on the phone that ordered."
                : "Order from your seat, follow kitchen status, call staff, then pay."
              : "Browse dishes and prices — ordering is only on table QR codes."}
          </p>
          {showBranding ? <p className="public-menu-branch">{data.branchName}</p> : null}
        </div>
      </header>

      {guestMode && tableBusyForNewGuest && step === "menu" ? (
        <p className="public-menu-toast public-menu-toast-warn">
          Table booked{data.activeOrderRef ? ` · ${data.activeOrderRef}` : ""} — browse only until
          paid. Takeaway is still available.
        </p>
      ) : null}

      {guestMode ? (
        <nav className="public-menu-journey" aria-label="Guest journey">
          <ol className="public-menu-journey-list">
            {(
              [
                ["menu", "Order"],
                ["status", "Status"],
                ["pay", "Pay"],
                ["feedback", "Review"],
              ] as const
            ).map(([id, label], index) => {
              const locked = id !== "menu" && !guestOrderToken && id !== "feedback";
              return (
                <li key={id} className="public-menu-journey-item">
                  <button
                    type="button"
                    className={`public-menu-journey-btn${step === id ? " is-active" : ""}`}
                    disabled={locked}
                    onClick={() => {
                      if (id === "menu") setStep("menu");
                      else if (guestOrderToken || id === "feedback") setStep(id);
                    }}
                  >
                    <span className="public-menu-journey-num">0{index + 1}</span>
                    <span className="public-menu-journey-label">{label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      ) : null}

      {staffCallBanner || actionMsg ? (
        <p className="public-menu-toast">{staffCallBanner ?? actionMsg}</p>
      ) : null}

      {guestMode && step === "status" && guestOrderToken ? (
        <section className="public-menu-panel">
          <h2>Order status</h2>
          <p className="public-menu-panel-lead">
            {statusQuery.data
              ? `Ref ${statusQuery.data.orderRef} · ${
                  statusQuery.data.orderMode === "takeaway" ? "Takeaway" : "Dine-in"
                } · ${formatPrice(statusQuery.data.totalPkr)}${
                  statusQuery.data.priority === "priority" ? " · Priority" : ""
                }`
              : "Checking kitchen…"}
          </p>

          {statusQuery.data?.lines?.length ? (
            <div className="public-menu-order-block">
              <h3 className="public-menu-order-heading">Your order</h3>
              <ul className="public-menu-order-lines">
                {statusQuery.data.lines.map((line, idx) => (
                  <li key={`${line.label}-${idx}`}>
                    <span className="public-menu-order-line-main">
                      <strong>{line.qty}×</strong> {line.label}
                    </span>
                    <span className="public-menu-order-line-price">
                      {formatPrice(line.qty * line.unitPrice)}
                    </span>
                  </li>
                ))}
              </ul>
              {statusQuery.data.notes ? (
                <p className="public-menu-order-notes">Note: {statusQuery.data.notes}</p>
              ) : null}
              <p className="public-menu-order-total">
                <span>Total</span>
                <strong>{formatPrice(statusQuery.data.totalPkr)}</strong>
              </p>
            </div>
          ) : statusQuery.isLoading ? (
            <p className="public-menu-panel-lead">Loading your items…</p>
          ) : null}

          <ul className="public-menu-status-list">
            {STATUS_STEPS.map((s, idx) => {
              const done = currentStatusIdx > idx;
              const current = currentStatusIdx === idx;
              return (
                <li
                  key={s.id}
                  className={done ? "is-done" : current ? "is-current" : undefined}
                >
                  <span className="public-menu-status-dot" aria-hidden />
                  <div>
                    <strong>{s.label}</strong>
                    <span>{current && statusQuery.data?.readyHint ? statusQuery.data.readyHint : s.hint}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="public-menu-actions">
            <button
              type="button"
              className="public-menu-btn"
              disabled={callStaffMutation.isPending || Boolean(staffCall)}
              onClick={() => callStaffMutation.mutate("call_waiter")}
            >
              {staffCall
                ? staffCall.status === "acked"
                  ? "Waiter on the way"
                  : "Staff called"
                : "Call staff"}
            </button>
            <button
              type="button"
              className="public-menu-btn public-menu-btn-accent"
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
          <p className="public-menu-panel-lead">
            {statusQuery.data?.paid
              ? "This bill is already paid."
              : "Pick a method from the list, or split the bill across methods."}
          </p>

          <div className="public-menu-due">
            <span>Amount due</span>
            <strong>{formatPrice(dueTotal)}</strong>
          </div>

          {statusQuery.data?.paid ? (
            <div className="public-menu-actions">
              <button type="button" className="public-menu-btn" onClick={() => setStep("feedback")}>
                Leave feedback
              </button>
            </div>
          ) : (
            <>
              <ul className="public-menu-method-list" aria-label="Payment methods">
                {GUEST_PAY_METHODS.map((m) => (
                  <li key={m}>
                    <button
                      type="button"
                      className={`public-menu-method${primaryMethod === m ? " is-selected" : ""}`}
                      onClick={() => selectPrimaryMethod(m)}
                    >
                      <span>
                        <strong>{PAYMENT_METHOD_LABELS[m]}</strong>
                        <small>{METHOD_HINTS[m]}</small>
                      </span>
                      {primaryMethod === m ? (
                        <span className="public-menu-method-check">Selected</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>

              <div className="public-menu-split-head">
                <h3>Split list</h3>
                <div className="public-menu-pay-tools">
                  <button type="button" className="public-menu-btn public-menu-btn-secondary" onClick={() => splitEven(2)}>
                    2 ways
                  </button>
                  <button type="button" className="public-menu-btn public-menu-btn-secondary" onClick={() => splitEven(3)}>
                    3 ways
                  </button>
                  <button type="button" className="public-menu-btn public-menu-btn-secondary" onClick={() => splitEven(4)}>
                    4 ways
                  </button>
                  <button
                    type="button"
                    className="public-menu-btn public-menu-btn-secondary"
                    onClick={() => {
                      const entered = payRows.reduce(
                        (s, r) => s + Math.max(0, Math.floor(Number(r.amount) || 0)),
                        0,
                      );
                      const remaining = Math.max(0, dueTotal - entered);
                      setPayRows((prev) => [
                        ...prev,
                        {
                          id: `p-${Date.now()}`,
                          method: "card",
                          amount: String(remaining > 0 ? remaining : 0),
                        },
                      ]);
                    }}
                  >
                    Add line
                  </button>
                </div>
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
                    ) : (
                      <span />
                    )}
                  </li>
                ))}
              </ul>

              <p className={`public-menu-pay-sum${payBalanced ? " is-ok" : ""}`}>
                Entered {formatPrice(paySum)} / {formatPrice(dueTotal)}
                {payBalanced
                  ? " · balanced"
                  : paySum < dueTotal
                    ? ` · still need ${formatPrice(dueTotal - paySum)}`
                    : ` · ${formatPrice(paySum - dueTotal)} over`}
              </p>

              <textarea
                className="public-menu-notes"
                placeholder="Note for staff (optional) — card machine / bank ref"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                rows={2}
              />

              {(menuQuery.data?.security?.pinRequired ||
                menuQuery.data?.security?.geoRequired) && (
                <div className="public-menu-security">
                  <h3>Security check</h3>
                  {menuQuery.data.security.pinRequired ? (
                    <label className="public-menu-security-field">
                      Today&apos;s staff PIN
                      <input
                        type="password"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={staffPin}
                        onChange={(e) => setStaffPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
                        placeholder="4–8 digits from staff"
                      />
                    </label>
                  ) : null}
                  {menuQuery.data.security.geoRequired ? (
                    <p className="public-menu-security-hint">
                      Payment requires GPS within {menuQuery.data.security.geoRadiusM}m of the
                      restaurant.
                      {geoHint ? ` ${geoHint}` : ""}
                    </p>
                  ) : null}
                </div>
              )}

              <p className="public-menu-online-note">
                Online JazzCash checkout is coming soon. For now use Wallet / Bank from the list,
                or Cash / Card with staff.
              </p>

              <div className="public-menu-actions">
                <button
                  type="button"
                  className="public-menu-btn"
                  disabled={!payBalanced || payMutation.isPending}
                  onClick={() => payMutation.mutate("request_staff")}
                >
                  {payMutation.isPending ? "Calling staff…" : "Ask staff to collect"}
                </button>
                <button
                  type="button"
                  className="public-menu-btn public-menu-btn-accent"
                  disabled={!payBalanced || payMutation.isPending}
                  onClick={() => payMutation.mutate("settle")}
                >
                  Record payment now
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
          <p className="public-menu-panel-lead">Tap a rating, then send feedback.</p>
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
              ? `Table ${tableNumber} · guest ordering · dine-in or takeaway`
              : "Unique restaurant QR · menu view only · powered for walk-in browsing"}
          </p>
        </main>
      ) : null}

      {guestMode && step === "menu" && cart.length > 0 && !cartOpen ? (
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

      {guestMode && step === "menu" && cart.length > 0 && cartOpen ? (
        <aside className="public-menu-cart is-open" aria-label="Your order">
          <button
            type="button"
            className="public-menu-cart-backdrop"
            aria-label="Close cart"
            onClick={() => setCartOpen(false)}
          />
          <div className="public-menu-cart-inner">
            <div className="public-menu-cart-head">
              <strong>Your order</strong>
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
            <div className="public-menu-mode" role="group" aria-label="Order type">
              <button
                type="button"
                className={`public-menu-mode-btn${orderMode === "dine-in" ? " is-active" : ""}`}
                onClick={() => setOrderMode("dine-in")}
              >
                Dine-in
              </button>
              <button
                type="button"
                className={`public-menu-mode-btn${orderMode === "takeaway" ? " is-active" : ""}`}
                onClick={() => setOrderMode("takeaway")}
              >
                Takeaway
              </button>
            </div>
            <p className="public-menu-mode-hint">
              {orderMode === "takeaway"
                ? "Pickup at counter — kitchen sees Takeaway"
                : `Serve at Table ${tableNumber ?? "—"}`}
              {guestOrderToken ? " · Adding more marks this order Priority" : ""}
            </p>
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
            {!canPlaceOrder ? (
              <p className="public-menu-mode-hint">
                Dine-in is locked while this table is booked. Switch to Takeaway, or wait until the
                current order is paid.
              </p>
            ) : null}
            {(menuQuery.data?.security?.pinRequired ||
              menuQuery.data?.security?.geoRequired) && (
              <div className="public-menu-security">
                <h3>Security check</h3>
                {menuQuery.data.security.pinRequired ? (
                  <label className="public-menu-security-field">
                    Today&apos;s staff PIN
                    <input
                      type="password"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={staffPin}
                      onChange={(e) => setStaffPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
                      placeholder="4–8 digits from staff"
                    />
                  </label>
                ) : null}
                {menuQuery.data.security.geoRequired ? (
                  <p className="public-menu-security-hint">
                    Ordering requires GPS within {menuQuery.data.security.geoRadiusM}m of the
                    restaurant.
                    {geoHint ? ` ${geoHint}` : ""}
                  </p>
                ) : null}
              </div>
            )}
            <button
              type="button"
              className="public-menu-btn"
              disabled={placeOrderMutation.isPending || !canPlaceOrder}
              onClick={() => placeOrderMutation.mutate()}
            >
              {placeOrderMutation.isPending
                ? "Sending…"
                : guestOrderToken
                  ? `Add to ${orderMode === "takeaway" ? "takeaway" : "table"} order`
                  : `Send ${orderMode === "takeaway" ? "takeaway" : "dine-in"} order`}
            </button>
          </div>
        </aside>
      ) : null}
    </div>
  );
}
