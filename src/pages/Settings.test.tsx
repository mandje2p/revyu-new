import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LanguageProvider } from "../contexts/LanguageContext";
import { Settings } from "./Settings";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../lib/supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabase: {},
}));

vi.mock("../lib/billing", async () => {
  const actual = await vi.importActual<typeof import("../lib/billing")>("../lib/billing");
  return {
    ...actual,
    loadBillingSnapshot: vi.fn(),
    createCheckoutSession: vi.fn(),
    createCustomerPortalSession: vi.fn(),
  };
});

const getUseAuthMock = async () => {
  const { useAuth } = (await import("../hooks/useAuth")) as { useAuth: ReturnType<typeof vi.fn> };
  return useAuth;
};

const getBillingMocks = async () => {
  const module = await import("../lib/billing");
  return {
    loadBillingSnapshot: vi.mocked(module.loadBillingSnapshot),
    createCheckoutSession: vi.mocked(module.createCheckoutSession),
    createCustomerPortalSession: vi.mocked(module.createCustomerPortalSession),
  };
};

const buildUser = (overrides: Record<string, unknown> = {}) => ({
  id: "user-1",
  email: "alice@example.com",
  user_metadata: {
    full_name: "Alice Doe",
    picture: "https://example.com/avatar.png",
  },
  ...overrides,
});

const buildBillingSnapshot = (overrides: Record<string, unknown> = {}) => ({
  orgId: "org-1",
  stripeCustomerId: "cus_123",
  stripeSubscriptionId: "sub_123",
  planName: "Premium Revyu",
  subscriptionStatus: "active",
  amountCents: 4999,
  currency: "eur",
  billingInterval: "month",
  cancelAtPeriodEnd: false,
  currentPeriodEnd: "2026-07-15T00:00:00.000Z",
  nextBillingAt: "2026-07-15T00:00:00.000Z",
  latestInvoiceStatus: "paid",
  lastWebhookReceivedAt: "2026-06-25T08:00:00.000Z",
  ...overrides,
});

const renderSettings = async (options?: {
  userOverrides?: Record<string, unknown>;
  billingOverrides?: Record<string, unknown>;
}) => {
  const useAuth = await getUseAuthMock();
  const billing = await getBillingMocks();

  useAuth.mockReturnValue({
    user: buildUser(options?.userOverrides),
    session: { access_token: "access-token-123" },
  });
  billing.loadBillingSnapshot.mockResolvedValue(buildBillingSnapshot(options?.billingOverrides) as never);
  billing.createCheckoutSession.mockResolvedValue({ url: "https://checkout.stripe.com/c/pay/cs_123" });
  billing.createCustomerPortalSession.mockResolvedValue({ url: "https://billing.stripe.com/p/session/test_123" });

  render(
    <LanguageProvider>
      <Settings />
    </LanguageProvider>,
  );
};

describe("Settings", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("revyu.language", "fr");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("pré-remplit le profil Supabase et charge le snapshot billing (cas nominal)", async () => {
    await renderSettings();

    await waitFor(() => expect(screen.getByLabelText("Nom complet")).toHaveValue("Alice Doe"));
    await waitFor(() => expect(screen.getByLabelText("Adresse e-mail")).toHaveValue("alice@example.com"));
    expect(screen.getByAltText("Avatar du compte")).toBeInTheDocument();
    expect(await screen.findByText("Premium Revyu")).toBeInTheDocument();
    expect(screen.getAllByText("Abonnement actif").length).toBeGreaterThan(0);
    expect(screen.getByText("49,99 €")).toBeInTheDocument();
  });

  it("pré-remplit uniquement l'email si aucun nom n'est présent dans les metadata (cas d'erreur)", async () => {
    await renderSettings({
      userOverrides: {
        id: "user-2",
        email: "no-name@example.com",
        user_metadata: {},
      },
    });

    await waitFor(() => expect(screen.getByLabelText("Adresse e-mail")).toHaveValue("no-name@example.com"));
    await waitFor(() => expect(screen.getByLabelText("Nom complet")).toHaveValue(""));
  });

  it("affiche les actions billing en français et garde les boutons au style normal-case", async () => {
    await renderSettings();

    expect(await screen.findByText("Billing Stripe")).toBeInTheDocument();
    expect(screen.getByText("15 juil. 2026")).toBeInTheDocument();
    expect(screen.getByText(/Statut billing · Abonnement actif/i)).toBeInTheDocument();
    expect(screen.getByText(/Plan checkout · Mensuel/i)).toBeInTheDocument();

    const actionButtons = [
      screen.getByRole("button", { name: "Enregistrer les modifications" }),
      screen.getByRole("button", { name: "Téléverser" }),
      screen.getByRole("button", { name: "Retirer" }),
      screen.getByRole("button", { name: "Actualiser la synchro" }),
      screen.getByRole("button", { name: "Passer au checkout" }),
      screen.getByRole("button", { name: "Ouvrir le portail client" }),
      screen.getByRole("button", { name: "Mettre à jour le mot de passe" }),
    ];

    actionButtons.forEach((button) => {
      expect(button).toHaveClass("app-shell-button", "normal-case");
    });
  });

  it("déclenche Stripe Checkout avec le token de session et le plan sélectionné (cas nominal)", async () => {
    const assignMock = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, assign: assignMock },
    });

    const billing = await getBillingMocks();
    const user = userEvent.setup();
    await renderSettings();

    await user.click(await screen.findByRole("button", { name: /Premium annuel/i }));
    await user.click(await screen.findByRole("button", { name: "Passer au checkout" }));

    expect(billing.createCheckoutSession).toHaveBeenCalledWith("access-token-123", { returnPath: "/settings", plan: "yearly" });
    expect(assignMock).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_123");
  });

  it("désactive le portail client tant qu'aucun customer Stripe n'est synchronisé (cas d'erreur)", async () => {
    await renderSettings({
      billingOverrides: {
        stripeCustomerId: null,
        subscriptionStatus: "inactive",
      },
    });

    expect(await screen.findByRole("button", { name: "Ouvrir le portail client" })).toBeDisabled();
  });

  it("affiche une erreur si le mot de passe actuel est vide (cas d'erreur)", async () => {
    const user = userEvent.setup();
    await renderSettings();

    await user.click(await screen.findByRole("button", { name: "Mettre à jour le mot de passe" }));
    expect(await screen.findByText("Le mot de passe actuel est requis")).toBeInTheDocument();
  });

  it("valide le mot de passe et affiche un message de succès (cas nominal)", async () => {
    const user = userEvent.setup();
    await renderSettings();

    await user.type(await screen.findByLabelText("Mot de passe actuel"), "OldPassw0rd");
    await user.type(screen.getByLabelText("Nouveau mot de passe"), "ValidPass1");
    await user.type(screen.getByLabelText("Confirmer le nouveau mot de passe"), "ValidPass1");

    await user.click(screen.getByRole("button", { name: "Mettre à jour le mot de passe" }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1100));
    });

    expect(screen.getByText("Mot de passe mis à jour avec succès.")).toBeInTheDocument();
    expect(screen.getByLabelText("Mot de passe actuel")).toHaveValue("");
    expect(screen.getByLabelText("Nouveau mot de passe")).toHaveValue("");
    expect(screen.getByLabelText("Confirmer le nouveau mot de passe")).toHaveValue("");
  }, 10000);
});
