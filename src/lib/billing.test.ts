import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@supabase/supabase-js";

vi.mock("./org", () => ({
  ensureDefaultOrgForUser: vi.fn(),
}));

import {
  BILLING_PLAN_STORAGE_KEY,
  createCheckoutSession,
  createCustomerPortalSession,
  formatBillingAmount,
  formatBillingDateLabel,
  getBillingIntervalLabel,
  getBillingStatusTone,
  getBillingStatusLabel,
  isManagedBillingStatus,
  loadBillingSnapshot,
  readBillingPlanPreference,
  resolveBillingPlanPreference,
  writeBillingPlanPreference,
} from "./billing";

const buildUser = (overrides: Partial<User> = {}): User =>
  ({
    id: "user-1",
    app_metadata: {},
    user_metadata: {},
    aud: "authenticated",
    created_at: "2026-06-25T00:00:00.000Z",
    email: "billing@example.com",
    ...overrides,
  }) as User;

describe("billing helpers", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("traduit les statuts Stripe et gère le fallback (cas nominal + erreur)", () => {
    expect(getBillingStatusLabel("active")).toBe("Abonnement actif");
    expect(getBillingStatusLabel("mystery_status")).toBe("Statut Stripe à vérifier");
    expect(getBillingStatusTone("active")).toBe("success");
    expect(getBillingStatusTone("canceled")).toBe("danger");
    expect(isManagedBillingStatus("past_due")).toBe(true);
    expect(isManagedBillingStatus("inactive")).toBe(false);
  });

  it("formate les montants, dates et intervalles avec un fallback sûr (cas nominal + erreur)", () => {
    expect(formatBillingAmount(4999, "eur")).toContain("49,99");
    expect(formatBillingAmount(null, "eur")).toBe("En attente de synchronisation");
    expect(formatBillingDateLabel("2026-07-15T00:00:00.000Z")).toBe("15 juil. 2026");
    expect(formatBillingDateLabel("date-invalide")).toBe("En attente");
    expect(getBillingIntervalLabel("month")).toBe("par mois");
    expect(getBillingIntervalLabel(null)).toBe("cadence à confirmer");
  });

  it("résout et persiste la préférence de plan billing côté navigateur (cas nominal + erreur)", () => {
    window.localStorage.removeItem(BILLING_PLAN_STORAGE_KEY);

    expect(resolveBillingPlanPreference("year", null)).toBe("yearly");
    expect(resolveBillingPlanPreference(null, "monthly")).toBe("monthly");
    expect(readBillingPlanPreference(window.localStorage)).toBeNull();

    writeBillingPlanPreference(window.localStorage, "yearly");
    expect(window.localStorage.getItem(BILLING_PLAN_STORAGE_KEY)).toBe("yearly");
    expect(readBillingPlanPreference(window.localStorage)).toBe("yearly");

    window.localStorage.setItem(BILLING_PLAN_STORAGE_KEY, "invalid-plan");
    expect(readBillingPlanPreference(window.localStorage)).toBeNull();
  });
});

describe("loadBillingSnapshot", () => {
  it("charge et normalise le snapshot de facturation Supabase (cas nominal)", async () => {
    const { ensureDefaultOrgForUser } = await import("./org");
    vi.mocked(ensureDefaultOrgForUser).mockResolvedValue("org-1");

    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        org_id: "org-1",
        stripe_customer_id: "cus_123",
        stripe_subscription_id: "sub_123",
        stripe_price_id: "price_123",
        stripe_product_id: "prod_123",
        plan_name: "Premium Revyu",
        subscription_status: "active",
        amount_cents: 4999,
        currency: "eur",
        billing_interval: "month",
        cancel_at_period_end: false,
        current_period_end: "2026-07-15T00:00:00.000Z",
        next_billing_at: null,
        latest_invoice_status: "paid",
        last_webhook_received_at: "2026-06-25T08:00:00.000Z",
      },
      error: null,
    });
    const eq = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ eq });
    const from = vi.fn().mockReturnValue({ select });

    const snapshot = await loadBillingSnapshot({ from } as never, buildUser());

    expect(snapshot).toEqual(
      expect.objectContaining({
        orgId: "org-1",
        stripeCustomerId: "cus_123",
        subscriptionStatus: "active",
        amountCents: 4999,
        nextBillingAt: "2026-07-15T00:00:00.000Z",
      }),
    );
  });

  it("échoue si l'organisation n'est pas résolue (cas d'erreur)", async () => {
    const { ensureDefaultOrgForUser } = await import("./org");
    vi.mocked(ensureDefaultOrgForUser).mockResolvedValue(null);

    await expect(loadBillingSnapshot({} as never, buildUser())).rejects.toThrow(
      "Impossible de résoudre l'organisation du compte.",
    );
  });
});

describe("billing API client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("crée une session checkout côté frontend (cas nominal)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ url: "https://checkout.stripe.com/c/pay/cs_test" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await createCheckoutSession("token-123", { returnPath: "/settings", plan: "yearly" });

    expect(result).toEqual({ url: "https://checkout.stripe.com/c/pay/cs_test" });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/stripe-checkout",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer token-123" }),
        body: JSON.stringify({ returnPath: "/settings", plan: "yearly" }),
      }),
    );
  });

  it("remonte l'erreur backend du portail client (cas d'erreur)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: "Aucun client Stripe synchronisé pour ce compte." }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(createCustomerPortalSession("token-123")).rejects.toThrow(
      "Aucun client Stripe synchronisé pour ce compte.",
    );
  });
});
