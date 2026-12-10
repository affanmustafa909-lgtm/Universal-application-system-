import {
  guestCreateOrderResponseSchema,
  guestFeedbackResponseSchema,
  guestOrderStatusSchema,
  guestPayResponseSchema,
  guestStaffServiceRequestSchema,
  type GuestCreateOrder,
  type GuestCreateOrderResponse,
  type GuestFeedback,
  type GuestFeedbackResponse,
  type GuestOrderStatus,
  type GuestPay,
  type GuestPayResponse,
  type GuestServiceRequest,
  type GuestStaffServiceRequest,
  type UpdateGuestStaffServiceRequest,
} from "@platform/contracts";
import { platformFetch } from "@platform/auth-client";
import { authFetch } from "../../lib/authFetch";
import { getApiBaseUrl } from "../../lib/apiBase";

function publicUrl(path: string): string {
  return `${getApiBaseUrl().replace(/\/$/, "")}${path}`;
}

export async function createGuestOrder(
  input: GuestCreateOrder & {
    staffPin?: string;
    clientLat?: number;
    clientLng?: number;
    idempotencyKey?: string;
  },
): Promise<GuestCreateOrderResponse> {
  const res = await platformFetch(publicUrl("/v1/public/table-orders"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const msg = err?.message;
    throw new Error(Array.isArray(msg) ? msg.join(", ") : msg ?? `Order failed: ${res.status}`);
  }
  const raw = (await res.json()) as Record<string, unknown>;
  // Tolerate older API payloads that omit orderMode / priority.
  return guestCreateOrderResponseSchema.parse({
    ...raw,
    orderMode: raw.orderMode ?? "dine-in",
    priority: raw.priority ?? "normal",
  });
}

export async function fetchGuestOrderStatus(guestOrderToken: string): Promise<GuestOrderStatus> {
  const token = encodeURIComponent(guestOrderToken.trim());
  const res = await platformFetch(publicUrl(`/v1/public/table-orders/${token}`));
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(err?.message ?? `Order status failed: ${res.status}`);
  }
  return guestOrderStatusSchema.parse(await res.json());
}

export async function createGuestServiceRequest(
  input: GuestServiceRequest & {
    staffPin?: string;
    clientLat?: number;
    clientLng?: number;
  },
): Promise<{ ok: true; id: string }> {
  const res = await platformFetch(publicUrl("/v1/public/service-requests"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(err?.message ?? `Call staff failed: ${res.status}`);
  }
  return (await res.json()) as { ok: true; id: string };
}

export async function submitGuestFeedback(input: GuestFeedback): Promise<GuestFeedbackResponse> {
  const res = await platformFetch(publicUrl("/v1/public/feedback"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(err?.message ?? `Feedback failed: ${res.status}`);
  }
  return guestFeedbackResponseSchema.parse(await res.json());
}

export async function submitGuestPay(
  input: GuestPay & {
    staffPin?: string;
    clientLat?: number;
    clientLng?: number;
  },
): Promise<GuestPayResponse> {
  const res = await platformFetch(publicUrl("/v1/public/table-orders/pay"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const msg = err?.message;
    throw new Error(Array.isArray(msg) ? msg.join(", ") : msg ?? `Pay failed: ${res.status}`);
  }
  return guestPayResponseSchema.parse(await res.json());
}

function normalizeGuestStaffRow(row: unknown): unknown {
  if (!row || typeof row !== "object") return row;
  const r = row as Record<string, unknown>;
  const assignedWaiterId =
    typeof r.assignedWaiterId === "string" && r.assignedWaiterId.trim()
      ? r.assignedWaiterId.trim()
      : null;
  return {
    ...r,
    tableId: typeof r.tableId === "string" && r.tableId.trim() ? r.tableId : null,
    kind: typeof r.kind === "string" && r.kind.trim() ? r.kind : "call_waiter",
    note: typeof r.note === "string" ? r.note : r.note === null ? null : null,
    status:
      r.status === "acked" || r.status === "done" || r.status === "open" ? r.status : "open",
    routeTarget: r.routeTarget === "waiter" ? "waiter" : "system",
    assignedWaiterId,
    assignedWaiterName:
      typeof r.assignedWaiterName === "string" ? r.assignedWaiterName : null,
    acknowledgedAt:
      typeof r.acknowledgedAt === "string" ? r.acknowledgedAt : r.acknowledgedAt ?? null,
    resolvedAt: typeof r.resolvedAt === "string" ? r.resolvedAt : r.resolvedAt ?? null,
  };
}

export async function fetchGuestServiceRequests(
  branchCode: string,
): Promise<GuestStaffServiceRequest[]> {
  const params = new URLSearchParams({ branchCode });
  const res = await authFetch(`/v1/guest-service-requests?${params}`);
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(err?.message ?? `Guest calls failed: ${res.status}`);
  }
  const raw = await res.json();
  if (!Array.isArray(raw)) {
    throw new Error("Guest calls response was not a list");
  }
  // Soft-parse so one bad row (or older API shape) does not wipe the whole alert feed.
  const out: GuestStaffServiceRequest[] = [];
  for (const row of raw) {
    const parsed = guestStaffServiceRequestSchema.safeParse(normalizeGuestStaffRow(row));
    if (parsed.success) out.push(parsed.data);
  }
  return out;
}

export async function updateGuestServiceRequest(
  requestId: string,
  body: UpdateGuestStaffServiceRequest,
): Promise<GuestStaffServiceRequest> {
  const res = await authFetch(`/v1/guest-service-requests/${requestId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(err?.message ?? `Update guest call failed: ${res.status}`);
  }
  return guestStaffServiceRequestSchema.parse(await res.json());
}
