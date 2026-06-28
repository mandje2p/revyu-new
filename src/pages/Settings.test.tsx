import React from "react";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LanguageProvider } from "../contexts/LanguageContext";
import { ToastProvider } from "../components/Toast";
import { Settings } from "./Settings";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../lib/supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      updateUser: vi.fn(),
    },
  },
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
  identities: [{ provider: "email" }],
  user_metadata: {
    full_name: "Alice Doe",
    picture: "https://example.com/avatar.png",
  },
  ...overrides,
});

const buildSocialUser = (overrides: Record<string, unknown> = {}) => ({
  id: "user-google",
  email: "alice.google@example.com",
  identities: [{ provider: "google" }],
  user_metadata: {
    full_name: "Alice Google",
    picture: "https://example.com/avatar-google.png",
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
  asSocialUser?: boolean;
}) => {
  const useAuth = await getUseAuthMock();
  const billing = await getBillingMocks();

  const baseUser = options?.asSocialUser ? buildSocialUser(options.userOverrides) : buildUser(options?.userOverrides);

  useAuth.mockReturnValue({
    user: baseUser,
    session: { access_token: "access-token-123" },
  });
  billing.loadBillingSnapshot.mockResolvedValue(buildBillingSnapshot(options?.billingOverrides) as never);
  billing.createCheckoutSession.mockResolvedValue({ url: "https://checkout.stripe.com/c/pay/cs_123" });
  billing.createCustomerPortalSession.mockResolvedValue({ url: "https://billing.stripe.com/p/session/test_123" });

  render(
    <LanguageProvider>
      <ToastProvider>
        <Settings />
      </ToastProvider>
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
    expect(screen.getByAltText("Avatar du compte")).toBeInTheDocument();
    expect(screen.getAllByText("Abonnement actif").length).toBeGreaterThan(0);
    expect(screen.getByRole("group", { name: "Changer d’abonnement" })).toBeInTheDocument();
  });

  it("pré-remplit uniquement le nom si aucun nom n'est présent dans les metadata (cas d'erreur)", async () => {
    await renderSettings({
      userOverrides: {
        id: "user-2",
        email: "no-name@example.com",
        user_metadata: {},
      },
    });

    await waitFor(() => expect(screen.getByLabelText("Nom complet")).toHaveValue(""));
  });

  it("affiche les actions d'abonnement en français et garde les boutons au style normal-case", async () => {
    await renderSettings();

    expect(await screen.findByText("Abonnement Stripe")).toBeInTheDocument();
    expect(screen.getByTestId("settings-billing-status")).toHaveTextContent("Abonnement actif");
    const group = screen.getByRole("group", { name: "Changer d’abonnement" });
    expect(within(group).getByRole("button", { name: "Premium annuel" })).toBeInTheDocument();

    const actionButtons = [
      screen.getByRole("button", { name: "Enregistrer les modifications" }),
      screen.getByRole("button", { name: "Changer d’abonnement" }),
      screen.getByRole("button", { name: "Mettre à jour le mot de passe" }),
    ];

    actionButtons.forEach((button) => {
      expect(button).toHaveClass("app-shell-button", "normal-case");
    });
  });

  it("propose des boutons Téléverser / Retirer sous l'avatar avec email éditable", async () => {
    const user = userEvent.setup();
    await renderSettings();

    const uploadLabel = screen.getByText((_, node) => {
      if (!node || node.nodeName !== "LABEL") return false;
      return /Téléverser/.test(node.textContent ?? "");
    });
    expect(uploadLabel).toBeInTheDocument();

    expect(screen.getByLabelText("Nom complet")).toHaveValue("Alice Doe");
    const emailInput = screen.getByLabelText("Adresse e-mail");
    expect(emailInput).toHaveValue("alice@example.com");
    await user.clear(emailInput);
    await user.type(emailInput, "nouveau@example.com");
    expect(emailInput).toHaveValue("nouveau@example.com");

    const removeButton = screen.getByRole("button", { name: "Retirer" });
    expect(removeButton).not.toBeDisabled();
    await user.click(removeButton);
    expect(screen.queryByAltText("Avatar du compte")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retirer" })).toBeDisabled();
  });

  it("ouvre le portail client Stripe quand on clique sur 'Changer d'abonnement' (cas nominal)", async () => {
    const assignMock = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, assign: assignMock },
    });

    const billing = await getBillingMocks();
    const user = userEvent.setup();
    await renderSettings();

    await user.click(await screen.findByRole("button", { name: "Changer d’abonnement" }));

    expect(billing.createCustomerPortalSession).toHaveBeenCalledWith("access-token-123", { returnPath: "/settings" });
    expect(assignMock).toHaveBeenCalledWith("https://billing.stripe.com/p/session/test_123");
  });

  it("n'autorise pas la rétrogradation vers l'essai gratuit quand l'abonnement est mensuel", async () => {
    await renderSettings();

    const group = await screen.findByRole("group", { name: "Changer d’abonnement" });
    expect(within(group).queryByRole("button", { name: /Essai gratuit/i })).not.toBeInTheDocument();
    expect(within(group).getByRole("button", { name: "Premium mensuel" })).toBeInTheDocument();
    expect(within(group).getByRole("button", { name: "Premium annuel" })).toBeInTheDocument();
  });

  it("affiche uniquement le plan annuel quand l'abonnement courant est annuel", async () => {
    await renderSettings({
      billingOverrides: {
        billingInterval: "year",
      },
    });

    const group = await screen.findByRole("group", { name: "Changer d’abonnement" });
    expect(within(group).queryByRole("button", { name: "Premium mensuel" })).not.toBeInTheDocument();
    expect(within(group).queryByRole("button", { name: /Essai gratuit/i })).not.toBeInTheDocument();
    expect(within(group).getByRole("button", { name: "Premium annuel" })).toBeInTheDocument();
  });

  it("propose les 3 plans pendant l'essai (cas nominal)", async () => {
    await renderSettings({
      billingOverrides: {
        billingInterval: null,
        subscriptionStatus: "trialing",
      },
    });

    const group = await screen.findByRole("group", { name: "Changer d’abonnement" });
    expect(within(group).getByRole("button", { name: /Essai gratuit/i })).toBeInTheDocument();
    expect(within(group).getByRole("button", { name: "Premium mensuel" })).toBeInTheDocument();
    expect(within(group).getByRole("button", { name: "Premium annuel" })).toBeInTheDocument();
  });

  it("permet de supprimer la photo de profil via le bouton Retirer (cas nominal)", async () => {
    const user = userEvent.setup();
    await renderSettings();

    const deleteButton = await screen.findByRole("button", { name: "Retirer" });
    await user.click(deleteButton);
    expect(screen.queryByAltText("Avatar du compte")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retirer" })).toBeDisabled();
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

  it("déclenche supabase.auth.updateUser avec le nouvel email (cas nominal)", async () => {
    const user = userEvent.setup();
    const supabaseModule = await import("../lib/supabaseClient");
    const updateUserMock = vi.mocked(
      (supabaseModule.supabase as unknown as { auth: { updateUser: ReturnType<typeof vi.fn> } }).auth.updateUser,
    );
    updateUserMock.mockResolvedValueOnce({ data: { user: null }, error: null } as never);

    await renderSettings();

    const newEmailInput = await screen.findByTestId("settings-new-email");
    await user.type(newEmailInput, "nouvelle@adresse.fr");

    await user.click(screen.getByRole("button", { name: "Mettre à jour" }));

    await waitFor(() => {
      expect(updateUserMock).toHaveBeenCalledWith({ email: "nouvelle@adresse.fr" });
    });
    expect(await screen.findByTestId("toast-success")).toHaveTextContent(
      "E-mail de confirmation envoyé à nouvelle@adresse.fr",
    );
  });

  it("affiche une erreur générique si supabase.auth.updateUser échoue (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const supabaseModule = await import("../lib/supabaseClient");
    const updateUserMock = vi.mocked(
      (supabaseModule.supabase as unknown as { auth: { updateUser: ReturnType<typeof vi.fn> } }).auth.updateUser,
    );
    updateUserMock.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "Invalid email address", name: "AuthApiError", status: 422 },
    } as never);

    await renderSettings();

    await user.type(await screen.findByTestId("settings-new-email"), "invalide@revyu.fr");
    await user.click(screen.getByRole("button", { name: "Mettre à jour" }));

    expect(await screen.findByTestId("toast-error")).toHaveTextContent("Invalid email address");
  });

  it("refuse l'email identique à l'email courant sans appeler Supabase (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const supabaseModule = await import("../lib/supabaseClient");
    const updateUserMock = vi.mocked(
      (supabaseModule.supabase as unknown as { auth: { updateUser: ReturnType<typeof vi.fn> } }).auth.updateUser,
    );

    await renderSettings();

    await user.type(await screen.findByTestId("settings-new-email"), "alice@example.com");
    await user.click(screen.getByRole("button", { name: "Mettre à jour" }));

    expect(await screen.findByTestId("toast-error")).toHaveTextContent(
      "Cette adresse est identique à votre e-mail actuel",
    );
    expect(updateUserMock).not.toHaveBeenCalled();
  });

  it("refuse un email invalide sans appeler Supabase (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const supabaseModule = await import("../lib/supabaseClient");
    const updateUserMock = vi.mocked(
      (supabaseModule.supabase as unknown as { auth: { updateUser: ReturnType<typeof vi.fn> } }).auth.updateUser,
    );

    await renderSettings();

    await user.type(await screen.findByTestId("settings-new-email"), "pas-un-email");
    await user.click(screen.getByRole("button", { name: "Mettre à jour" }));

    expect(await screen.findByTestId("toast-error")).toHaveTextContent("Adresse e-mail invalide");
    expect(updateUserMock).not.toHaveBeenCalled();
  });

  it("masque la section 'Changer le mot de passe' pour un utilisateur inscrit via Google (cas nominal)", async () => {
    await renderSettings({ asSocialUser: true });

    expect(screen.queryByRole("heading", { name: "Sécurité du mot de passe" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Définir un mot de passe" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Définir un mot de passe" })).toBeInTheDocument();
  });

  it("définit le mot de passe via supabase.auth.updateUser pour un utilisateur Google (cas nominal)", async () => {
    const user = userEvent.setup();
    const supabaseModule = await import("../lib/supabaseClient");
    const updateUserMock = vi.mocked(
      (supabaseModule.supabase as unknown as { auth: { updateUser: ReturnType<typeof vi.fn> } }).auth.updateUser,
    );
    updateUserMock.mockResolvedValueOnce({ data: { user: null }, error: null } as never);

    await renderSettings({ asSocialUser: true });

    await user.click(screen.getByRole("button", { name: "Définir un mot de passe" }));

    await user.type(await screen.findByTestId("settings-social-password"), "ValidPass1");
    await user.type(screen.getByTestId("settings-social-password-confirm"), "ValidPass1");

    await user.click(screen.getByRole("button", { name: "Enregistrer le mot de passe" }));

    await waitFor(() => {
      expect(updateUserMock).toHaveBeenCalledWith({ password: "ValidPass1" });
    });
    expect(await screen.findByTestId("toast-success")).toHaveTextContent(
      "Mot de passe défini",
    );
  });

  it("refuse un mot de passe trop court pour un utilisateur Google sans appeler Supabase (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const supabaseModule = await import("../lib/supabaseClient");
    const updateUserMock = vi.mocked(
      (supabaseModule.supabase as unknown as { auth: { updateUser: ReturnType<typeof vi.fn> } }).auth.updateUser,
    );

    await renderSettings({ asSocialUser: true });
    await user.click(screen.getByRole("button", { name: "Définir un mot de passe" }));

    await user.type(await screen.findByTestId("settings-social-password"), "short");
    await user.type(screen.getByTestId("settings-social-password-confirm"), "short");

    await user.click(screen.getByRole("button", { name: "Enregistrer le mot de passe" }));

    expect(await screen.findByTestId("toast-error")).toHaveTextContent(
      "au moins 8 caractères",
    );
    expect(updateUserMock).not.toHaveBeenCalled();
  });

  it("affiche un message dédié quand Supabase renvoie 429 rate limit (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const supabaseModule = await import("../lib/supabaseClient");
    const updateUserMock = vi.mocked(
      (supabaseModule.supabase as unknown as { auth: { updateUser: ReturnType<typeof vi.fn> } }).auth.updateUser,
    );
    updateUserMock.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "Email rate limit exceeded", name: "AuthApiError", status: 429 },
    } as never);

    await renderSettings();

    await user.type(await screen.findByTestId("settings-new-email"), "limite@revyu.fr");
    await user.click(screen.getByRole("button", { name: "Mettre à jour" }));

    const errorBox = await screen.findByTestId("toast-error");
    expect(errorBox).toHaveTextContent("Trop de tentatives");
    expect(errorBox).toHaveTextContent("1 heure");
  });

  it("affiche un message de succès persistant après envoi du changement d'email (cas nominal)", async () => {
    const user = userEvent.setup();
    const supabaseModule = await import("../lib/supabaseClient");
    const updateUserMock = vi.mocked(
      (supabaseModule.supabase as unknown as { auth: { updateUser: ReturnType<typeof vi.fn> } }).auth.updateUser,
    );
    updateUserMock.mockResolvedValueOnce({ data: { user: null }, error: null } as never);

    await renderSettings();

    await user.type(await screen.findByTestId("settings-new-email"), "succes@revyu.fr");
    await user.click(screen.getByRole("button", { name: "Mettre à jour" }));

    const success = await screen.findByTestId("toast-success");
    expect(success).toHaveTextContent("E-mail de confirmation envoyé à succes@revyu.fr");

    // L'user peut fermer le toast manuellement.
    await user.click(screen.getByRole("button", { name: "Fermer la notification" }));
    expect(screen.queryByTestId("toast-success")).not.toBeInTheDocument();
  });
});
