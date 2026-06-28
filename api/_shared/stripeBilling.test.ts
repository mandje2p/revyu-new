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

  it("utilise l'alias Vercel STRIPE_PRICE_MONTHLY pour les plans mensuels (cas nominal)", async () => {
    vi.stubEnv("STRIPE_PRICE_ID", "");
    vi.stubEnv("STRIPE_PRICE_ID_MONTHLY", "");
    vi.stubEnv("STRIPE_PRICE_MONTHLY", "price_month_alias");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ id: "cs_test_month_alias", url: "https://checkout.stripe.com/c/pay/cs_test_month_alias" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await createStripeCheckoutSession({
      user: { id: "user-1", email: "billing@example.com", user_metadata: {} } as never,
      orgId: "org-1",
      headers: { origin: "https://app.revyu.fr" },
      plan: "trial",
    });

    const requestOptions = fetchMock.mock.calls[0]?.[1] as { body: string };
    expect(requestOptions.body).toContain("line_items%5B0%5D%5Bprice%5D=price_month_alias");
  });

  it("utilise l'alias Vercel STRIPE_PRICE_YEARLY pour le plan annuel (cas nominal)", async () => {
    vi.stubEnv("STRIPE_PRICE_ID_YEARLY", "");
    vi.stubEnv("STRIPE_PRICE_YEARLY", "price_year_alias");
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ id: "cs_test_year_alias", url: "https://checkout.stripe.com/c/pay/cs_test_year_alias" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await createStripeCheckoutSession({
      user: { id: "user-1", email: "billing@example.com", user_metadata: {} } as never,
      orgId: "org-1",
      headers: { origin: "https://app.revyu.fr" },
      plan: "yearly",
    });

    const requestOptions = fetchMock.mock.calls[0]?.[1] as { body: string };
    expect(requestOptions.body).toContain("line_items%5B0%5D%5Bprice%5D=price_year_alias");
  });

  it("ajoute un essai de 7 jours et conserve les query params de retour (cas nominal)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ id: "cs_test_trial", url: "https://checkout.stripe.com/c/pay/cs_test_trial" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await createStripeCheckoutSession({
      user: { id: "user-1", email: "billing@example.com", user_metadata: {} } as never,
      orgId: "org-1",
      headers: { origin: "https://app.revyu.fr" },
      plan: "trial",
      returnPath: "/onboarding?step=summary&plan=trial",
      cancelPath: "/onboarding?step=plans&plan=trial",
    });

    const requestOptions = fetchMock.mock.calls[0]?.[1] as { body: string };
    expect(requestOptions.body).toContain("subscription_data%5Btrial_period_days%5D=7");
    expect(requestOptions.body).toContain("success_url=https%3A%2F%2Fapp.revyu.fr%2Fonboarding%3Fstep%3Dsummary%26plan%3Dtrial%26billing%3Dsuccess");
    expect(requestOptions.body).toContain("cancel_url=https%3A%2F%2Fapp.revyu.fr%2Fonboarding%3Fstep%3Dplans%26plan%3Dtrial%26billing%3Dcancelled");
  });

  it("crée ou réutilise un coupon Stripe pour le mensuel promotionnel (cas nominal)", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        text: async () => JSON.stringify({ id: "coupon_intro_20" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        text: async () => JSON.stringify({ id: "cs_test_intro", url: "https://checkout.stripe.com/c/pay/cs_test_intro" }),
      });
    vi.stubGlobal("fetch", fetchMock);

    await createStripeCheckoutSession({
      user: { id: "user-1", email: "billing@example.com", user_metadata: {} } as never,
      orgId: "org-1",
      headers: { origin: "https://app.revyu.fr" },
      plan: "monthly_intro",
    });

    const checkoutRequestOptions = fetchMock.mock.calls[1]?.[1] as { body: string };
    expect(checkoutRequestOptions.body).toContain("discounts%5B0%5D%5Bcoupon%5D=coupon_intro_20");
    expect(checkoutRequestOptions.body).toContain("metadata%5Bplan_code%5D=monthly_intro");
    expect(checkoutRequestOptions.body).toContain("metadata%5Bplan_name%5D=Premium+mensuel+-20%25");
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

  it("ignore un webhook plus ancien que le dernier événement déjà synchronisé (cas d'erreur)", async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        org_id: "org-1",
        stripe_customer_id: "cus_123",
        stripe_subscription_id: "sub_123",
        stripe_checkout_session_id: null,
        stripe_price_id: "price_123",
        stripe_product_id: "prod_123",
        plan_name: "Premium annuel",
        subscription_status: "active",
        amount_cents: 4999,
        currency: "eur",
        billing_interval: "year",
        cancel_at_period_end: false,
        current_period_start: null,
        current_period_end: null,
        next_billing_at: null,
        checkout_completed_at: null,
        latest_invoice_id: null,
        latest_invoice_status: null,
        last_webhook_event_id: "evt_latest",
        last_webhook_event_type: "customer.subscription.updated",
        last_webhook_received_at: "2026-06-25T11:00:00.000Z",
      },
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq, maybeSingle });
    createClientMock.mockReturnValue({
      from: vi.fn().mockReturnValue({ select, upsert }),
    });

    const result = await syncStripeWebhookEvent({
      id: "evt_stale",
      type: "customer.subscription.updated",
      created: Math.floor(Date.parse("2026-06-25T10:00:00.000Z") / 1000),
      data: {
        object: {
          id: "sub_123",
          customer: "cus_123",
          status: "past_due",
          metadata: { org_id: "org-1" },
        },
      },
    });

    expect(result).toEqual({ synced: false, orgId: "org-1" });
    expect(upsert).not.toHaveBeenCalled();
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

  it("dérive le plan_name depuis billing_interval quand le prix Stripe n'a pas de nickname (cas nominal)", async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });
    createClientMock.mockReturnValue({
      from: vi.fn().mockReturnValue({ select, upsert }),
    });

    await syncStripeWebhookEvent({
      id: "evt_plan_derive",
      type: "customer.subscription.updated",
      created: Math.floor(Date.parse("2026-06-25T10:00:00.000Z") / 1000),
      data: {
        object: {
          id: "sub_123",
          customer: "cus_123",
          status: "active",
          metadata: { org_id: "org-1" },
          current_period_start: 1782345600,
          current_period_end: 1813881600,
          items: {
            data: [
              {
                price: {
                  id: "price_year",
                  product: "prod_123",
                  unit_amount: 383000,
                  currency: "aed",
                  recurring: { interval: "year" },
                },
              },
            ],
          },
        },
      },
    });

    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        plan_name: "Premium annuel",
        billing_interval: "year",
        amount_cents: 383000,
        currency: "aed",
        current_period_start: "2026-06-25T00:00:00.000Z",
        current_period_end: "2027-06-25T00:00:00.000Z",
        checkout_completed_at: "2026-06-25T10:00:00.000Z",
      }),
      { onConflict: "org_id" },
    );
  });

  it("met à jour current_period_start/current_period_end depuis un événement invoice.payment_succeeded (cas nominal)", async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        org_id: "org-1",
        stripe_customer_id: "cus_123",
        stripe_subscription_id: "sub_123",
        stripe_checkout_session_id: null,
        stripe_price_id: "price_month",
        stripe_product_id: "prod_123",
        plan_name: "Premium mensuel",
        subscription_status: "active",
        amount_cents: 39900,
        currency: "aed",
        billing_interval: "month",
        cancel_at_period_end: false,
        current_period_start: null,
        current_period_end: null,
        next_billing_at: null,
        checkout_completed_at: "2026-06-01T10:00:00.000Z",
        latest_invoice_id: null,
        latest_invoice_status: null,
        last_webhook_event_id: "evt_prev",
        last_webhook_event_type: "invoice.payment_succeeded",
        last_webhook_received_at: "2026-06-01T10:00:00.000Z",
      },
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq, maybeSingle });
    createClientMock.mockReturnValue({
      from: vi.fn().mockReturnValue({ select, upsert }),
    });

    await syncStripeWebhookEvent({
      id: "evt_invoice_period",
      type: "invoice.payment_succeeded",
      created: Math.floor(Date.parse("2026-07-01T10:00:00.000Z") / 1000),
      data: {
        object: {
          id: "in_renew_1",
          customer: "cus_123",
          subscription: "sub_123",
          status: "paid",
          currency: "aed",
          amount_paid: 39900,
          period_end: 1785024000,
          lines: {
            data: [
              {
                price: {
                  id: "price_month",
                  product: "prod_123",
                  unit_amount: 39900,
                  currency: "aed",
                  recurring: { interval: "month" },
                },
                period: { start: 1782345600, end: 1785024000 },
              },
            ],
          },
        },
      },
    });

    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        plan_name: "Premium mensuel",
        billing_interval: "month",
        current_period_start: "2026-06-25T00:00:00.000Z",
        current_period_end: "2026-07-26T00:00:00.000Z",
        latest_invoice_id: "in_renew_1",
        latest_invoice_status: "paid",
        checkout_completed_at: "2026-06-01T10:00:00.000Z",
      }),
      { onConflict: "org_id" },
    );
  });
});
