/**
 * AI Camera control-plane API — co-hosted on backend-system at `/aicam`.
 * Production (Vercel): same-origin `/api/aicam` rewritten to Railway.
 * Local: main API port 3000 + `/aicam` prefix.
 */
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "")
  || "http://127.0.0.1:3000/aicam";

export function getApiBase(): string {
  return API_BASE;
}

/** Resolve API-relative paths like `/uploads/…` for <video src>. */
export function resolveMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^(https?:|blob:|data:)/i.test(url)) return url;
  const base = API_BASE.replace(/\/$/, "");
  return `${base}${url.startsWith("/") ? url : `/${url}`}`;
}

export async function uploadTempVideo(
  file: File,
  token: string,
): Promise<{ previewUrl: string; bytes: number; expiresInHours: number }> {
  const body = new FormData();
  body.append("video", file, file.name);
  const res = await fetch(`${API_BASE}/v1/uploads/temp-video`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    let message = `Upload failed (${res.status})`;
    try {
      const parsed = JSON.parse(text) as { message?: string };
      if (parsed.message) message = parsed.message;
    } catch {
      // keep fallback
    }
    throw new Error(message);
  }
  return (await res.json()) as { previewUrl: string; bytes: number; expiresInHours: number };
}

async function readError(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as
    | { message?: string | { formErrors?: string[] } }
    | null;
  if (!body?.message) return `Request failed (${res.status})`;
  if (typeof body.message === "string") return body.message;
  return JSON.stringify(body.message);
}

export async function apiFetch<T>(
  path: string,
  opts: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const headers = new Headers(opts.headers);
  if (!headers.has("Content-Type") && opts.body) {
    headers.set("Content-Type", "application/json");
  }
  if (opts.token) headers.set("Authorization", `Bearer ${opts.token}`);
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Cannot reach AI Camera API (${API_BASE}). ${detail === "Failed to fetch" ? "Check that backend-system is running and /aicam is mounted." : detail}`,
    );
  }
  if (!res.ok) throw new Error(await readError(res));
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
