import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CustomLogin } from "./custom-login";

describe("CustomLogin", () => {
  it("affiche les deux formulaires côte à côte par défaut", () => {
    render(
      <CustomLogin
        onSignIn={vi.fn().mockResolvedValue(undefined)}
        onSignUp={vi.fn().mockResolvedValue(undefined)}
        onGoogleSignIn={vi.fn().mockResolvedValue(undefined)}
        onResetPassword={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(screen.getByTestId("custom-login-form")).toBeInTheDocument();
    expect(screen.getByText("Connexion")).toBeInTheDocument();
    expect(screen.getByText("Inscription")).toBeInTheDocument();
  });

  it("permet de toggler l'affichage du mot de passe en connexion", () => {
    render(
      <CustomLogin
        onSignIn={vi.fn().mockResolvedValue(undefined)}
        onSignUp={vi.fn().mockResolvedValue(undefined)}
        onGoogleSignIn={vi.fn().mockResolvedValue(undefined)}
        onResetPassword={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const passwordInputSignin = document.getElementById("signin-password") as HTMLInputElement;
    expect(passwordInputSignin).toHaveAttribute("type", "password");

    const eyeButtons = screen.getAllByRole("button", { name: "Afficher" });
    fireEvent.click(eyeButtons[0]);
    expect(passwordInputSignin).toHaveAttribute("type", "text");
  });

  it("affiche un message inline après la réinitialisation du mot de passe", async () => {
    const resetPassword = vi.fn().mockResolvedValue(undefined);

    render(
      <CustomLogin
        onSignIn={vi.fn().mockResolvedValue(undefined)}
        onSignUp={vi.fn().mockResolvedValue(undefined)}
        onGoogleSignIn={vi.fn().mockResolvedValue(undefined)}
        onResetPassword={resetPassword}
      />,
    );

    const emailInput = document.getElementById("signin-email") as HTMLInputElement;
    fireEvent.change(emailInput, { target: { value: "alice@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Mot de passe oublié ?" }));

    expect(resetPassword).toHaveBeenCalledWith("alice@example.com");
    expect(await screen.findByText("Nous venons de vous envoyer un lien de réinitialisation à cette adresse.")).toBeInTheDocument();
  });

  it("soumet le formulaire de connexion en français", async () => {
    const user = userEvent.setup();
    const onSignIn = vi.fn().mockResolvedValue(undefined);

    render(
      <CustomLogin
        onSignIn={onSignIn}
        onSignUp={vi.fn().mockResolvedValue(undefined)}
        onGoogleSignIn={vi.fn().mockResolvedValue(undefined)}
        onResetPassword={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const emailInput = document.getElementById("signin-email") as HTMLInputElement;
    const passwordInput = document.getElementById("signin-password") as HTMLInputElement;
    await user.type(emailInput, "alice@example.com");
    await user.type(passwordInput, "Secret123!");

    const connectButtons = screen.getAllByRole("button", { name: "Se connecter" });
    await user.click(connectButtons[0]);

    expect(onSignIn).toHaveBeenCalledWith("alice@example.com", "Secret123!", false);
  });

  it("affiche l'erreur Google inline en cas d'échec", async () => {
    const user = userEvent.setup();

    render(
      <CustomLogin
        onSignIn={vi.fn().mockResolvedValue(undefined)}
        onSignUp={vi.fn().mockResolvedValue(undefined)}
        onGoogleSignIn={vi.fn().mockRejectedValue(new Error("OAuth indisponible"))}
        onResetPassword={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const googleButtons = screen.getAllByRole("button", { name: /Google/ });
    await user.click(googleButtons[0]);

    expect(await screen.findByText("OAuth indisponible")).toBeInTheDocument();
  });

  it("soumet le formulaire d'inscription avec les champs côte à côte", async () => {
    const user = userEvent.setup();
    const onSignUp = vi.fn().mockResolvedValue(undefined);

    render(
      <CustomLogin
        onSignIn={vi.fn().mockResolvedValue(undefined)}
        onSignUp={onSignUp}
        onGoogleSignIn={vi.fn().mockResolvedValue(undefined)}
        onResetPassword={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    // Switch to signup mode
    const switchToSignupButtons = screen.getAllByRole("button", { name: "S'inscrire" });
    await user.click(switchToSignupButtons[0]);

    const nameInput = document.getElementById("signup-name") as HTMLInputElement;
    const phoneInput = document.getElementById("signup-phone") as HTMLInputElement;
    const emailInput = document.getElementById("signup-email") as HTMLInputElement;
    const passwordInput = document.getElementById("signup-password") as HTMLInputElement;
    const confirmInput = document.getElementById("signup-confirm") as HTMLInputElement;

    await user.type(nameInput, "Alice Martin");
    await user.type(phoneInput, "+33 6 12 34 56 78");
    await user.type(emailInput, "alice@example.com");
    await user.type(passwordInput, "Secret123!");
    await user.type(confirmInput, "Secret123!");

    const signupButtons = screen.getAllByRole("button", { name: "Créer mon compte" });
    await user.click(signupButtons[0]);

    expect(onSignUp).toHaveBeenCalledWith("alice@example.com", "Secret123!", "+33612345678", "Alice Martin");
  });
});
