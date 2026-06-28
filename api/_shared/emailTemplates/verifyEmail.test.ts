import { describe, expect, it } from "vitest";

import { buildVerifyEmailHtml, buildVerifyEmailText } from "./verifyEmail";

describe("buildVerifyEmailHtml", () => {
  it("produit un HTML complet avec le lien de confirmation (cas nominal)", () => {
    const html = buildVerifyEmailHtml({
      confirmationUrl: "https://app.revyu.co/auth/confirm?token=abc123",
      newEmail: "alice@nouveau.fr",
    });

    expect(html).toContain("<!doctype html>");
    expect(html).toContain("lang=\"fr\"");
    expect(html).toContain("Confirmation e-mail");
    expect(html).toContain("alice@nouveau.fr");
    expect(html).toContain("https://app.revyu.co/auth/confirm?token=abc123");
    expect(html).toContain("Confirmer mon adresse e-mail");
    expect(html).toContain("Lien de secours");
    expect(html).toContain("#ffc44f");
    expect(html).toContain("linear-gradient(180deg,#141418 0%,#0f0f12 100%)");
  });

  it("utilise 'Revyu' comme appName par défaut (cas nominal)", () => {
    const html = buildVerifyEmailHtml({
      confirmationUrl: "https://app.revyu.co/cb",
      newEmail: "x@y.fr",
    });
    expect(html).toContain("envoyé par Revyu");
  });

  it("respecte un appName personnalisé (cas nominal)", () => {
    const html = buildVerifyEmailHtml({
      confirmationUrl: "https://example.com/cb",
      newEmail: "x@y.fr",
      appName: "MonApp",
    });
    expect(html).toContain("envoyé par MonApp");
    expect(html).toContain("<title>Confirmez votre nouvelle adresse e-mail — MonApp</title>");
  });

  it("escape les caractères HTML dangereux dans l'email et le lien (sécurité)", () => {
    const html = buildVerifyEmailHtml({
      confirmationUrl: 'https://x.fr/?q="<script>',
      newEmail: "<img src=x>@evil.fr",
    });

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;img src=x&gt;@evil.fr");
    expect(html).toContain("&quot;");
  });

  it("affiche un message de repli si newEmail est vide (cas d'erreur)", () => {
    const html = buildVerifyEmailHtml({
      confirmationUrl: "https://app.revyu.co/cb",
      newEmail: "   ",
    });
    expect(html).toContain("votre nouvelle adresse");
  });

  it("garde la même charte visuelle que l'email de gain (cohérence UI)", () => {
    const html = buildVerifyEmailHtml({
      confirmationUrl: "https://app.revyu.co/cb",
      newEmail: "x@y.fr",
    });

    expect(html).toContain("#0b0b0d");
    expect(html).toContain("#ffc44f");
    expect(html).toContain("border-radius:28px");
    expect(html).toContain("box-shadow:0 22px 60px rgba(0,0,0,0.35)");
    expect(html).toContain("rgba(255,196,79,0.14)");
    expect(html).toContain("border-radius:999px");
  });
});

describe("buildVerifyEmailText", () => {
  it("contient le lien, l'email cible et un avertissement (cas nominal)", () => {
    const text = buildVerifyEmailText({
      confirmationUrl: "https://app.revyu.co/cb?token=xyz",
      newEmail: "alice@nouveau.fr",
    });

    expect(text).toContain("Confirmation de votre nouvelle adresse e-mail");
    expect(text).toContain("alice@nouveau.fr");
    expect(text).toContain("https://app.revyu.co/cb?token=xyz");
    expect(text).toContain("ignorez ce message");
    expect(text).toContain("L'équipe Revyu");
  });

  it("utilise le appName personnalisé (cas nominal)", () => {
    const text = buildVerifyEmailText({
      confirmationUrl: "https://x.fr/cb",
      newEmail: "x@y.fr",
      appName: "MonApp",
    });
    expect(text).toContain("L'équipe MonApp");
  });
});
