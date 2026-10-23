import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "./dbClient";
import { API_BASE_URL } from "./apiClient";

vi.mock("./org", () => ({
  ensureDefaultOrgForUser: vi.fn(),
}));

import {
  BILLING_PLAN_STORAGE_KEY,
  computeNextBillingDate,
  createCheckoutSession,
  createCustomerPortalSession,
  formatBillingAmount,
  formatBillingDateLabel,
  getAvailableBillingPlansForInterval,
  getBillingIntervalLabel,
  getBillingStatusTone,
  getBillingStatusLabel,
  getPlanBadge,
  isManagedBillingStatus,
  isOnboardingBillingStatus,
  isPreviewAccessible,
  loadBillingSnapshot,
  readBillingPlanPreference,
  resolveBillingAccessState,
  resolveBillingPlanPreference,
  startBronzeTrial,
  writeBillingPlanPreference,
} from "./billing";

const buildUser = (overrides: Partial<AuthUser> = {}): AuthUser =>
  ({
    id: "user-1",
    app_metadata: {},
    user_metadata: {},
    aud: "authenticated",
    created_at: "2026-06-25T00:00:00.000Z",
    email: "billing@example.com",
    ...overrides,
  }) as AuthUser;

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
    expect(isOnboardingBillingStatus("trialing")).toBe(true);
    expect(
      isOnboardingBillingStatus({
        subscriptionStatus: "inactive",
        checkoutSessionId: "cs_123",
        checkoutCompletedAt: "2026-06-26T09:00:00.000Z",
      }),
    ).toBe(true);
    expect(isOnboardingBillingStatus("past_due")).toBe(false);
    expect(
      isOnboardingBillingStatus({
        subscriptionStatus: "inactive",
        checkoutSessionId: "cs_123",
        checkoutCompletedAt: null,
      }),
    ).toBe(false);
  });

  it("formate les montants, dates et intervalles avec un fallback sûr (cas nominal + erreur)", () => {
    expect(formatBillingAmount(4999, "eur")).toContain("49,99");
    expect(formatBillingAmount(null, "eur")).toBe("En attente de synchronisation");
    expect(formatBillingDateLabel("2026-07-15T00:00:00.000Z")).toBe("15 juil. 2026");
    expect(formatBillingDateLabel("date-invalide")).toBe("En attente");
    expect(getBillingIntervalLabel("month")).toBe("par mois");
    expect(getBillingIntervalLabel(null)).toBe("cadence à confirmer");
  });

  it("filtre les plans disponibles selon l'intervalle de l'abonnement courant (cas nominal + erreur)", () => {
    const codes = (interval: string | null) => getAvailableBillingPlansForInterval(interval).map((plan) => plan.code);

    expect(codes("year")).toEqual(["starter_yearly", "pro_yearly"]);
    expect(codes("month")).toEqual(["starter_monthly", "starter_yearly", "pro_monthly", "pro_yearly"]);
    expect(codes(null)).toEqual(["trial", "starter_monthly", "starter_yearly", "pro_monthly", "pro_yearly"]);
    expect(codes("day")).toEqual(["trial", "starter_monthly", "starter_yearly", "pro_monthly", "pro_yearly"]);
  });

  it("calcule les badges Essai / Starter / Pro selon statut + nom du plan (cas nominal + erreur)", () => {
    expect(getPlanBadge({ subscriptionStatus: "trialing", billingInterval: null })?.tier).toBe("trial");
    expect(getPlanBadge({ subscriptionStatus: "active", billingInterval: "year", planName: "Pro" })?.tier).toBe("pro");
    expect(getPlanBadge({ subscriptionStatus: "active", billingInterval: "month", planName: "Starter" })?.tier).toBe("starter");
    // Anciens abonnements (« Premium ») : affichés comme Starter.
    expect(getPlanBadge({ subscriptionStatus: "active", billingInterval: null, planName: "Premium" })?.tier).toBe("starter");
    expect(getPlanBadge(null)).toBeNull();
    expect(getPlanBadge({ subscriptionStatus: "inactive", billingInterval: "month" })).toBeNull();
  });

  it("calcule la prochaine échéance +1 mois / +1 an (cas nominal + erreur)", () => {
    expect(computeNextBillingDate("2026-06-15T00:00:00.000Z", "month")).toMatch(/^2026-07-15/);
    expect(computeNextBillingDate("2026-06-15T00:00:00.000Z", "year")).toMatch(/^2027-06-15/);
    expect(computeNextBillingDate(null, "month", new Date("2026-06-15T00:00:00.000Z"))).toMatch(/^2026-07-15/);
    expect(computeNextBillingDate("not-a-date", "month")).toBeNull();
    expect(computeNextBillingDate("2026-06-15T00:00:00.000Z", null)).toBeNull();
    expect(computeNextBillingDate("2026-06-15T00:00:00.000Z", "day")).toBeNull();
  });

  it("détecte les accès SAAS en fonction du statut Stripe (cas nominal + erreur)", () => {
    const now = new Date("2026-06-26T12:00:00.000Z");

    const trialingActive = resolveBillingAccessState(
      { subscriptionStatus: "trialing", currentPeriodEnd: "2026-07-01T00:00:00.000Z" },
      now,
    );
    expect(trialingActive.isTrialActive).toBe(true);
    expect(trialingActive.isTrialExpired).toBe(false);
    expect(trialingActive.isReadOnlyAccess).toBe(false);

    const trialingExpired = resolveBillingAccessState(
      { subscriptionStatus: "trialing", currentPeriodEnd: "2026-06-20T00:00:00.000Z" },
      now,
    );
    expect(trialingExpired.isTrialExpired).toBe(true);
    expect(trialingExpired.isReadOnlyAccess).toBe(true);

    const active = resolveBillingAccessState(
      { subscriptionStatus: "active", currentPeriodEnd: "2026-07-01T00:00:00.000Z" },
      now,
    );
    expect(active.isActiveSubscription).toBe(true);
    expect(active.isReadOnlyAccess).toBe(false);

    const inactive = resolveBillingAccessState(
      { subscriptionStatus: "inactive", currentPeriodEnd: null },
      now,
    );
    expect(inactive.isReadOnlyAccess).toBe(true);
    expect(isPreviewAccessible({ subscriptionStatus: "inactive", currentPeriodEnd: null }, now)).toBe(false);
  });

  it("résout et persiste la préférence de plan billing côté navigateur (cas nominal + erreur)", () => {
    window.localStorage.removeItem(BILLING_PLAN_STORAGE_KEY);

    expect(resolveBillingPlanPreference("year", null)).toBe("starter_yearly");
    expect(resolveBillingPlanPreference("year", "pro_yearly")).toBe("pro_yearly");
    expect(resolveBillingPlanPreference(null, "trial")).toBe("trial");
    expect(resolveBillingPlanPreference("month", "pro_monthly")).toBe("pro_monthly");
    expect(readBillingPlanPreference(window.localStorage)).toBeNull();

    writeBillingPlanPreference(window.localStorage, "pro_monthly");
    expect(window.localStorage.getItem(BILLING_PLAN_STORAGE_KEY)).toBe("pro_monthly");
    expect(readBillingPlanPreference(window.localStorage)).toBe("pro_monthly");

    // Anciens codes encore présents dans des navigateurs : convertis vers Starter.
    window.localStorage.setItem(BILLING_PLAN_STORAGE_KEY, "monthly_intro");
    expect(readBillingPlanPreference(window.localStorage)).toBe("starter_monthly");
    window.localStorage.setItem(BILLING_PLAN_STORAGE_KEY, "yearly");
    expect(readBillingPlanPreference(window.localStorage)).toBe("starter_yearly");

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
        stripe_checkout_session_id: "cs_123",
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
        checkout_completed_at: "2026-06-25T08:05:00.000Z",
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
        checkoutSessionId: "cs_123",
        checkoutCompletedAt: "2026-06-25T08:05:00.000Z",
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

    const result = await createCheckoutSession("token-123", {
      returnPath: "/onboarding?step=summary&plan=trial",
      cancelPath: "/onboarding?step=plans&plan=trial",
      plan: "trial",
    });

    expect(result).toEqual({ url: "https://checkout.stripe.com/c/pay/cs_test" });
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/stripe-checkout`,
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer token-123" }),
        body: JSON.stringify({
          returnPath: "/onboarding?step=summary&plan=trial",
          cancelPath: "/onboarding?step=plans&plan=trial",
          plan: "trial",
        }),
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

describe("startBronzeTrial", () => {
  it("appelle /api/start-bronze-trial avec le Bearer et renvoie les dates d'essai", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        orgId: "org-1",
        bronzeTrialEndsAt: "2026-07-08T10:00:00.000Z",
        currentPeriodEnd: "2026-07-08T10:00:00.000Z",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await startBronzeTrial("token-bronze");

    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/api/start-bronze-trial`, {
      method: "POST",
      headers: { Authorization: "Bearer token-bronze", "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    expect(result).toEqual({
      orgId: "org-1",
      bronzeTrialEndsAt: "2026-07-08T10:00:00.000Z",
      currentPeriodEnd: "2026-07-08T10:00:00.000Z",
    });
  });

  it("propage l'erreur renvoyée par l'API Bronze (ex: abonnement Stripe déjà actif)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ error: "Un abonnement Stripe est déjà actif sur ce compte." }),
      }),
    );

    await expect(startBronzeTrial("token-bronze")).rejects.toThrow(
      "Un abonnement Stripe est déjà actif sur ce compte.",
    );
  });
});
