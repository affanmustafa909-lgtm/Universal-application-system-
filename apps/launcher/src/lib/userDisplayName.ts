/** Local display-name override for the signed-in user (receipts + profile UI). */

export const USER_DISPLAY_NAME_CHANGED_EVENT = "pops-user-display-name-changed";

const STORAGE_KEY = "pops-user-display-name-v1";

function readMap(): Record<string, string> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string" && v.trim()) out[k] = v.trim().slice(0, 80);
    }
    return out;
  } catch {
    return {};
  }
}

export function loadUserDisplayName(userId: string | undefined | null): string {
  const id = (userId ?? "").trim();
  if (!id) return "";
  return readMap()[id] ?? "";
}

export function saveUserDisplayName(userId: string, name: string): string {
  const id = userId.trim();
  const next = name.trim().slice(0, 80);
  if (!id) return next;
  try {
    const map = readMap();
    if (next) map[id] = next;
    else delete map[id];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(
      new CustomEvent(USER_DISPLAY_NAME_CHANGED_EVENT, { detail: { userId: id, name: next } }),
    );
  } catch {
    // ignore
  }
  return next;
}
