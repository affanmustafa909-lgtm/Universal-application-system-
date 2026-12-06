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

export async function restaurantMenuQrDataUrl(pathOrToken: string, size = 220): Promise<string> {
  const text = restaurantMenuPublicUrl(pathOrToken);
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: size,
    color: { dark: "#0f172a", light: "#ffffff" },
  });
}
