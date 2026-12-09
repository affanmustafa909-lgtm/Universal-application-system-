/** Stale Vite/Vercel deploys leave old hashed chunk URLs in memory → 404 on lazy routes. */

const RELOAD_KEY = "zivra:chunk-reload";

export function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : error && typeof error === "object" && "message" in error
          ? String((error as { message: unknown }).message)
          : "";
  return (
    /Failed to fetch dynamically imported module/i.test(message) ||
    /Importing a module script failed/i.test(message) ||
    /error loading dynamically imported module/i.test(message) ||
    /Loading chunk [\w-]+ failed/i.test(message) ||
    /ChunkLoadError/i.test(message)
  );
}

/** Reload once per deploy mismatch so the browser picks up the new asset map. */
export function recoverFromChunkLoadError(error?: unknown): boolean {
  if (error !== undefined && !isChunkLoadError(error)) return false;
  try {
    const last = sessionStorage.getItem(RELOAD_KEY);
    const now = String(Date.now());
    // Avoid reload loops if the new build is also broken.
    if (last && Date.now() - Number(last) < 15_000) return false;
    sessionStorage.setItem(RELOAD_KEY, now);
  } catch {
    /* private mode — still try one reload */
  }
  window.location.reload();
  return true;
}

/** Vite fires this when a preload of a lazy chunk 404s after a new deploy. */
export function installChunkLoadRecovery(): void {
  window.addEventListener("vite:preloadError", ((event: Event) => {
    event.preventDefault();
    recoverFromChunkLoadError();
  }) as EventListener);

  window.addEventListener("unhandledrejection", (event) => {
    if (!isChunkLoadError(event.reason)) return;
    event.preventDefault();
    recoverFromChunkLoadError(event.reason);
  });
}
