import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { LanguageProvider } from "../contexts/LanguageContext";
import { Settings } from "./Settings";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

const getInputForLabel = (labelText: string): HTMLInputElement => {
  const label = screen.getByText(labelText);
  const wrapper = label.parentElement;
  const input = wrapper?.querySelector("input");
  if (!input) {
    throw new Error(`Input introuvable pour le label: ${labelText}`);
  }
  return input as HTMLInputElement;
};

const getToggleButtonForLabel = (labelText: string): HTMLButtonElement => {
  const label = screen.getByText(labelText);
  const wrapper = label.parentElement;
  const button = wrapper?.querySelector("button");
  if (!button) {
    throw new Error(`Bouton toggle introuvable pour le label: ${labelText}`);
  }
  return button as HTMLButtonElement;
};

describe("Settings", () => {
  it("pré-remplit le profil depuis l'utilisateur Supabase (full_name + email + avatar)", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      user: {
        id: "user-1",
        email: "alice@example.com",
        user_metadata: {
          full_name: "Alice Doe",
          picture: "https://example.com/avatar.png",
        },
      },
    });

    render(
      <LanguageProvider>
        <Settings />
      </LanguageProvider>,
    );

    await waitFor(() => expect(getInputForLabel("Full Name")).toHaveValue("Alice Doe"));
    await waitFor(() => expect(getInputForLabel("Email Address")).toHaveValue("alice@example.com"));
    expect(screen.getAllByAltText("Avatar")[0]).toBeInTheDocument();
  });

  it("pré-remplit uniquement l'email si aucun nom n'est fourni dans les metadata", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      user: {
        id: "user-2",
        email: "no-name@example.com",
        user_metadata: {},
      },
    });

    render(
      <LanguageProvider>
        <Settings />
      </LanguageProvider>,
    );

    await waitFor(() => expect(getInputForLabel("Email Address")).toHaveValue("no-name@example.com"));
    await waitFor(() => expect(getInputForLabel("Full Name")).toHaveValue(""));
  });

  it("affiche une erreur si le mot de passe actuel est vide (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      user: {
        id: "user-3",
        email: "alice@example.com",
        user_metadata: { full_name: "Alice Doe" },
      },
    });

    render(
      <LanguageProvider>
        <Settings />
      </LanguageProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Change Password" }));
    expect(await screen.findByText("Current password is required")).toBeInTheDocument();
  });

  it("valide le mot de passe et affiche un message de succès (cas nominal)", async () => {
    const user = userEvent.setup();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      user: {
        id: "user-4",
        email: "alice@example.com",
        user_metadata: { full_name: "Alice Doe" },
      },
    });

    render(
      <LanguageProvider>
        <Settings />
      </LanguageProvider>,
    );

    await user.type(getInputForLabel("Current Password"), "OldPassw0rd");
    await user.type(getInputForLabel("New Password"), "ValidPass1");
    await user.type(getInputForLabel("Confirm New Password"), "ValidPass1");

    await user.click(screen.getByRole("button", { name: "Change Password" }));

    await new Promise((resolve) => setTimeout(resolve, 1100));

    expect(await screen.findByText("Password changed successfully!")).toBeInTheDocument();
    expect(getInputForLabel("Current Password")).toHaveValue("");
    expect(getInputForLabel("New Password")).toHaveValue("");
    expect(getInputForLabel("Confirm New Password")).toHaveValue("");
  });

  it("permet de basculer la visibilité d'un champ mot de passe (cas nominal) et n'impacte pas les autres champs (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      user: {
        id: "user-5",
        email: "alice@example.com",
        user_metadata: { full_name: "Alice Doe" },
      },
    });

    render(
      <LanguageProvider>
        <Settings />
      </LanguageProvider>,
    );

    const currentPasswordInput = getInputForLabel("Current Password");
    const newPasswordInput = getInputForLabel("New Password");
    expect(currentPasswordInput).toHaveAttribute("type", "password");
    expect(newPasswordInput).toHaveAttribute("type", "password");

    await user.click(getToggleButtonForLabel("Current Password"));
    expect(currentPasswordInput).toHaveAttribute("type", "text");

    // Cas "erreur": vérifier qu'on ne toggle pas involontairement un autre champ.
    expect(newPasswordInput).toHaveAttribute("type", "password");
  });
});
