/**
 * Bake launcher web UI as Taqreeb edition into apps/taqreeb-web/dist for Vercel.
 */
import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const webRoot = join(__dirname, "..");
const launcherRoot = join(webRoot, "..", "launcher");
const outDir = join(webRoot, "dist");
const apiBase =
  process.env.VITE_API_BASE_URL?.trim() ||
  "https://backend-system-production-28a3.up.railway.app";

if (existsSync(outDir)) {
  rmSync(outDir, { recursive: true, force: true });
}

const env = {
  ...process.env,
  PLATFORM_EDITION: "taqreeb",
  VITE_API_BASE_URL: apiBase,
};

const result = spawnSync(
  process.platform === "win32" ? "pnpm.cmd" : "pnpm",
  ["exec", "vite", "build", "--outDir", outDir, "--emptyOutDir"],
  {
    cwd: launcherRoot,
    env,
    stdio: "inherit",
    shell: process.platform === "win32",
  },
);

if (result.status !== 0) {
  console.error("taqreeb-web build failed");
  process.exit(result.status ?? 1);
}

console.log("taqreeb-web dist ready at", outDir);
console.log("API base:", apiBase);
