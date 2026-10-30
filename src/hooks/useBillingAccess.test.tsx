import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const loadBillingSnapshot = vi.fn();
const syncCheckoutSession = vi.fn();

vi.mock("./useAuth", () => ({ useAuth: () => ({ user: { id: "user-1" } }) }));
vi.mock("../lib/dbClient", () => ({ db: {}, isDbConfigured: true }));
vi.mock("../lib/apiClient", () => ({ getStoredToken: () => "token-1" }));
vi.mock("../lib/billing", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/billing")>()),
  loadBillingSnapshot: (...args: unknown[]) => loadBillingSnapshot(...args),
  syncCheckoutSession: (...args: unknown[]) => syncCheckoutSession(...args),
}));

const expired = { subscriptionStatus: "trialing", currentPeriodEnd: "2020-01-01T00:00:00.000Z" };
const active = { subscriptionStatus: "active", currentPeriodEnd: "2099-01-01T00:00:00.000Z" };

describe("useBillingAccess", () => {
  beforeEach(() => {
    vi.resetModules();
    loadBillingSnapshot.mockReset();
    syncCheckoutSession.mockReset();
  });

  it("relit l'abonnement chez Stripe quand l'essai paraît expiré, puis débloque l'app s'il a été payé", async () => {
    loadBillingSnapshot.mockResolvedValueOnce(expired).mockResolvedValueOnce(active);
    syncCheckoutSession.mockResolvedValue(true);
    const { useBillingAccess } = await import("./useBillingAccess");
    const { result } = renderHook(() => useBillingAccess());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(syncCheckoutSession).toHaveBeenCalledWith("token-1", null);
    expect(result.current.isTrialExpired).toBe(false);
  });

  it("reste bloqué si Stripe ne connaît aucun paiement", async () => {
    loadBillingSnapshot.mockResolvedValue(expired);
    syncCheckoutSession.mockResolvedValue(false);
    const { useBillingAccess } = await import("./useBillingAccess");
    const { result } = renderHook(() => useBillingAccess());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isTrialExpired).toBe(true);
  });

  it("ne sollicite pas Stripe pour un compte actif", async () => {
    loadBillingSnapshot.mockResolvedValue(active);
    const { useBillingAccess } = await import("./useBillingAccess");
    const { result } = renderHook(() => useBillingAccess());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(syncCheckoutSession).not.toHaveBeenCalled();
  });
});
