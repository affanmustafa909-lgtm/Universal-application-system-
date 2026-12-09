import {
  guestCreateOrderResponseSchema,
  guestFeedbackResponseSchema,
  guestOrderStatusSchema,
  guestPayResponseSchema,
  type GuestCreateOrder,
  type GuestCreateOrderResponse,
  type GuestFeedback,
  type GuestFeedbackResponse,
  type GuestOrderStatus,
  type GuestPay,
  type GuestPayResponse,
  type GuestServiceRequest,
} from "@platform/contracts";
import { platformFetch } from "@platform/auth-client";
import { getApiBaseUrl } from "../../lib/apiBase";

function publicUrl(path: string): string {
  return `${getApiBaseUrl().replace(/\/$/, "")}${path}`;
}

export async function createGuestOrder(input: GuestCreateOrder): Promise<GuestCreateOrderResponse> {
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
  return guestCreateOrderResponseSchema.parse(await res.json());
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
  input: GuestServiceRequest,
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

export async function submitGuestPay(input: GuestPay): Promise<GuestPayResponse> {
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
