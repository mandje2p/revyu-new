import { beforeEach, describe, expect, it, vi } from "vitest";

const sharedMocks = vi.hoisted(() => ({
  createAuthenticatedSupabaseClient: vi.fn(),
  generateOtpCode: vi.fn(() => "123456"),
  hashOtpCode: vi.fn(() => "hashed-otp"),
  maskPhoneNumber: vi.fn((phone: string) => `masked:${phone}`),
  normalizePhoneNumber: vi.fn((value: string) => {
    const trimmed = value.trim();
    return trimmed ? trimmed.replace(/\s+/g, "") : null;
  }),
  readBearerToken: vi.fn(() => "access-token"),
  sendOtpViaSmsPartner: vi.fn().mockResolvedValue({ messageId: "provider-msg-1" }),
}));

vi.mock("./_shared/phoneVerification.js", () => ({
  OTP_COOLDOWN_SECONDS: 60,
  OTP_EXPIRY_MINUTES: 10,
  OTP_MAX_ATTEMPTS: 5,
  createAuthenticatedSupabaseClient: sharedMocks.createAuthenticatedSupabaseClient,
  generateOtpCode: sharedMocks.generateOtpCode,
  hashOtpCode: sharedMocks.hashOtpCode,
  maskPhoneNumber: sharedMocks.maskPhoneNumber,
  normalizePhoneNumber: sharedMocks.normalizePhoneNumber,
  readBearerToken: sharedMocks.readBearerToken,
  sendOtpViaSmsPartner: sharedMocks.sendOtpViaSmsPartner,
}));

import handler, { parseSendPhoneOtpBody } from "./send-phone-otp";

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
  profile?: { id: string; phone: string | null; phone_verified_at: string | null } | null;
  recentOtps?: unknown[];
  insertedOtp?: unknown;
}) {
  const profile = options?.profile ?? { id: "user-1", phone: null, phone_verified_at: null };
  const recentOtps = options?.recentOtps ?? [];
  const insertedOtp =
    options?.insertedOtp ??
    ({
      id: "otp-1",
      user_id: "user-1",
      phone: "+33612345678",
      code_hash: "hashed-otp",
      attempts: 0,
      max_attempts: 5,
      provider_message_id: null,
      expires_at: "2026-06-21T12:10:00.000Z",
      verified_at: null,
      created_at: "2026-06-21T12:00:00.000Z",
    } satisfies Record<string, unknown>);

  const profileBuilder = {
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        maybeSingle: vi.fn().mockResolvedValue({ data: profile, error: null }),
      })),
    })),
    upsert: vi.fn().mockResolvedValue({ error: null }),
  };

  const phoneOtpsBuilder = {
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        is: vi.fn(() => ({
          order: vi.fn(() => ({
            limit: vi.fn().mockResolvedValue({ data: recentOtps, error: null }),
          })),
        })),
      })),
    })),
    insert: vi.fn(() => ({
      select: vi.fn(() => ({
        single: vi.fn().mockResolvedValue({ data: insertedOtp, error: null }),
      })),
    })),
    update: vi.fn(() => ({
      eq: vi.fn().mockResolvedValue({ error: null }),
    })),
    delete: vi.fn(() => ({
      eq: vi.fn().mockResolvedValue({ error: null }),
    })),
  };

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } }, error: null }),
    },
    from: vi.fn((table: string) => {
      if (table === "profiles") return profileBuilder;
      if (table === "phone_otps") return phoneOtpsBuilder;
      throw new Error(`Unexpected table ${table}`);
    }),
    __profileBuilder: profileBuilder,
    __phoneOtpsBuilder: phoneOtpsBuilder,
  };
}

describe("send-phone-otp API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("parseSendPhoneOtpBody valide un téléphone normalisé (cas nominal)", () => {
    expect(parseSendPhoneOtpBody({ phone: "+33 6 12 34 56 78" })).toEqual({
      ok: true,
      value: {
        phone: "+33612345678",
      },
    });
  });

  it("envoie un OTP SMSPartner et persiste la demande OTP (cas nominal)", async () => {
    const supabase = createSupabaseMock();
    sharedMocks.createAuthenticatedSupabaseClient.mockReturnValue(supabase);

    const res = createMockResponse();
    await handler(
      {
        method: "POST",
        body: { phone: "+33612345678" },
        headers: {
          authorization: "Bearer access-token",
        },
      },
      res,
    );

    expect(sharedMocks.sendOtpViaSmsPartner).toHaveBeenCalledWith("+33612345678", "123456");
    expect(supabase.__profileBuilder.upsert).toHaveBeenCalledWith({
      id: "user-1",
      phone: "+33612345678",
      phone_verified_at: null,
    });
    expect(res.statusCode).toBe(200);
    expect(res.jsonBody).toEqual(
      expect.objectContaining({
        ok: true,
        phone: "+33612345678",
        maskedPhone: "masked:+33612345678",
        requestId: "otp-1",
      }),
    );
  });

  it("retourne 429 quand un OTP récent existe déjà pour le même numéro (cas d'erreur)", async () => {
    const now = new Date();
    const supabase = createSupabaseMock({
      recentOtps: [
        {
          id: "otp-recent",
          user_id: "user-1",
          phone: "+33612345678",
          code_hash: "hashed-otp",
          attempts: 0,
          max_attempts: 5,
          provider_message_id: null,
          expires_at: new Date(now.getTime() + 10 * 60_000).toISOString(),
          verified_at: null,
          created_at: new Date(now.getTime() - 15_000).toISOString(),
        },
      ],
    });
    sharedMocks.createAuthenticatedSupabaseClient.mockReturnValue(supabase);

    const res = createMockResponse();
    await handler(
      {
        method: "POST",
        body: { phone: "+33612345678" },
        headers: {
          authorization: "Bearer access-token",
        },
      },
      res,
    );

    expect(sharedMocks.sendOtpViaSmsPartner).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(429);
    expect(res.jsonBody).toEqual({
      error: expect.stringMatching(/Veuillez patienter/i),
    });
  });
});
