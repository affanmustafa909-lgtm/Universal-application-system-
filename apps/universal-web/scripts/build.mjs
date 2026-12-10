/**
 * Bake launcher web UI as Suite (universal) edition into apps/universal-web/dist for Vercel.
 * Avoids shell path-splitting on directories that contain spaces (e.g. "My POS SYSTEMS").
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(join(__dirname, ".."));
const launcherRoot = resolve(join(webRoot, "..", "launcher"));
const outDir = resolve(join(webRoot, "dist"));
const apiBase =
  process.env.VITE_API_BASE_URL?.trim() ||
  "https://backend-system-production-28a3.up.railway.app";

if (!existsSync(join(launcherRoot, "index.html"))) {
  console.error("Launcher index.html missing at", launcherRoot);
  process.exit(1);
}

if (existsSync(outDir)) {
  rmSync(outDir, { recursive: true, force: true });
}

/** Vite 6+ does not export `./bin/vite.js`; resolve via package main. */
function resolveViteBin(fromPackageJson) {
  const req = createRequire(fromPackageJson);
  try {
    return req.resolve("vite/bin/vite.js");
  } catch {
    const viteMain = req.resolve("vite");
    const viteRoot = resolve(dirname(viteMain), "..", "..");
    const bin = join(viteRoot, "bin", "vite.js");
    if (!existsSync(bin)) {
      throw new Error(`vite bin not found at ${bin}`);
    }
    return bin;
  }
}

const viteBin = resolveViteBin(join(launcherRoot, "package.json"));

const env = {
  ...process.env,
  PLATFORM_EDITION: "suite",
  VITE_API_BASE_URL: apiBase,
};

console.log("Building universal (suite) from", launcherRoot);
console.log("Output", outDir);
console.log("Vite bin", viteBin);

const result = spawnSync(
  process.execPath,
  [viteBin, "build", "--outDir", outDir, "--emptyOutDir"],
  {
    cwd: launcherRoot,
    env,
    stdio: "inherit",
  },
);

if (result.status !== 0) {
  console.error("universal-web build failed");
  process.exit(result.status ?? 1);
}

if (!existsSync(join(outDir, "index.html"))) {
  console.error("Build finished but dist/index.html missing");
  process.exit(1);
}

// Embed independent AI Camera Monitoring SPA under /ai-camera/ on the same Vercel URL.
const aicamWebRoot = resolve(join(webRoot, "..", "ai-camera-web"));
const aicamOut = join(outDir, "ai-camera");
if (existsSync(join(aicamWebRoot, "index.html"))) {
  console.log("Building AI Camera Monitoring embed from", aicamWebRoot);
  let aicamViteBin;
  try {
    aicamViteBin = resolveViteBin(join(aicamWebRoot, "package.json"));
  } catch {
    aicamViteBin = viteBin;
  }
  // Durable AI Camera API on existing Railway mount (Vercel /api/aicam only serves /health).
  const aicamApiBase = `${apiBase.replace(/\/$/, "")}/aicam`;
  const aicamResult = spawnSync(
    process.execPath,
    [aicamViteBin, "build", "--outDir", aicamOut, "--emptyOutDir"],
    {
      cwd: aicamWebRoot,
      env: {
        ...process.env,
        AICAM_BASE_PATH: "/ai-camera/",
        VITE_API_BASE_URL: aicamApiBase,
      },
      stdio: "inherit",
    },
  );
  if (aicamResult.status !== 0) {
    console.warn("AI Camera embed build failed — continuing without /ai-camera/");
  } else {
    console.log("AI Camera embed ready at", aicamOut, "API:", aicamApiBase);
  }
} else {
  console.warn("AI Camera web missing at", aicamWebRoot, "— skip /ai-camera/ embed");
}

console.log("universal-web dist ready at", outDir);
console.log("API base:", apiBase);
