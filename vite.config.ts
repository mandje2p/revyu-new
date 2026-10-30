import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: "/",
  // En local, la Fidélité (loyalty-kit) appelle /api/loyalty sur le même domaine que l'app, comme en production.
  server: {
    proxy: {
      "/api/loyalty": { target: process.env.VITE_API_URL ?? "http://localhost:3001" },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    coverage: {
      provider: "v8",
      all: false,
    },
  },
});
