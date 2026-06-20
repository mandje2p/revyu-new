import { beforeEach, describe, expect, it, vi } from "vitest";

const sharedMocks = vi.hoisted(() => ({
  createAuthenticatedSupabaseClient: vi.fn(),
  hashOtpCode: vi.fn((value: string) => `hashed:${value}`),
  normalizePhoneNumber: vi.fn((value: string) => {
    const trimmed = value.trim();
    return trimmed ? trimmed.replace(/\s+/g, "") : null;
  }),
  readBearerToken: vi.fn(() => "access-token"),
}));

vi.mock("./_shared/phoneVerification.js", () => ({
  createAuthenticatedSupabaseClient: sharedMocks.createAuthenticatedSupabaseClient,
  hashOtpCode: sharedMocks.hashOtpCode,
  normalizePhoneNumber: sharedMocks.normalizePhoneNumber,
  readBearerToken: sharedMocks.readBearerToken,
}));

import handler, { parseVerifyPhoneOtpBody } from "./verify-phone-otp";

type MockResponse = {
  statusCode: number;
  jsonBody: unknown;
  ended: boolean;
  headers: Record<string, string>;
  setHeader: (name: string, value: string) => void;
  status: (code: number) => MockResponse;
  json: (body: unknown) => void;
  end: (body?: string) => void;
};

function createMockResponse(): MockResponse {
  return {
    statusCode: 200,
    jsonBody: null,
    ended: false,
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.jsonBody = body;
    },
    end() {
      this.ended = true;
    },
  };
}

function createSupabaseMock(options?: {
  latestOtp?: Record<string, unknown> | null;
}) {
  const latestOtp =
    options?.latestOtp ??
    ({
      id: "otp-1",
      user_id: "user-1",
      phone: "+33612345678",
      code_hash: "hashed:123456",
      attempts: 0,
      max_attempts: 5,
      provider_message_id: null,
      expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
      verified_at: null,
      created_at: new Date().toISOString(),
    } satisfies Record<string, unknown>);

  const phoneOtpsBuilder = {
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        is: vi.fn(() => ({
          order: vi.fn(() => ({
            limit: vi.fn().mockResolvedValue({ data: latestOtp ? [latestOtp] : [], error: null }),
          })),
        })),
      })),
    })),
    update: vi.fn(() => ({
      eq: vi.fn(() => ({
        is: vi.fn().mockResolvedValue({ error: null }),
      })),
    })),
  };

  const profilesBuilder = {
    update: vi.fn(() => ({
      eq: vi.fn().mockResolvedValue({ error: null }),
    })),
  };

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
    },
    from: vi.fn((table: string) => {
      if (table === "phone_otps") return phoneOtpsBuilder;
      if (table === "profiles") return profilesBuilder;
      throw new Error(`Unexpected table ${table}`);
    }),
    __phoneOtpsBuilder: phoneOtpsBuilder,
    __profilesBuilder: profilesBuilder,
  };
}

describe("verify-phone-otp API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("parseVerifyPhoneOtpBody valide un code OTP et un téléphone optionnel (cas nominal)", () => {
    expect(parseVerifyPhoneOtpBody({ code: "123456", phone: "+33 6 12 34 56 78" })).toEqual({
      ok: true,
      value: {
        code: "123456",
        phone: "+33612345678",
      },
    });
  });

  it("valide le bon OTP et marque le profil comme vérifié (cas nominal)", async () => {
    const supabase = createSupabaseMock();
    sharedMocks.createAuthenticatedSupabaseClient.mockReturnValue(supabase);

    const res = createMockResponse();
    await handler(
      {
        method: "POST",
        body: { code: "123456", phone: "+33612345678" },
        headers: {
          authorization: "Bearer access-token",
        },
      },
      res,
    );

    expect(sharedMocks.hashOtpCode).toHaveBeenCalledWith("123456");
    expect(supabase.__profilesBuilder.update).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: "+33612345678",
        phone_verified_at: expect.any(String),
      }),
    );
    expect(res.statusCode).toBe(200);
    expect(res.jsonBody).toEqual(
      expect.objectContaining({
        ok: true,
        phone: "+33612345678",
      }),
    );
  });

  it("retourne une erreur si le code OTP est invalide (cas d'erreur)", async () => {
    const supabase = createSupabaseMock();
    sharedMocks.createAuthenticatedSupabaseClient.mockReturnValue(supabase);

    const res = createMockResponse();
    await handler(
      {
        method: "POST",
        body: { code: "654321", phone: "+33612345678" },
        headers: {
          authorization: "Bearer access-token",
        },
      },
      res,
    );

    expect(res.statusCode).toBe(400);
    expect(res.jsonBody).toEqual({ error: "Le code OTP est invalide." });
  });
});
