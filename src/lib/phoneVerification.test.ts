import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { maskPhoneNumber, normalizePhoneNumber, sendPhoneOtp, verifyPhoneOtp } from "./phoneVerification";

describe("src/lib/phoneVerification", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("normalizePhoneNumber nettoie un numéro international (cas nominal)", () => {
    expect(normalizePhoneNumber("+33 6 12 34 56 78")).toBe("+33612345678");
    expect(maskPhoneNumber("+33612345678")).toBe("+336••••••78");
  });

  it("normalizePhoneNumber rejette un format invalide (cas d'erreur)", () => {
    expect(normalizePhoneNumber("abc")).toBeNull();
  });

  it("sendPhoneOtp poste le payload avec le bearer token (cas nominal)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        ok: true,
        phone: "+33612345678",
        maskedPhone: "+336•••••78",
        expiresAt: "2026-06-21T12:00:00.000Z",
        cooldownSeconds: 60,
        requestId: "otp-1",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(sendPhoneOtp("token-1", { phone: "+33612345678" })).resolves.toEqual(
      expect.objectContaining({
        ok: true,
        requestId: "otp-1",
      }),
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/send-phone-otp",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer token-1",
        }),
      }),
    );
  });

  it("verifyPhoneOtp remonte l'erreur backend lisible (cas d'erreur)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: vi.fn().mockResolvedValue({ error: "Le code OTP est invalide." }),
      }),
    );

    await expect(verifyPhoneOtp("token-1", { code: "123456" })).rejects.toThrow("Le code OTP est invalide.");
  });
});
