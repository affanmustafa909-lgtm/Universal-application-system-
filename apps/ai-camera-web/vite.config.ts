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
  },
  envPrefix: ["VITE_", "TAURI_"],
  build: {
    target: "esnext",
    outDir: "dist",
  },
});
