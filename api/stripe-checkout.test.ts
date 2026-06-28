import { beforeEach, describe, expect, it, vi } from "vitest";

import handler from "./stripe-checkout";

vi.mock("./_shared/phoneVerification", () => ({
  createAuthenticatedSupabaseClient: vi.fn(),
  readBearerToken: vi.fn(),
}));

vi.mock("./_shared/stripeBilling", () => ({
  createStripeCheckoutSession: vi.fn(),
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

describe("stripe-checkout API", () => {
  beforeEach(async () => {
    vi.resetAllMocks();
    const { readBearerToken, createAuthenticatedSupabaseClient } = await import("./_shared/phoneVerification");
    const { createStripeCheckoutSession, loadBillingSubscriptionForOrg, resolveOrgIdForUser } = await import("./_shared/stripeBilling");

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
    vi.mocked(loadBillingSubscriptionForOrg).mockResolvedValue(null);
    vi.mocked(createStripeCheckoutSession).mockResolvedValue({
      id: "cs_123",
      url: "https://checkout.stripe.com/c/pay/cs_123",
    });
  });

  it("retourne une URL Checkout Stripe quand le compte est éligible (cas nominal)", async () => {
    const res = createMockResponse();

    await handler(
      {
        method: "POST",
        headers: {},
        body: {
          returnPath: "/onboarding?step=summary&plan=trial",
          cancelPath: "/onboarding?step=plans&plan=trial",
          plan: "trial",
        },
      },
      res,
    );

    expect(res.statusCode).toBe(200);
    expect(res.jsonBody).toEqual({
      ok: true,
      orgId: "org-1",
      url: "https://checkout.stripe.com/c/pay/cs_123",
      checkoutSessionId: "cs_123",
    });
    const { createStripeCheckoutSession } = await import("./_shared/stripeBilling");
    expect(createStripeCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({
        returnPath: "/onboarding?step=summary&plan=trial",
        cancelPath: "/onboarding?step=plans&plan=trial",
        plan: "trial",
      }),
    );
  });

  it("bloque le checkout si un abonnement gérable existe déjà (cas d'erreur)", async () => {
    const { loadBillingSubscriptionForOrg } = await import("./_shared/stripeBilling");
    vi.mocked(loadBillingSubscriptionForOrg).mockResolvedValue({
      stripe_customer_id: "cus_123",
      subscription_status: "active",
    } as never);

    const res = createMockResponse();
    await handler({ method: "POST", headers: {}, body: {} }, res);

    expect(res.statusCode).toBe(409);
    expect(res.jsonBody).toEqual({
      error: "Un abonnement Stripe existe déjà. Ouvrez le portail client pour le gérer.",
    });
  });
});
