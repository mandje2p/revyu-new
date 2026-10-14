import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const html = readFileSync(path.resolve(process.cwd(), "public", "fortune-wheel.html"), "utf-8");

describe("public/fortune-wheel.html — consentement WhatsApp", () => {
  it.each(["claim", "loss"])("le formulaire %s a une case WhatsApp facultative et décochée par défaut", (form) => {
    const tag = new RegExp(`<input[^>]*id="${form}-whatsapp"[^>]*>`).exec(html)?.[0];
    expect(tag, `case ${form}-whatsapp introuvable`).toBeTruthy();
    expect(tag).toContain('type="checkbox"');
    expect(tag).not.toMatch(/\bchecked\b/);
    expect(tag).not.toMatch(/\brequired\b/);
  });

  it("transmet le consentement à /api/log-spin depuis les deux formulaires", () => {
    expect(html).toContain('document.getElementById("claim-whatsapp")');
    expect(html).toContain('document.getElementById("loss-whatsapp")');
    // payload du gain et de la perte, puis corps envoyé au backend
    expect(html.match(/whatsappConsent,\n/g)?.length).toBeGreaterThanOrEqual(2);
    expect(html).toContain("whatsappConsent: Boolean(whatsappConsent)");
    // le consentement ne doit pas partir dans metadata.* (il est traité côté serveur)
    expect(html).toContain("const { name, email, phone, prize, won, whatsappConsent, ...rest } = payload;");
  });
});
