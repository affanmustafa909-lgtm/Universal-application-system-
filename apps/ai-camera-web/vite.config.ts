import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  // Production embed under existing Vercel site: https://…/ai-camera/
  base: process.env.AICAM_BASE_PATH || "/",
  server: {
    port: 5190,
    strictPort: true,
    proxy: {
      // Local same-origin option: set VITE_API_BASE_URL=/aicam-proxy
      "/aicam-proxy": {
        target: "http://127.0.0.1:3000",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/aicam-proxy/, "/aicam"),
      },
    },
  },
  envPrefix: ["VITE_", "TAURI_"],
  build: {
    target: "esnext",
    outDir: "dist",
  },
});
