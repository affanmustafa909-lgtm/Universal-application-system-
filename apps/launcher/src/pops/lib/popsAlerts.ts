import type { GuestStaffServiceRequest, KitchenTicket } from "@platform/contracts";
import type { InventoryDashboard } from "@platform/contracts";

export const KITCHEN_SLOW_WARN_MINS = 15;
export const KITCHEN_SLOW_ALERT_MINS = 20;

export type PopsAlertTone = "info" | "warning" | "danger";

export type PopsAlertKind =
  | "new_order"
  | "order_ready"
  | "order_paid"
  | "kitchen_slow"
  | "low_stock"
  | "print_failed"
  | "print_slow"
  | "print_stuck"
  | "print_timeout"
  | "guest_call";

export type PopsAlert = {
  id: string;
  kind: PopsAlertKind;
  tone: PopsAlertTone;
  title: string;
  message: string;
  href?: string;
  at: string;
};

const GUEST_CALL_TITLES: Record<GuestStaffServiceRequest["kind"], string> = {
  call_waiter: "Table calling staff",
  request_bill: "Guest ready to pay",
  water: "Water requested",
  help: "Help requested",
};

/**
 * Floor-wide: every logged-in restaurant staff sees table calls in Alerts / Waiter.
 * Assignment is shown as a label only — never hide the ping from the rest of the floor.
 */
export function guestCallVisibleToUser(
  _call: GuestStaffServiceRequest,
  _userId: string | undefined,
  _role: string | undefined,
): boolean {
  return true;
}

export function guestCallAlerts(
  calls: GuestStaffServiceRequest[],
  opts: { userId?: string; role?: string },
): PopsAlert[] {
  return calls
    .filter((call) => call.status === "open" || call.status === "acked")
    .filter((call) => guestCallVisibleToUser(call, opts.userId, opts.role))
    .map((call) => {
      const routed =
        call.routeTarget === "waiter" && call.assignedWaiterName
          ? ` → ${call.assignedWaiterName}`
          : " → Floor / system";
      return {
        id: `guest-call-${call.id}`,
        kind: "guest_call" as const,
        tone: call.kind === "help" || call.kind === "request_bill" ? ("warning" as const) : ("info" as const),
        title: GUEST_CALL_TITLES[call.kind] ?? "Guest call",
        message: `Table ${call.tableNumber}${routed}${call.note ? ` · ${call.note}` : ""}`,
        href: "/pops/waiter",
        at: call.createdAt,
      };
    });
}

export function kitchenAlertsFromTickets(tickets: KitchenTicket[]): PopsAlert[] {
  const alerts: PopsAlert[] = [];
  const now = new Date().toISOString();

  for (const ticket of tickets) {
    if (ticket.status === "done") continue;
    // Ignore very stale open tickets (bad data / forgotten KOTs) so they don't spam toasts.
    if (ticket.mins > 24 * 60) continue;

    if (ticket.mins >= KITCHEN_SLOW_ALERT_MINS) {
      alerts.push({
        id: `kitchen-slow-${ticket.id}`,
        kind: "kitchen_slow",
        tone: "danger",
        title: "Kitchen delay",
        message: `${ticket.ticketRef} · ${ticket.stationLabel} — ${ticket.mins} min waiting`,
        href: "/pops/kitchen",
        at: now,
      });
    } else if (ticket.mins >= KITCHEN_SLOW_WARN_MINS) {
      alerts.push({
        id: `kitchen-warn-${ticket.id}`,
        kind: "kitchen_slow",
        tone: "warning",
        title: "Order taking long",
        message: `${ticket.ticketRef} · ${ticket.stationLabel} — ${ticket.mins} min in kitchen`,
        href: "/pops/kitchen",
        at: now,
      });
    }
  }

  return alerts.sort((a, b) => {
    const toneRank = { danger: 0, warning: 1, info: 2 };
    return toneRank[a.tone] - toneRank[b.tone];
  });
}

export function newOrderAlert(ticket: KitchenTicket): PopsAlert {
  return {
    id: `new-order-${ticket.id}`,
    kind: "new_order",
    tone: "info",
    title: "New order",
    message: `${ticket.ticketRef} · ${ticket.stationLabel} — ${ticket.itemsSummary.split(" · Delivery")[0]}`,
    href: "/pops/kitchen",
    at: ticket.createdAt,
  };
}

/** Toast / bell alert when kitchen marks the waiter's ticket ready for pickup. */
export function orderReadyAlert(ticket: KitchenTicket): PopsAlert {
  return {
    id: `order-ready-${ticket.id}`,
    kind: "order_ready",
    tone: "info",
    title: "Order ready",
    message: `${ticket.ticketRef} · ${ticket.stationLabel} is ready for pickup`,
    href: "/pops/waiter",
    at: new Date().toISOString(),
  };
}

/** Toast when the waiter's order is paid / moved to Done. */
export function orderPaidAlert(ticket: KitchenTicket): PopsAlert {
  return {
    id: `order-paid-${ticket.id}`,
    kind: "order_paid",
    tone: "info",
    title: "Order paid · Done",
    message: `${ticket.ticketRef} · ${ticket.stationLabel} is paid and completed`,
    href: "/pops/waiter",
    at: new Date().toISOString(),
  };
}

/** Persistent ready alerts for the waiter who took the order. */
export function waiterReadyAlerts(
  tickets: KitchenTicket[],
  opts: { userId?: string },
): PopsAlert[] {
  if (!opts.userId) return [];
  return tickets
    .filter((t) => t.status === "ready" && t.createdById === opts.userId)
    .map((t) => orderReadyAlert(t));
}

export function inventoryAlertsFromDashboard(dashboard: InventoryDashboard): PopsAlert[] {
  return dashboard.alerts.map((alert, index) => {
    const isOut = alert.type.toLowerCase().includes("out");
    const tone: PopsAlertTone =
      alert.severity === "danger" ? "danger" : alert.severity === "warning" ? "warning" : "info";

    return {
      id: `stock-${index}-${alert.message}`,
      kind: "low_stock",
      tone,
      title: isOut ? "Out of stock" : "Low stock",
      message: alert.message,
      href: "/pops/inventory/ingredients",
      at: new Date().toISOString(),
    };
  });
}

export function mergeAlerts(...groups: PopsAlert[][]): PopsAlert[] {
  const seen = new Set<string>();
  const merged: PopsAlert[] = [];

  for (const group of groups) {
    for (const alert of group) {
      if (seen.has(alert.id)) continue;
      seen.add(alert.id);
      merged.push(alert);
    }
  }

  const toneRank: Record<PopsAlertTone, number> = { danger: 0, warning: 1, info: 2 };
  const kindRank: Record<PopsAlertKind, number> = {
    guest_call: 0,
    order_ready: 1,
    order_paid: 2,
    print_failed: 3,
    print_stuck: 4,
    print_slow: 5,
    print_timeout: 6,
    kitchen_slow: 7,
    low_stock: 8,
    new_order: 9,
  };

  return merged.sort((a, b) => {
    const toneDiff = toneRank[a.tone] - toneRank[b.tone];
    if (toneDiff !== 0) return toneDiff;
    return kindRank[a.kind] - kindRank[b.kind];
  });
}
