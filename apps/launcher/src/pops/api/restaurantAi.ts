import {
  restaurantAiChatRequestSchema,
  restaurantAiChatResponseSchema,
  restaurantAiConversationDetailSchema,
  restaurantAiConversationSchema,
  restaurantAiCreateConversationSchema,
  restaurantAiInsightsSchema,
  restaurantAiStatusSchema,
  type RestaurantAiChatRequest,
  type RestaurantAiChatResponse,
  type RestaurantAiConversation,
  type RestaurantAiConversationDetail,
  type RestaurantAiCreateConversation,
  type RestaurantAiInsights,
  type RestaurantAiStatus,
} from "@platform/contracts";
import { authFetch } from "../../lib/authFetch";

export async function fetchRestaurantAiStatus(): Promise<RestaurantAiStatus> {
  const res = await authFetch("/v1/restaurant-ai/status");
  if (!res.ok) throw new Error(`AI status failed: ${res.status}`);
  return restaurantAiStatusSchema.parse(await res.json());
}

export async function fetchRestaurantAiInsights(input: {
  branchCode: string;
  from?: string;
  to?: string;
}): Promise<RestaurantAiInsights> {
  const params = new URLSearchParams({ branchCode: input.branchCode });
  if (input.from) params.set("from", input.from);
  if (input.to) params.set("to", input.to);
  const res = await authFetch(`/v1/restaurant-ai/insights?${params}`);
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(err?.message ?? `AI insights failed: ${res.status}`);
  }
  return restaurantAiInsightsSchema.parse(await res.json());
}

export async function chatRestaurantAi(input: RestaurantAiChatRequest): Promise<RestaurantAiChatResponse> {
  const body = restaurantAiChatRequestSchema.parse(input);
  const res = await authFetch("/v1/restaurant-ai/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const msg = Array.isArray(err?.message) ? err?.message.join(", ") : err?.message;
    throw new Error(msg ?? `AI chat failed: ${res.status}`);
  }
  return restaurantAiChatResponseSchema.parse(await res.json());
}

export async function listRestaurantAiConversations(): Promise<RestaurantAiConversation[]> {
  const res = await authFetch("/v1/restaurant-ai/conversations");
  if (!res.ok) throw new Error(`List conversations failed: ${res.status}`);
  const json: unknown = await res.json();
  if (!Array.isArray(json)) throw new Error("Invalid conversations response");
  return json.map((row) => restaurantAiConversationSchema.parse(row));
}

export async function fetchRestaurantAiConversation(
  id: string,
): Promise<RestaurantAiConversationDetail> {
  const res = await authFetch(`/v1/restaurant-ai/conversations/${id}`);
  if (!res.ok) throw new Error(`Load conversation failed: ${res.status}`);
  return restaurantAiConversationDetailSchema.parse(await res.json());
}

export async function createRestaurantAiConversation(
  input: RestaurantAiCreateConversation = {},
): Promise<RestaurantAiConversation> {
  const body = restaurantAiCreateConversationSchema.parse(input);
  const res = await authFetch("/v1/restaurant-ai/conversations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Create conversation failed: ${res.status}`);
  return restaurantAiConversationSchema.parse(await res.json());
}

export async function deleteRestaurantAiConversation(id: string): Promise<void> {
  const res = await authFetch(`/v1/restaurant-ai/conversations/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`Delete conversation failed: ${res.status}`);
}
