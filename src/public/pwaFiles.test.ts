import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const publicFile = (...parts: string[]) => path.resolve(process.cwd(), "public", ...parts.map((part) => part.replace(/^\/+/, "")));

describe("PWA files", () => {
  it("déclare un manifest installable avec les icônes Nina", () => {
    const manifest = JSON.parse(readFileSync(publicFile("manifest.webmanifest"), "utf-8")) as {
      name: string;
      display: string;
      start_url: string;
      icons: Array<{ sizes: string; src: string; purpose?: string }>;
    };

    expect(manifest.name).toBe("Nina");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/dashboard");
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: "/icons/nina-head-192.png", sizes: "192x192" }),
        expect.objectContaining({ src: "/icons/nina-head-512.png", sizes: "512x512" }),
        expect.objectContaining({ src: "/icons/nina-head-maskable-512.png", purpose: "maskable" }),
      ]),
    );
    for (const icon of manifest.icons) expect(existsSync(publicFile(icon.src))).toBe(true);
  });

  it("référence le manifest et les icônes dans le head HTML", () => {
    const html = readFileSync(path.resolve(process.cwd(), "index.html"), "utf-8");

    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain('<link rel="icon" type="image/png" sizes="192x192" href="/icons/nina-head-192.png" />');
    expect(html).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />');
  });

  it("expose un service worker qui met en cache des fichiers existants", () => {
    const sw = readFileSync(publicFile("sw.js"), "utf-8");

    expect(sw).toMatch(/const CACHE_NAME = "revyu-app-shell-v\d+"/);
    expect(sw).toContain('self.addEventListener("fetch"');
    const shell = JSON.parse(sw.match(/const APP_SHELL = (\[[^\]]*\]);/)?.[1] ?? "[]") as string[];
    expect(shell).toContain("/manifest.webmanifest");
    // `cache.addAll` échoue en entier si un seul fichier manque : chaque fichier de public/ doit exister
    // (index.html est produit par le build à la racine).
    for (const entry of shell.filter((item) => item.includes(".") && item !== "/index.html")) expect(existsSync(publicFile(entry))).toBe(true);
  });
});
