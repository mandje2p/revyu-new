import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

import { LanguageProvider } from "../contexts/LanguageContext";
import { Settings } from "./Settings";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

const getUseAuthMock = async () => {
  const { useAuth } = (await import("../hooks/useAuth")) as { useAuth: ReturnType<typeof vi.fn> };
  return useAuth;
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

const renderSettings = async (userOverrides: Record<string, unknown> = {}) => {
  const useAuth = await getUseAuthMock();
  useAuth.mockReturnValue({
    user: buildUser(userOverrides),
  });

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
  });

  it("pré-remplit le profil depuis l'utilisateur Supabase (full_name + email + avatar)", async () => {
    await renderSettings();

    await waitFor(() => expect(screen.getByLabelText("Nom complet")).toHaveValue("Alice Doe"));
    await waitFor(() => expect(screen.getByLabelText("Adresse e-mail")).toHaveValue("alice@example.com"));
    expect(screen.getByAltText("Avatar du compte")).toBeInTheDocument();
  });

  it("pré-remplit uniquement l'email si aucun nom n'est fourni dans les metadata", async () => {
    await renderSettings({
      id: "user-2",
      email: "no-name@example.com",
      user_metadata: {},
    });

    await waitFor(() => expect(screen.getByLabelText("Adresse e-mail")).toHaveValue("no-name@example.com"));
    await waitFor(() => expect(screen.getByLabelText("Nom complet")).toHaveValue(""));
  });

  it("affiche les libellés en français et uniformise les boutons au style normal-case", async () => {
    await renderSettings();

    expect(screen.getByText("Informations du profil")).toBeInTheDocument();
    expect(screen.getByText("Sécurité du mot de passe")).toBeInTheDocument();
    expect(screen.getByText("Facturation")).toBeInTheDocument();
    expect(screen.getByText("15 juil. 2026")).toBeInTheDocument();

    const actionButtons = [
      screen.getByRole("button", { name: "Enregistrer les modifications" }),
      screen.getByRole("button", { name: "Téléverser" }),
      screen.getByRole("button", { name: "Retirer" }),
      screen.getByRole("button", { name: "Mettre à jour le mot de passe" }),
      screen.getByRole("button", { name: "Changer d'offre" }),
      screen.getByRole("button", { name: "Voir les factures" }),
    ];

    actionButtons.forEach((button) => {
      expect(button).toHaveClass("app-shell-button", "normal-case");
    });
  });

  it("affiche une erreur si le mot de passe actuel est vide (cas d'erreur)", async () => {
    const user = userEvent.setup();
    await renderSettings({ id: "user-3", user_metadata: { full_name: "Alice Doe" } });

    await user.click(screen.getByRole("button", { name: "Mettre à jour le mot de passe" }));
    expect(await screen.findByText("Le mot de passe actuel est requis")).toBeInTheDocument();
  });

  it("affiche une erreur de validation en français si le nouveau mot de passe est invalide", async () => {
    const user = userEvent.setup();
    await renderSettings({ id: "user-4", user_metadata: { full_name: "Alice Doe" } });

    await user.type(screen.getByLabelText("Mot de passe actuel"), "OldPassw0rd");
    await user.type(screen.getByLabelText("Nouveau mot de passe"), "Court1");
    await user.type(screen.getByLabelText("Confirmer le nouveau mot de passe"), "Court1");

    await user.click(screen.getByRole("button", { name: "Mettre à jour le mot de passe" }));

    expect(await screen.findByText("Le mot de passe doit contenir au moins 8 caractères")).toBeInTheDocument();
  });

  it("valide le mot de passe et affiche un message de succès (cas nominal)", async () => {
    const user = userEvent.setup();
    await renderSettings({ id: "user-5", user_metadata: { full_name: "Alice Doe" } });

    await user.type(screen.getByLabelText("Mot de passe actuel"), "OldPassw0rd");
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

  it("permet de basculer la visibilité d'un champ mot de passe (cas nominal) et n'impacte pas les autres champs (cas d'erreur)", async () => {
    const user = userEvent.setup();
    await renderSettings({ id: "user-6", user_metadata: { full_name: "Alice Doe" } });

    const currentPasswordInput = screen.getByLabelText("Mot de passe actuel");
    const newPasswordInput = screen.getByLabelText("Nouveau mot de passe");
    expect(currentPasswordInput).toHaveAttribute("type", "password");
    expect(newPasswordInput).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Afficher le mot de passe actuel" }));
    expect(currentPasswordInput).toHaveAttribute("type", "text");

    // Cas "erreur": vérifier qu'on ne toggle pas involontairement un autre champ.
    expect(newPasswordInput).toHaveAttribute("type", "password");
  });
});
