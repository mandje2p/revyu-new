import { beforeEach, describe, expect, it, vi } from "vitest";

const createClientMock = vi.fn();

vi.mock("@supabase/supabase-js", () => ({
  createClient: (...args: unknown[]) => createClientMock(...args),
}));

import {
  createStripeCheckoutSession,
  createStripePortalSession,
  parseConfiguredAppOrigins,
  resolveAppOriginFromHeaders,
  syncStripeWebhookEvent,
} from "./stripeBilling";

describe("stripeBilling origin helpers", () => {
  it("normalise les origines configurées et supprime les doublons (cas nominal)", () => {
    expect(parseConfiguredAppOrigins("https://app.revyu.fr, https://app.revyu.fr https://preview.revyu.fr ftp://bad")).toEqual([
      "https://app.revyu.fr",
      "https://preview.revyu.fr",
    ]);
  });

  it("rejette une origine non autorisée et retombe sur le fallback (cas d'erreur)", () => {
    expect(
      resolveAppOriginFromHeaders(
        { origin: "https://evil.example.com" },
        "https://app.revyu.fr",
        ["https://app.revyu.fr"],
      ),
    ).toBe("https://app.revyu.fr");
  });
});

describe("stripeBilling Stripe API", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_123");
    vi.stubEnv("STRIPE_PRICE_ID", "price_123");
    vi.stubEnv("STRIPE_PRICE_ID_YEARLY", "price_year_123");
    vi.stubEnv("APP_URL", "https://app.revyu.fr");
  });

  it("crée une session Stripe Checkout avec le price id du plan ciblé et les métadonnées d'organisation (cas nominal)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ id: "cs_test_123", url: "https://checkout.stripe.com/c/pay/cs_test_123" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await createStripeCheckoutSession({
      user: { id: "user-1", email: "billing@example.com", user_metadata: {} } as never,
      orgId: "org-1",
      headers: { origin: "https://app.revyu.fr" },
      plan: "yearly",
    });

    expect(result).toEqual({
      id: "cs_test_123",
      url: "https://checkout.stripe.com/c/pay/cs_test_123",
    });
    const requestOptions = fetchMock.mock.calls[0]?.[1] as { body: string };
    expect(requestOptions.body).toContain("line_items%5B0%5D%5Bprice%5D=price_year_123");
    expect(requestOptions.body).toContain("metadata%5Borg_id%5D=org-1");
    expect(requestOptions.body).toContain("metadata%5Bplan_code%5D=yearly");
    expect(requestOptions.body).toContain("metadata%5Bplan_name%5D=Premium+annuel");
  });

  it("échoue si Stripe ne renvoie pas d'URL de portail (cas d'erreur)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ id: "bps_123", url: null }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      createStripePortalSession({ customerId: "cus_123", headers: { origin: "https://app.revyu.fr" } }),
    ).rejects.toThrow("Stripe billing portal session missing URL.");
  });
});

describe("syncStripeWebhookEvent", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubEnv("SUPABASE_URL", "https://demo.supabase.co");
    vi.stubEnv("SERVICE_ROLE_KEY", "service-role-key");
  });

  it("synchronise un abonnement Stripe dans Supabase (cas nominal)", async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });
    createClientMock.mockReturnValue({
      from: vi.fn().mockReturnValue({ select, upsert }),
    });

    const result = await syncStripeWebhookEvent({
      id: "evt_1",
      type: "customer.subscription.updated",
      created: Math.floor(Date.parse("2026-06-25T10:00:00.000Z") / 1000),
      data: {
        object: {
          id: "sub_123",
          customer: "cus_123",
          status: "active",
          metadata: { org_id: "org-1" },
          current_period_end: 1785024000,
          items: {
            data: [
              {
                price: {
                  id: "price_123",
                  product: "prod_123",
                  nickname: "Premium Revyu",
                  unit_amount: 4999,
                  currency: "eur",
                  recurring: { interval: "month" },
                },
              },
            ],
          },
        },
      },
    });

    expect(result).toEqual({ synced: true, orgId: "org-1" });
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        org_id: "org-1",
        stripe_customer_id: "cus_123",
        stripe_subscription_id: "sub_123",
        subscription_status: "active",
        amount_cents: 4999,
      }),
      { onConflict: "org_id" },
    );
  });

  it("ignore un événement sans organisation résoluble (cas d'erreur)", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });
    const upsert = vi.fn().mockResolvedValue({ error: null });
    createClientMock.mockReturnValue({
      from: vi.fn().mockReturnValue({ select, upsert }),
    });

    const result = await syncStripeWebhookEvent({
      id: "evt_2",
      type: "invoice.payment_failed",
      data: {
        object: {
          id: "in_123",
          customer: "cus_missing",
          subscription: "sub_missing",
        },
      },
    });

    expect(result).toEqual({ synced: false, orgId: null });
    expect(upsert).not.toHaveBeenCalled();
  });
});
