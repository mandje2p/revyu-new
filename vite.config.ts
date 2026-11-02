import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vitest/config";

const fidelite = resolve(__dirname, "src/fidelite");

/** En local, /fidelite/* sert la page de Nina Fidélité (en production : réécriture dans vercel.json). */
function fideliteDevPages(): Plugin {
  return {
    name: "nina-fidelite-pages",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const url = req.url ?? "";
        if (/^\/fidelite(\/|$|\?)/.test(url) && !/^\/fidelite\/(app\.css|sites\/)/.test(url)) req.url = "/fidelite.html";
        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), fideliteDevPages()],
  base: "/",
  resolve: {
    // Nina Fidélité vient d'un projet Next.js : « @/… » pointe sur src/fidelite et next/* sur de petits équivalents React Router.
    alias: [
      { find: /^@\//, replacement: `${fidelite}/` },
      { find: /^next\/link$/, replacement: `${fidelite}/shims/next-link.tsx` },
      { find: /^next\/navigation$/, replacement: `${fidelite}/shims/next-navigation.ts` },
      { find: /^next\/image$/, replacement: `${fidelite}/shims/next-image.tsx` },
    ],
  },
  build: {
    rollupOptions: {
      // Deux pages : l'app Nina (index.html) et Nina Fidélité (fidelite.html, sous /fidelite).
      input: { main: resolve(__dirname, "index.html"), fidelite: resolve(__dirname, "fidelite.html") },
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
