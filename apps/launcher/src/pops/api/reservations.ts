import {
  guestSecuritySettingsSchema,
  publicCreateReservationResponseSchema,
  publicReservationInfoSchema,
  publicReservationStatusSchema,
  restaurantReservationQrSchema,
  staffReservationSchema,
  type GuestSecuritySettings,
  type PublicCreateReservation,
  type PublicCreateReservationResponse,
  type PublicReservationInfo,
  type PublicReservationStatus,
  type RestaurantReservationQr,
  type StaffReservation,
  type UpdateGuestSecuritySettings,
  type UpdateStaffReservation,
} from "@platform/contracts";
import { platformFetch } from "@platform/auth-client";
import { authFetch } from "../../lib/authFetch";
import { getApiBaseUrl } from "../../lib/apiBase";

function publicUrl(path: string): string {
  return `${getApiBaseUrl().replace(/\/$/, "")}${path}`;
}

export async function fetchPublicReservationInfo(
  reservationToken: string,
): Promise<PublicReservationInfo> {
  const token = encodeURIComponent(reservationToken.trim());
  const res = await platformFetch(publicUrl(`/v1/public/reservations/${token}`));
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(err?.message ?? `Reservation link failed: ${res.status}`);
  }
  const raw = await res.json();
  const parsed = publicReservationInfoSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  return publicReservationInfoSchema.parse({
    ...(raw as object),
    maxGuests: (raw as { maxGuests?: number }).maxGuests ?? 20,
    defaultDurationMinutes:
      (raw as { defaultDurationMinutes?: number }).defaultDurationMinutes ?? 90,
  });
}

export async function createPublicReservation(
  input: PublicCreateReservation,
): Promise<PublicCreateReservationResponse> {
  const res = await platformFetch(publicUrl("/v1/public/reservations"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const msg = err?.message;
    throw new Error(
      Array.isArray(msg) ? msg.join(", ") : msg ?? `Reservation failed: ${res.status}`,
    );
  }
  return publicCreateReservationResponseSchema.parse(await res.json());
}

export async function fetchPublicReservationStatus(
  reservationToken: string,
  reference: string,
): Promise<PublicReservationStatus> {
  const token = encodeURIComponent(reservationToken.trim());
  const ref = encodeURIComponent(reference.trim());
  const res = await platformFetch(
    publicUrl(`/v1/public/reservations/${token}/status/${ref}`),
  );
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(err?.message ?? `Status failed: ${res.status}`);
  }
  return publicReservationStatusSchema.parse(await res.json());
}

export async function fetchReservationQr(branchCode: string): Promise<RestaurantReservationQr> {
  const params = new URLSearchParams({ branchCode });
  const res = await authFetch(`/v1/reservations/qr?${params}`);
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(err?.message ?? `Reservation QR failed: ${res.status}`);
  }
  return restaurantReservationQrSchema.parse(await res.json());
}

export async function setReservationQrEnabled(
  enabled: boolean,
): Promise<RestaurantReservationQr> {
  const res = await authFetch(`/v1/reservations/qr/enabled`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(err?.message ?? `Toggle reservation QR failed: ${res.status}`);
  }
  return restaurantReservationQrSchema.parse(await res.json());
}

export async function fetchGuestSecuritySettings(
  branchCode: string,
): Promise<GuestSecuritySettings> {
  const params = new URLSearchParams({ branchCode });
  const res = await authFetch(`/v1/reservations/guest-security?${params}`);
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(err?.message ?? `Guest security failed: ${res.status}`);
  }
  return guestSecuritySettingsSchema.parse(await res.json());
}

export async function updateGuestSecuritySettings(
  branchCode: string,
  body: UpdateGuestSecuritySettings,
): Promise<GuestSecuritySettings> {
  const params = new URLSearchParams({ branchCode });
  const res = await authFetch(`/v1/reservations/guest-security?${params}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const msg = err?.message;
    throw new Error(
      Array.isArray(msg) ? msg.join(", ") : msg ?? `Save security failed: ${res.status}`,
    );
  }
  return guestSecuritySettingsSchema.parse(await res.json());
}

export async function fetchStaffReservations(
  branchCode: string,
  status?: string,
): Promise<StaffReservation[]> {
  const params = new URLSearchParams({ branchCode });
  if (status?.trim()) params.set("status", status.trim());
  const res = await authFetch(`/v1/reservations?${params}`);
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(err?.message ?? `Reservations failed: ${res.status}`);
  }
  const raw = await res.json();
  if (!Array.isArray(raw)) throw new Error("Reservations response was not a list");
  return raw.map((row) => {
    const parsed = staffReservationSchema.safeParse(row);
    if (parsed.success) return parsed.data;
    // Older APIs may omit lines — keep staff list usable.
    return staffReservationSchema.parse({ ...(row as object), lines: [] });
  });
}

export async function updateStaffReservation(
  reservationId: string,
  body: UpdateStaffReservation,
): Promise<StaffReservation> {
  const res = await authFetch(`/v1/reservations/${reservationId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const msg = err?.message;
    throw new Error(
      Array.isArray(msg) ? msg.join(", ") : msg ?? `Update reservation failed: ${res.status}`,
    );
  }
  return staffReservationSchema.parse(await res.json());
}
