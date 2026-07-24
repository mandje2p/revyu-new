import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CustomLogin } from "./custom-login";

describe("CustomLogin", () => {
  it("affiche le formulaire de connexion dans un modal", () => {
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
  });

  it("affiche l'étape email lors du chargement en mode connexion", () => {
    render(
      <CustomLogin
        onSignIn={vi.fn().mockResolvedValue(undefined)}
        onSignUp={vi.fn().mockResolvedValue(undefined)}
        onGoogleSignIn={vi.fn().mockResolvedValue(undefined)}
        onResetPassword={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const emailInput = document.getElementById("signin-email") as HTMLInputElement;
    expect(emailInput).toBeInTheDocument();
    expect(emailInput).toHaveAttribute("type", "email");
  });

  it("permet de toggler l'affichage du mot de passe en connexion", async () => {
    const user = userEvent.setup();

    render(
      <CustomLogin
        onSignIn={vi.fn().mockResolvedValue(undefined)}
        onSignUp={vi.fn().mockResolvedValue(undefined)}
        onGoogleSignIn={vi.fn().mockResolvedValue(undefined)}
        onResetPassword={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const emailInput = document.getElementById("signin-email") as HTMLInputElement;
    await user.type(emailInput, "alice@example.com");
    await user.click(screen.getByRole("button", { name: "Continuer" }));

    const passwordInputSignin = document.getElementById("signin-password") as HTMLInputElement;
    expect(passwordInputSignin).toHaveAttribute("type", "password");

    const eyeButtons = screen.getAllByRole("button", { name: "Afficher" });
    await user.click(eyeButtons[0]);
    expect(passwordInputSignin).toHaveAttribute("type", "text");
  });

  it("affiche un message inline après la réinitialisation du mot de passe", async () => {
    const user = userEvent.setup();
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
    await user.type(emailInput, "alice@example.com");
    await user.click(screen.getByRole("button", { name: "Continuer" }));

    const resetPasswordButton = screen.getByRole("button", { name: "Mot de passe oublié ?" });
    await user.click(resetPasswordButton);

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
    await user.type(emailInput, "alice@example.com");
    await user.click(screen.getByRole("button", { name: "Continuer" }));

    const passwordInput = document.getElementById("signin-password") as HTMLInputElement;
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

  it("soumet le formulaire d'inscription avec les étapes progressives", async () => {
    const user = userEvent.setup();
    const onSignUp = vi.fn().mockResolvedValue(undefined);

    render(
      <CustomLogin
        onSignIn={vi.fn().mockResolvedValue(undefined)}
        onSignUp={onSignUp}
        onGoogleSignIn={vi.fn().mockResolvedValue(undefined)}
        onResetPassword={vi.fn().mockResolvedValue(undefined)}
        initialMode="signup"
      />,
    );

    expect(screen.getByText("Inscription")).toBeInTheDocument();

    // Step 1: Name
    const nameInput = document.getElementById("signup-name") as HTMLInputElement;
    await user.type(nameInput, "Alice Martin");
    await user.click(screen.getByRole("button", { name: "Continuer" }));

    // Step 2: Phone
    const phoneInput = document.getElementById("signup-phone") as HTMLInputElement;
    await user.type(phoneInput, "+33 6 12 34 56 78");
    await user.click(screen.getByRole("button", { name: "Continuer" }));

    // Step 3: Email
    const emailInput = document.getElementById("signup-email") as HTMLInputElement;
    await user.type(emailInput, "alice@example.com");
    await user.click(screen.getByRole("button", { name: "Continuer" }));

    // Step 4: Password
    const passwordInput = document.getElementById("signup-password") as HTMLInputElement;
    await user.type(passwordInput, "Secret123!");
    await user.click(screen.getByRole("button", { name: "Continuer" }));

    // Step 5: Confirm Password
    const confirmInput = document.getElementById("signup-confirm") as HTMLInputElement;
    await user.type(confirmInput, "Secret123!");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(onSignUp).toHaveBeenCalledWith("alice@example.com", "Secret123!", "+33612345678", "Alice Martin");
  });

  it("permet de basculer entre les modes connexion et inscription", async () => {
    const user = userEvent.setup();

    render(
      <CustomLogin
        onSignIn={vi.fn().mockResolvedValue(undefined)}
        onSignUp={vi.fn().mockResolvedValue(undefined)}
        onGoogleSignIn={vi.fn().mockResolvedValue(undefined)}
        onResetPassword={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(screen.getByText("Connexion")).toBeInTheDocument();

    const switchToSignup = screen.getByRole("button", { name: "S'inscrire" });
    await user.click(switchToSignup);

    expect(screen.getByText("Inscription")).toBeInTheDocument();
  });
});
