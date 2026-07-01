import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sharedMocks = vi.hoisted(() => {
  const upsertMock = vi.fn();
  const maybeSingleMock = vi.fn();
  const selectMock = vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle: maybeSingleMock })) }));
  const fromMock = vi.fn(() => ({ select: selectMock, upsert: upsertMock }));

  return {
    upsertMock,
    maybeSingleMock,
    selectMock,
    fromMock,
    signUpMock: vi.fn(),
    getSessionMock: vi.fn(),
    getUserMock: vi.fn(),
    resolveOrgIdForUserMock: vi.fn(),
    createAuthenticatedSupabaseClient: vi.fn(),
    readBearerToken: vi.fn(),
    serviceFrom: fromMock,
  };
});

vi.mock("./_shared/phoneVerification.js", () => ({
  createAuthenticatedSupabaseClient: sharedMocks.createAuthenticatedSupabaseClient,
  readBearerToken: sharedMocks.readBearerToken,
  safeTrim: (value: unknown) => (typeof value === "string" ? value.trim() : null),
}));

vi.mock("./_shared/stripeBilling.js", () => ({
  resolveOrgIdForUser: (...args: unknown[]) => sharedMocks.resolveOrgIdForUserMock(...args),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ from: sharedMocks.serviceFrom }),
}));

type Headers = Record<string, string | undefined>;
type Req = {
  method: string;
  headers: Headers;
  body?: unknown;
};
type Res = {
  statusCode: number;
  body: unknown;
  headers: Record<string, string>;
  status(code: number): Res;
  json(payload: unknown): Res;
  end(): Res;
  setHeader(name: string, value: string): void;
};

function createRes(): Res {
  const res: Res = {
    statusCode: 0,
    body: undefined,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    end() {
      return this;
    },
    setHeader(name, value) {
      this.headers[name] = value;
    },
  };
  return res;
}

const ORIGINAL_SUPABASE_URL = process.env.SUPABASE_URL;
const ORIGINAL_SERVICE_ROLE = process.env.SERVICE_ROLE_KEY;

import handler from "./start-bronze-trial";

beforeEach(() => {
  sharedMocks.upsertMock.mockReset();
  sharedMocks.maybeSingleMock.mockReset();
  sharedMocks.selectMock.mockClear();
  sharedMocks.fromMock.mockClear();
  sharedMocks.signUpMock.mockReset();
  sharedMocks.getUserMock.mockReset();
  sharedMocks.getSessionMock.mockReset();
  sharedMocks.resolveOrgIdForUserMock.mockReset();
  sharedMocks.createAuthenticatedSupabaseClient.mockReset();
  sharedMocks.readBearerToken.mockReset();
  sharedMocks.serviceFrom.mockClear();

  sharedMocks.readBearerToken.mockImplementation((headers: Headers) => headers.authorization?.replace(/^Bearer\s+/i, "") ?? null);
  sharedMocks.createAuthenticatedSupabaseClient.mockImplementation(() => ({
    auth: {
      getUser: sharedMocks.getUserMock,
      getSession: sharedMocks.getSessionMock,
      signUp: sharedMocks.signUpMock,
    },
    from: sharedMocks.fromMock,
  }));

  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SERVICE_ROLE_KEY = "service-role-key";
});

afterEach(() => {
  process.env.SUPABASE_URL = ORIGINAL_SUPABASE_URL;
  process.env.SERVICE_ROLE_KEY = ORIGINAL_SERVICE_ROLE;
});

describe("start-bronze-trial", () => {
  it("rejette les requêtes non-POST", async () => {
    const req: Req = { method: "GET", headers: {} };
    const res = createRes();
    await handler(req as any, res as any);
    expect(res.statusCode).toBe(405);
  });

  it("refuse sans Bearer token", async () => {
    sharedMocks.readBearerToken.mockReturnValueOnce(null);
    const req: Req = { method: "POST", headers: {} };
    const res = createRes();
    await handler(req as any, res as any);
    expect(res.statusCode).toBe(401);
    expect((res.body as { error: string }).error).toMatch(/Authentification/);
  });

  it("échoue si l'utilisateur Supabase n'est pas authentifié", async () => {
    sharedMocks.getUserMock.mockResolvedValueOnce({ data: { user: null }, error: new Error("nope") });
    const req: Req = { method: "POST", headers: { authorization: "Bearer token" } };
    const res = createRes();
    await handler(req as any, res as any);
    expect(res.statusCode).toBe(401);
  });

  it("refuse si l'organisation ne peut pas être résolue", async () => {
    sharedMocks.getUserMock.mockResolvedValueOnce({ data: { user: { id: "u-1" } }, error: null });
    sharedMocks.resolveOrgIdForUserMock.mockResolvedValueOnce(null);
    const req: Req = { method: "POST", headers: { authorization: "Bearer token" } };
    const res = createRes();
    await handler(req as any, res as any);
    expect(res.statusCode).toBe(500);
  });

  it("refuse (409) si un abonnement Stripe est déjà actif sur l'org", async () => {
    sharedMocks.getUserMock.mockResolvedValueOnce({ data: { user: { id: "u-1" } }, error: null });
    sharedMocks.resolveOrgIdForUserMock.mockResolvedValueOnce("org-1");
    sharedMocks.maybeSingleMock.mockResolvedValueOnce({
      data: { subscription_status: "active", stripe_subscription_id: "sub_42", bronze_trial_ends_at: null },
      error: null,
    });

    const req: Req = { method: "POST", headers: { authorization: "Bearer token" } };
    const res = createRes();
    await handler(req as any, res as any);
    expect(res.statusCode).toBe(409);
    expect(sharedMocks.upsertMock).not.toHaveBeenCalled();
  });

  it("upsert Bronze en mode self_serve et renvoie les dates de fin d'essai", async () => {
    sharedMocks.getUserMock.mockResolvedValueOnce({ data: { user: { id: "u-1" } }, error: null });
    sharedMocks.resolveOrgIdForUserMock.mockResolvedValueOnce("org-1");
    sharedMocks.maybeSingleMock.mockResolvedValueOnce({
      data: { subscription_status: null, stripe_subscription_id: null, bronze_trial_ends_at: null },
      error: null,
    });
    sharedMocks.upsertMock.mockResolvedValueOnce({ error: null });

    const req: Req = { method: "POST", headers: { authorization: "Bearer token" } };
    const res = createRes();
    await handler(req as any, res as any);

    expect(res.statusCode).toBe(200);
    const body = res.body as { ok: boolean; orgId: string; bronzeTrialEndsAt: string };
    expect(body.ok).toBe(true);
    expect(body.orgId).toBe("org-1");
    expect(new Date(body.bronzeTrialEndsAt).getTime()).toBeGreaterThan(Date.now() + 6 * 24 * 60 * 60 * 1000);

    const upsertArg = sharedMocks.upsertMock.mock.calls[0][0];
    expect(upsertArg).toMatchObject({
      org_id: "org-1",
      plan_name: "Bronze",
      subscription_status: "trialing",
      billing_interval: "month",
      cancel_at_period_end: false,
      bronze_trial_origin: "self_serve",
      amount_cents: 0,
      currency: "eur",
    });
    expect(upsertArg.bronze_trial_ends_at).toBe(upsertArg.current_period_end);
  });

  it("répond 204 sur OPTIONS (CORS preflight)", async () => {
    const req: Req = { method: "OPTIONS", headers: {} };
    const res = createRes();
    await handler(req as any, res as any);
    expect(res.statusCode).toBe(204);
  });
});

