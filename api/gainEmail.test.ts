import { describe, expect, it } from "vitest";

import {
  buildGainEmailHtml,
  buildGainEmailText,
  parseConfiguredAppOrigins,
  resolveAppOriginFromHeaders,
  sanitizeAppOrigin,
} from "./gainEmail";

describe("api/gainEmail helpers", () => {
  it("sanitizeAppOrigin normalise une origine https et retire le slash final (cas nominal)", () => {
    expect(sanitizeAppOrigin("https://app.revyu.fr/landing/")).toBe("https://app.revyu.fr");
  });

  it("sanitizeAppOrigin rejette un schéma non http(s) (cas d'erreur)", () => {
    expect(sanitizeAppOrigin("javascript:alert(1)")).toBeNull();
  });

  it("resolveAppOriginFromHeaders priorise les headers proxy Vercel (cas nominal)", () => {
    const origin = resolveAppOriginFromHeaders(
      {
        "x-forwarded-proto": "https",
        "x-forwarded-host": "preview.revyu.fr",
      },
      "https://fallback.revyu.fr",
    );

    expect(origin).toBe("https://preview.revyu.fr");
  });

  it("resolveAppOriginFromHeaders retombe sur le fallback quand les headers sont invalides (cas d'erreur)", () => {
    const origin = resolveAppOriginFromHeaders(
      {
        origin: "notaurl",
      },
      "https://fallback.revyu.fr",
    );

    expect(origin).toBe("https://fallback.revyu.fr");
  });

  it("parseConfiguredAppOrigins déduplique les origines valides configurées", () => {
    expect(parseConfiguredAppOrigins("https://app.revyu.fr https://preview.revyu.fr https://app.revyu.fr")).toEqual([
      "https://app.revyu.fr",
      "https://preview.revyu.fr",
    ]);
  });

  it("resolveAppOriginFromHeaders ignore un host forgé hors allowlist", () => {
    const origin = resolveAppOriginFromHeaders(
      {
        "x-forwarded-proto": "https",
        "x-forwarded-host": "evil.example",
        origin: "https://evil.example",
      },
      "https://app.revyu.fr",
      ["https://app.revyu.fr", "https://preview.revyu.fr"],
    );

    expect(origin).toBe("https://app.revyu.fr");
  });

  it("buildGainEmailHtml échappe les champs dynamiques et intègre le lien de redeem (cas nominal)", () => {
    const html = buildGainEmailHtml({
      fullName: "Alice <script>",
      prizeLabel: "Café & viennoiserie",
      businessName: "Maison & Co",
      gameName: "Roue de la fortune",
      redeemUrl: "https://app.revyu.fr/redeem?token=abc",
      qrDataUrl: "data:image/png;base64,AAA",
    });

    expect(html).toContain("Alice &lt;script&gt;, votre QR code est prêt");
    expect(html).toContain("Café &amp; viennoiserie");
    expect(html).toContain("Maison &amp; Co");
    expect(html).toContain("Roue de la fortune");
    expect(html).toContain("https://app.revyu.fr/redeem?token=abc");
  });

  it("buildGainEmailText applique le fallback de nom si absent (cas d'erreur)", () => {
    const text = buildGainEmailText({
      fullName: null,
      prizeLabel: "Dessert offert",
      businessName: "Boulangerie Revyu",
      gameName: null,
      redeemUrl: "https://app.revyu.fr/redeem?token=abc",
      qrDataUrl: "data:image/png;base64,AAA",
    });

    expect(text).toContain("Roue de la fortune");
    expect(text).toContain("Commerce : Boulangerie Revyu");
    expect(text).toContain("Gain remporté : Dessert offert");
    expect(text).toContain("https://app.revyu.fr/redeem?token=abc");
  });
});
