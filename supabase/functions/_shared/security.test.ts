import { describe, expect, it } from "vitest";
import {
  buildCorsHeaders,
  constantTimeEqual,
  expandRevyuDomainAliases,
  extractBearerToken,
  hasExpectedInternalSecret,
  isAllowedOrigin,
  parseConfiguredOrigins,
  readAllowedFrontendOrigins,
  resolveRequestOrigin,
  sanitizeOrigin,
} from "./security";

describe("supabase/functions/_shared/security", () => {
  it("sanitizeOrigin normalise une origine http(s) et rejette les protocoles non sûrs", () => {
    expect(sanitizeOrigin("https://app.revyu.fr/path")).toBe("https://app.revyu.fr");
    expect(sanitizeOrigin("javascript:alert(1)")).toBeNull();
  });

  it("parseConfiguredOrigins déduplique les entrées valides", () => {
    expect(parseConfiguredOrigins("https://app.revyu.fr, https://app.revyu.fr https://preview.revyu.fr")).toEqual([
      "https://app.revyu.fr",
      "https://preview.revyu.fr",
    ]);
  });

  it("readAllowedFrontendOrigins priorise APP_ORIGIN puis complète avec APP_ORIGINS", () => {
    const env = {
      get(name: string): string | undefined {
        if (name === "APP_ORIGIN") return "https://app.revyu.fr";
        if (name === "APP_ORIGINS") return "https://preview.revyu.fr https://app.revyu.fr";
        return undefined;
      },
    };

    expect(readAllowedFrontendOrigins(env)).toEqual([
      "https://app.revyu.fr",
      "https://app.revyu.co",
      "https://preview.revyu.fr",
      "https://preview.revyu.co",
    ]);
  });

  it("expandRevyuDomainAliases ajoute les alias .fr/.co sans doublons", () => {
    expect(expandRevyuDomainAliases(["https://app.revyu.fr", "https://preview.revyu.co"])).toEqual([
      "https://app.revyu.fr",
      "https://app.revyu.co",
      "https://preview.revyu.co",
      "https://preview.revyu.fr",
    ]);
  });

  it("resolveRequestOrigin retombe sur Referer quand Origin est absent", () => {
    const req = new Request("https://functions.revyu.fr/redeem", {
      headers: {
        Referer: "https://preview.revyu.fr/redeem?token=abc",
      },
    });

    expect(resolveRequestOrigin(req)).toBe("https://preview.revyu.fr");
  });

  it("isAllowedOrigin valide seulement les origines présentes dans l'allowlist", () => {
    const req = new Request("https://functions.revyu.fr/log-spin", {
      headers: {
        Origin: "https://app.revyu.co",
      },
    });

    expect(isAllowedOrigin(req, ["https://app.revyu.fr", "https://app.revyu.co"])).toBe(true);
    expect(isAllowedOrigin(req, ["https://preview.revyu.fr"])).toBe(false);
  });

  it("buildCorsHeaders renvoie l'origine autorisée et déclare le secret interne", () => {
    const req = new Request("https://functions.revyu.fr/issue", {
      headers: {
        Origin: "https://app.revyu.fr",
      },
    });

    const headers = buildCorsHeaders(req, ["https://app.revyu.fr"]) as Record<string, string>;
    expect(headers["Access-Control-Allow-Origin"]).toBe("https://app.revyu.fr");
    expect(headers["Access-Control-Allow-Headers"]).toContain("x-revyu-internal-secret");
  });

  it("extractBearerToken récupère uniquement un bearer conforme", () => {
    const okReq = new Request("https://functions.revyu.fr/redeem", {
      headers: { Authorization: "Bearer token_123" },
    });
    const koReq = new Request("https://functions.revyu.fr/redeem", {
      headers: { Authorization: "Basic xxx" },
    });

    expect(extractBearerToken(okReq)).toBe("token_123");
    expect(extractBearerToken(koReq)).toBeNull();
  });

  it("constantTimeEqual compare strictement deux secrets", () => {
    expect(constantTimeEqual("same-secret", "same-secret")).toBe(true);
    expect(constantTimeEqual("same-secret", "other-secret")).toBe(false);
    expect(constantTimeEqual(null, "other-secret")).toBe(false);
  });

  it("hasExpectedInternalSecret vérifie le header partagé côté serveur", () => {
    const req = new Request("https://functions.revyu.fr/issue", {
      headers: {
        "x-revyu-internal-secret": "shared-secret",
      },
    });
    const env = {
      get(name: string): string | undefined {
        return name === "INTERNAL_FUNCTIONS_SECRET" ? "shared-secret" : undefined;
      },
    };

    expect(hasExpectedInternalSecret(req, env)).toBe(true);
    expect(
      hasExpectedInternalSecret(
        new Request("https://functions.revyu.fr/issue", {
          headers: {
            "x-revyu-internal-secret": "bad-secret",
          },
        }),
        env,
      ),
    ).toBe(false);
  });

  it("hasExpectedInternalSecret accepte aussi une authentification service role valide", () => {
    const env = {
      get(name: string): string | undefined {
        if (name === "SERVICE_ROLE_KEY") return "service-role-key";
        return undefined;
      },
    };

    expect(
      hasExpectedInternalSecret(
        new Request("https://functions.revyu.fr/issue", {
          headers: {
            Authorization: "Bearer service-role-key",
          },
        }),
        env,
      ),
    ).toBe(true);

    expect(
      hasExpectedInternalSecret(
        new Request("https://functions.revyu.fr/issue", {
          headers: {
            apikey: "service-role-key",
          },
        }),
        env,
      ),
    ).toBe(true);
  });
});
