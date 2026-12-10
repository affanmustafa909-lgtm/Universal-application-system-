import QRCode from "qrcode";

/** Absolute customer menu URL encoded in the restaurant QR. */
export function restaurantMenuPublicUrl(pathOrToken: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  if (pathOrToken.startsWith("http://") || pathOrToken.startsWith("https://")) {
    return pathOrToken;
  }
  const path = pathOrToken.startsWith("/") ? pathOrToken : `/m/${pathOrToken}`;
  return `${origin}${path}`;
}

/** Absolute reservation URL encoded in the reservation QR. */
export function restaurantReservationPublicUrl(pathOrToken: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  if (pathOrToken.startsWith("http://") || pathOrToken.startsWith("https://")) {
    return pathOrToken;
  }
  const path = pathOrToken.startsWith("/") ? pathOrToken : `/r/${pathOrToken}`;
  return `${origin}${path}`;
}

export async function restaurantMenuQrDataUrl(pathOrToken: string, size = 220): Promise<string> {
  const text = restaurantMenuPublicUrl(pathOrToken);
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: size,
    color: { dark: "#0f172a", light: "#ffffff" },
  });
}

export async function restaurantReservationQrDataUrl(
  pathOrToken: string,
  size = 220,
): Promise<string> {
  const text = restaurantReservationPublicUrl(pathOrToken);
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: size,
    color: { dark: "#0f172a", light: "#ffffff" },
  });
}

/** Pick menu vs reservation URL for mixed customer-link previews. */
export function restaurantCustomerLinkPublicUrl(path: string): string {
  const trimmed = path.trim();
  if (trimmed.startsWith("/r/") || trimmed.includes("/r/")) {
    return restaurantReservationPublicUrl(trimmed);
  }
  return restaurantMenuPublicUrl(trimmed);
}

export async function restaurantCustomerLinkQrDataUrl(
  path: string,
  size = 220,
): Promise<string> {
  const trimmed = path.trim();
  if (trimmed.startsWith("/r/") || trimmed.includes("/r/")) {
    return restaurantReservationQrDataUrl(trimmed, size);
  }
  return restaurantMenuQrDataUrl(trimmed, size);
}
