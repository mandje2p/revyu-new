import { beforeEach, describe, expect, it, vi } from "vitest";

import handler from "./stripe-portal";

vi.mock("./_shared/phoneVerification", () => ({
  createAuthenticatedSupabaseClient: vi.fn(),
  readBearerToken: vi.fn(),
}));

vi.mock("./_shared/stripeBilling", () => ({
  createStripePortalSession: vi.fn(),
  loadBillingSubscriptionForOrg: vi.fn(),
  resolveOrgIdForUser: vi.fn(),
}));

type MockResponse = {
  statusCode: number;
  jsonBody: unknown;
  headers: Record<string, string>;
  ended: boolean;
  setHeader: (name: string, value: string) => void;
  status: (code: number) => MockResponse;
  json: (body: unknown) => void;
  end: (body?: string) => void;
};

function createMockResponse(): MockResponse {
  return {
    statusCode: 200,
    jsonBody: null,
    headers: {},
    ended: false,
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

describe("stripe-portal API", () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    const { readBearerToken, createAuthenticatedSupabaseClient } = await import("./_shared/phoneVerification");
    const { createStripePortalSession, loadBillingSubscriptionForOrg, resolveOrgIdForUser } = await import("./_shared/stripeBilling");

    vi.mocked(readBearerToken).mockReturnValue("token-123");
    vi.mocked(createAuthenticatedSupabaseClient).mockReturnValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "user-1", email: "billing@example.com", user_metadata: {} } },
          error: null,
        }),
      },
    } as never);
    vi.mocked(resolveOrgIdForUser).mockResolvedValue("org-1");
    vi.mocked(loadBillingSubscriptionForOrg).mockResolvedValue({
      stripe_customer_id: "cus_123",
      subscription_status: "active",
    } as never);
    vi.mocked(createStripePortalSession).mockResolvedValue({
      id: "bps_123",
      url: "https://billing.stripe.com/p/session/test_123",
    });
  });

  it("retourne une URL de portail client Stripe quand un customer est synchronisé (cas nominal)", async () => {
    const res = createMockResponse();

    await handler({ method: "POST", headers: {}, body: { returnPath: "/settings" } }, res);

    expect(res.statusCode).toBe(200);
    expect(res.jsonBody).toEqual({
      ok: true,
      orgId: "org-1",
      url: "https://billing.stripe.com/p/session/test_123",
      portalSessionId: "bps_123",
    });
  });

  it("retourne une erreur si aucun customer Stripe n'est synchronisé (cas d'erreur)", async () => {
    const { loadBillingSubscriptionForOrg } = await import("./_shared/stripeBilling");
    vi.mocked(loadBillingSubscriptionForOrg).mockResolvedValue(null);

    const res = createMockResponse();
    await handler({ method: "POST", headers: {}, body: {} }, res);

    expect(res.statusCode).toBe(409);
    expect(res.jsonBody).toEqual({
      error: "Aucun client Stripe synchronisé pour ce compte.",
    });
  });
});
