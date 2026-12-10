const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "")
  || "http://127.0.0.1:4090";

export function getApiBase(): string {
  return API_BASE;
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
      `Cannot reach AI Camera API (${API_BASE}). ${detail === "Failed to fetch" ? "Check network/CORS or hard-refresh after deploy." : detail}`,
    );
  }
  if (!res.ok) throw new Error(await readError(res));
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
