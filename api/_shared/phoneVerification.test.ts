import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildOtpSmsMessage,
  hashOtpCode,
  maskPhoneNumber,
  normalizePhoneNumber,
  readBearerToken,
  readSmsPartnerConfig,
  sendOtpViaSmsPartner,
} from "./phoneVerification";

describe("api/_shared/phoneVerification", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("normalizePhoneNumber nettoie les séparateurs et convertit le préfixe 00 (cas nominal)", () => {
    expect(normalizePhoneNumber("00 33 6 12 34 56 78")).toBe("+33612345678");
  });

  it("normalizePhoneNumber rejette un numéro trop court (cas d'erreur)", () => {
    expect(normalizePhoneNumber("123")).toBeNull();
  });

  it("readBearerToken extrait le JWT du header Authorization (cas nominal)", () => {
    expect(readBearerToken({ authorization: "Bearer access-token" })).toBe("access-token");
  });

  it("hashOtpCode et buildOtpSmsMessage produisent un format stable (cas nominal)", () => {
    expect(hashOtpCode("123456")).toHaveLength(64);
    expect(maskPhoneNumber("+33612345678")).toBe("+336••••••78");
    expect(buildOtpSmsMessage("123456")).toContain("123456");
  });

  it("readSmsPartnerConfig lit les variables d'environnement et active le sandbox (cas nominal)", () => {
    vi.stubEnv("SMSPARTNER_API_KEY", "api-key");
    vi.stubEnv("SMSPARTNER_SENDER", "REVYU");
    vi.stubEnv("SMSPARTNER_GAMME", "2");
    vi.stubEnv("SMSPARTNER_SANDBOX", "true");

    expect(readSmsPartnerConfig()).toEqual({
      apiKey: "api-key",
      sender: "REVYU",
      gamme: 2,
      sandbox: true,
      baseUrl: "https://api.smspartner.fr/v1",
    });
  });

  it("sendOtpViaSmsPartner appelle le provider et remonte le messageId (cas nominal)", async () => {
    vi.stubEnv("SMSPARTNER_API_KEY", "api-key");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        text: vi.fn().mockResolvedValue(JSON.stringify({ message_id: "msg-1" })),
      }),
    );

    await expect(sendOtpViaSmsPartner("+33612345678", "123456")).resolves.toEqual({ messageId: "msg-1" });
  });

  it("sendOtpViaSmsPartner retourne une erreur explicite si la clé API est absente (cas d'erreur)", async () => {
    vi.stubEnv("SMSPARTNER_API_KEY", "");

    await expect(sendOtpViaSmsPartner("+33612345678", "123456")).rejects.toThrow("Missing SMSPARTNER_API_KEY");
  });
});
