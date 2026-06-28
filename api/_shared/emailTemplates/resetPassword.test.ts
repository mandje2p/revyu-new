import { describe, expect, it } from "vitest";

import { buildResetPasswordHtml, buildResetPasswordText } from "./resetPassword";

describe("buildResetPasswordHtml", () => {
  it("produit un HTML complet avec le lien de réinitialisation (cas nominal)", () => {
    const html = buildResetPasswordHtml({
      resetUrl: "https://app.revyu.co/auth/reset?token=abc123",
      email: "alice@revyu.fr",
    });

    expect(html).toContain("<!doctype html>");
    expect(html).toContain("lang=\"fr\"");
    expect(html).toContain("Réinitialisation");
    expect(html).toContain("Réinitialisez votre mot de passe");
    expect(html).toContain("alice@revyu.fr");
    expect(html).toContain("https://app.revyu.co/auth/reset?token=abc123");
    expect(html).toContain("Définir un nouveau mot de passe");
    expect(html).toContain("Lien de secours");
    expect(html).toContain("Conseil de sécurité");
    expect(html).toContain("#ffc44f");
    expect(html).toContain("linear-gradient(180deg,#141418 0%,#0f0f12 100%)");
  });

  it("utilise 'Revyu' comme appName par défaut (cas nominal)", () => {
    const html = buildResetPasswordHtml({
      resetUrl: "https://app.revyu.co/cb",
      email: "x@y.fr",
    });
    expect(html).toContain("envoyé par Revyu");
  });

  it("respecte un appName personnalisé (cas nominal)", () => {
    const html = buildResetPasswordHtml({
      resetUrl: "https://example.com/cb",
      email: "x@y.fr",
      appName: "MonApp",
    });
    expect(html).toContain("envoyé par MonApp");
    expect(html).toContain("<title>Réinitialisation de votre mot de passe — MonApp</title>");
  });

  it("escape les caractères HTML dangereux dans l'email et le lien (sécurité)", () => {
    const html = buildResetPasswordHtml({
      resetUrl: 'https://x.fr/?q="<script>',
      email: "<img src=x>@evil.fr",
    });

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;img src=x&gt;@evil.fr");
    expect(html).toContain("&quot;");
  });

  it("affiche un message de repli si email est vide (cas d'erreur)", () => {
    const html = buildResetPasswordHtml({
      resetUrl: "https://app.revyu.co/cb",
      email: "   ",
    });
    expect(html).toContain("votre compte");
  });

  it("garde la même charte visuelle que les autres emails Revyu (cohérence UI)", () => {
    const html = buildResetPasswordHtml({
      resetUrl: "https://app.revyu.co/cb",
      email: "x@y.fr",
    });

    expect(html).toContain("#0b0b0d");
    expect(html).toContain("#ffc44f");
    expect(html).toContain("border-radius:28px");
    expect(html).toContain("box-shadow:0 22px 60px rgba(0,0,0,0.35)");
    expect(html).toContain("rgba(255,196,79,0.14)");
    expect(html).toContain("border-radius:999px");
  });
});

describe("buildResetPasswordText", () => {
  it("contient le lien, l'email et le conseil de sécurité (cas nominal)", () => {
    const text = buildResetPasswordText({
      resetUrl: "https://app.revyu.co/cb?token=xyz",
      email: "alice@revyu.fr",
    });

    expect(text).toContain("Réinitialisation de votre mot de passe");
    expect(text).toContain("alice@revyu.fr");
    expect(text).toContain("https://app.revyu.co/cb?token=xyz");
    expect(text).toContain("ignorez ce message");
    expect(text).toContain("Conseil de sécurité");
    expect(text).toContain("8 caractères");
    expect(text).toContain("L'équipe Revyu");
  });

  it("utilise le appName personnalisé (cas nominal)", () => {
    const text = buildResetPasswordText({
      resetUrl: "https://x.fr/cb",
      email: "x@y.fr",
      appName: "MonApp",
    });
    expect(text).toContain("L'équipe MonApp");
  });
});
