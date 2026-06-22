import { beforeEach, describe, expect, it, vi } from "vitest";

const { sendMailMock, createTransportMock } = vi.hoisted(() => {
  const sendMail = vi.fn();
  return {
    sendMailMock: sendMail,
    createTransportMock: vi.fn(() => ({
      sendMail,
    })),
  };
});

vi.mock("nodemailer", () => ({
  default: {
    createTransport: createTransportMock,
  },
}));

import handler, { parseSendGainEmailBody } from "./send-gain-email";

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

describe("send-gain-email API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("SUPABASE_URL", "https://test.supabase.co");
    vi.stubEnv("SUPABASE_ANON_KEY", "anon-key");
    vi.stubEnv("INTERNAL_FUNCTIONS_SECRET", "shared-secret");
    vi.stubEnv("IONOS_SMTP_HOST", "smtp.ionos.fr");
    vi.stubEnv("IONOS_SMTP_PORT", "465");
    vi.stubEnv("IONOS_SMTP_USER", "smtp-user");
    vi.stubEnv("IONOS_SMTP_PASSWORD", "smtp-password");
    vi.stubEnv("IONOS_SMTP_FROM", "Revyu <gain@revyu.fr>");
    vi.stubEnv("APP_ORIGIN", "https://app.revyu.fr");
    vi.stubEnv("SERVICE_ROLE_KEY", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    sendMailMock.mockResolvedValue({ messageId: "msg_123" });
  });

  it("parseSendGainEmailBody valide un payload minimal avec gameId/externalId (cas nominal)", () => {
    const parsed = parseSendGainEmailBody({
      gameId: "game-1",
      externalId: "player-1",
      email: "client@revyu.fr",
    });

    expect(parsed).toEqual({
      ok: true,
      value: {
        email: "client@revyu.fr",
        winId: null,
        gameId: "game-1",
        externalId: "player-1",
        fullName: null,
        phone: null,
      },
    });
  });

  it("parseSendGainEmailBody rejette un payload sans identifiant exploitable (cas d'erreur)", () => {
    expect(parseSendGainEmailBody({ email: "client@revyu.fr" })).toEqual({
      ok: false,
      error: "externalId is required",
    });
  });

  it("envoie un email SMTP après émission du token via Supabase issue (cas nominal)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        ok: true,
        winId: "win-1",
        token: "tok_123",
        redeemUrl: "https://app.revyu.fr/redeem?token=tok_123",
        qrDataUrl: "data:image/png;base64,AAA",
        prizeLabel: "Café offert",
      }),
    });

    vi.stubGlobal("fetch", fetchMock);

    const res = createMockResponse();
    await handler(
      {
        method: "POST",
        body: {
          gameId: "game-1",
          externalId: "player-1",
          email: "client@revyu.fr",
          fullName: "Alice",
          phone: "0600000000",
        },
        headers: {
          "x-forwarded-proto": "https",
          "x-forwarded-host": "preview.revyu.fr",
        },
      },
      res,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "https://test.supabase.co/functions/v1/issue",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          apikey: "anon-key",
          Authorization: "Bearer anon-key",
          Origin: "https://app.revyu.fr",
          "x-revyu-internal-secret": "shared-secret",
        }),
      }),
    );
    expect(createTransportMock).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "smtp.ionos.fr",
        port: 465,
        secure: true,
      }),
    );
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "client@revyu.fr",
        subject: "Roue de la fortune • Café offert",
      }),
    );
    expect(res.statusCode).toBe(200);
    expect(res.jsonBody).toEqual(
      expect.objectContaining({
        ok: true,
        winId: "win-1",
        token: "tok_123",
        redeemUrl: "https://app.revyu.fr/redeem?token=tok_123",
      }),
    );
  });

  it("retourne une erreur quand Supabase issue répond un payload invalide (cas d'erreur)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: vi.fn().mockResolvedValue({ ok: true, token: "tok_123" }),
      }),
    );

    const res = createMockResponse();
    await handler(
      {
        method: "POST",
        body: {
          winId: "win-1",
          externalId: "player-1",
          email: "client@revyu.fr",
        },
        headers: {
          host: "localhost:3000",
        },
      },
      res,
    );

    expect(sendMailMock).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(502);
    expect(res.jsonBody).toEqual({ error: "Invalid response from Supabase issue function" });
  });

  it("propage un conflit métier clair depuis Supabase issue sans envoyer d'email (cas d'erreur)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        json: vi.fn().mockResolvedValue({ error: "Cet email a déjà gagné." }),
      }),
    );

    const res = createMockResponse();
    await handler(
      {
        method: "POST",
        body: {
          winId: "win-1",
          externalId: "player-1",
          email: "client@revyu.fr",
        },
        headers: {
          host: "localhost:3000",
        },
      },
      res,
    );

    expect(sendMailMock).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(409);
    expect(res.jsonBody).toEqual({ error: "Cet email a déjà gagné." });
  });

  it("masque l'erreur interne de issue avant de la renvoyer au front (cas d'erreur)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: vi.fn().mockResolvedValue({ error: "Missing or invalid internal secret" }),
      }),
    );

    const res = createMockResponse();
    await handler(
      {
        method: "POST",
        body: {
          winId: "win-1",
          externalId: "player-1",
          email: "client@revyu.fr",
        },
        headers: {
          host: "localhost:3000",
        },
      },
      res,
    );

    expect(sendMailMock).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(401);
    expect(res.jsonBody).toEqual({ error: "Impossible d'envoyer l'email pour le moment." });
  });

  it("retourne une erreur explicite quand SUPABASE_ANON_KEY est absent (cas d'erreur)", async () => {
    vi.stubEnv("SUPABASE_ANON_KEY", "");

    const res = createMockResponse();
    await handler(
      {
        method: "POST",
        body: {
          winId: "win-1",
          externalId: "player-1",
          email: "client@revyu.fr",
        },
        headers: {
          host: "localhost:3000",
        },
      },
      res,
    );

    expect(res.statusCode).toBe(500);
    expect(res.jsonBody).toEqual({ error: "Missing SUPABASE_ANON_KEY (or VITE_SUPABASE_ANON_KEY)" });
    expect(createTransportMock).not.toHaveBeenCalled();
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it("retourne une erreur explicite quand INTERNAL_FUNCTIONS_SECRET est absent (cas d'erreur)", async () => {
    vi.stubEnv("INTERNAL_FUNCTIONS_SECRET", "");

    const res = createMockResponse();
    await handler(
      {
        method: "POST",
        body: {
          winId: "win-1",
          externalId: "player-1",
          email: "client@revyu.fr",
        },
        headers: {
          host: "localhost:3000",
        },
      },
      res,
    );

    expect(res.statusCode).toBe(500);
    expect(res.jsonBody).toEqual({ error: "Missing INTERNAL_FUNCTIONS_SECRET or SERVICE_ROLE_KEY" });
    expect(createTransportMock).not.toHaveBeenCalled();
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it("utilise la service role key comme fallback sécurisé quand le secret partagé manque", async () => {
    vi.stubEnv("INTERNAL_FUNCTIONS_SECRET", "");
    vi.stubEnv("SERVICE_ROLE_KEY", "service-role-key");

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        ok: true,
        winId: "win-1",
        token: "tok_123",
        redeemUrl: "https://app.revyu.fr/redeem?token=tok_123",
        qrDataUrl: "data:image/png;base64,AAA",
        prizeLabel: "Café offert",
      }),
    });

    vi.stubGlobal("fetch", fetchMock);

    const res = createMockResponse();
    await handler(
      {
        method: "POST",
        body: {
          gameId: "game-1",
          externalId: "player-1",
          email: "client@revyu.fr",
        },
        headers: {
          host: "localhost:3000",
        },
      },
      res,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "https://test.supabase.co/functions/v1/issue",
      expect.objectContaining({
        headers: expect.objectContaining({
          apikey: "service-role-key",
          Authorization: "Bearer service-role-key",
        }),
      }),
    );
    expect((fetchMock.mock.calls[0]?.[1] as { headers?: Record<string, string> }).headers?.["x-revyu-internal-secret"]).toBeUndefined();
    expect(res.statusCode).toBe(200);
  });

  it("rejette un payload sans externalId pour lier le gain au bon joueur (cas d'erreur)", async () => {
    const res = createMockResponse();
    await handler(
      {
        method: "POST",
        body: {
          winId: "win-1",
          email: "client@revyu.fr",
        },
        headers: {
          host: "localhost:3000",
        },
      },
      res,
    );

    expect(res.statusCode).toBe(400);
    expect(res.jsonBody).toEqual({ error: "externalId is required" });
    expect(createTransportMock).not.toHaveBeenCalled();
    expect(sendMailMock).not.toHaveBeenCalled();
  });

  it("retombe sur APP_ORIGIN si le host entrant n'est pas autorisé", async () => {
    vi.stubEnv("APP_ORIGINS", "https://preview.revyu.fr");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        ok: true,
        winId: "win-1",
        token: "tok_123",
        redeemUrl: "https://app.revyu.fr/redeem?token=tok_123",
        qrDataUrl: "data:image/png;base64,AAA",
        prizeLabel: "Café offert",
      }),
    });

    vi.stubGlobal("fetch", fetchMock);

    const res = createMockResponse();
    await handler(
      {
        method: "POST",
        body: {
          winId: "win-1",
          externalId: "player-1",
          email: "client@revyu.fr",
        },
        headers: {
          "x-forwarded-proto": "https",
          "x-forwarded-host": "evil.example",
        },
      },
      res,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "https://test.supabase.co/functions/v1/issue",
      expect.objectContaining({
        headers: expect.objectContaining({
          Origin: "https://app.revyu.fr",
          Referer: "https://app.revyu.fr/",
        }),
      }),
    );
    expect(res.statusCode).toBe(200);
  });
});
