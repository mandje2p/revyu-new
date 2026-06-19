import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CustomLogin } from "./custom-login";

describe("CustomLogin", () => {
  it("masque le panneau visuel sur mobile et garde un formulaire pleine largeur", () => {
    render(
      <CustomLogin
        onSignIn={vi.fn().mockResolvedValue(undefined)}
        onGoogleSignIn={vi.fn().mockResolvedValue(undefined)}
        onResetPassword={vi.fn().mockResolvedValue(undefined)}
        onCreateAccount={vi.fn()}
      />,
    );

    expect(screen.getByTestId("custom-login-review-panel")).toHaveClass("hidden", "lg:block");
    expect(screen.getByTestId("custom-login-form")).toHaveClass("max-w-md", "w-full");
    expect(screen.getByText("Connecte-toi et gere ton espace client")).toBeInTheDocument();
  });

  it("permet de toggler l'affichage du mot de passe", () => {
    render(
      <CustomLogin
        onSignIn={vi.fn().mockResolvedValue(undefined)}
        onGoogleSignIn={vi.fn().mockResolvedValue(undefined)}
        onResetPassword={vi.fn().mockResolvedValue(undefined)}
        onCreateAccount={vi.fn()}
      />,
    );

    const passwordInput = screen.getByLabelText("Password");
    expect(passwordInput).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: "Afficher le mot de passe" }));
    expect(passwordInput).toHaveAttribute("type", "text");
  });
});
