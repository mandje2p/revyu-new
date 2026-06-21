import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("PWA files", () => {
  it("déclare un manifest installable avec des icônes", () => {
    const manifestPath = path.resolve(process.cwd(), "public", "manifest.webmanifest");
    const manifest = JSON.parse(readFileSync(manifestPath, "utf-8")) as {
      display: string;
      start_url: string;
      icons: Array<{ sizes: string; src: string }>;
    };

    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ src: "/icons/icon-192.png", sizes: "192x192" }),
        expect.objectContaining({ src: "/icons/icon-512.png", sizes: "512x512" }),
      ]),
    );
  });

  it("référence les icônes PWA 192 et 512 dans le head HTML", () => {
    const htmlPath = path.resolve(process.cwd(), "index.html");
    const html = readFileSync(htmlPath, "utf-8");

    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain('<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png" />');
    expect(html).toContain('<link rel="icon" type="image/png" sizes="512x512" href="/icons/icon-512.png" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/icons/icon-192.png" />');
  });

  it("expose un service worker avec cache d'app-shell", () => {
    const swPath = path.resolve(process.cwd(), "public", "sw.js");
    const sw = readFileSync(swPath, "utf-8");

    expect(sw).toContain('const CACHE_NAME = "revyu-app-shell-v2"');
    expect(sw).toContain('"/manifest.webmanifest"');
    expect(sw).toContain('"/icons/icon-192.png"');
    expect(sw).toContain('"/icons/icon-512.png"');
    expect(sw).toContain("self.addEventListener(\"fetch\"");
  });
});
