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
