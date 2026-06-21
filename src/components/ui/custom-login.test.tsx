import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CustomLogin } from "./custom-login";

describe("CustomLogin", () => {
  it("masque le panneau visuel sur mobile et garde un formulaire pleine largeur", () => {
    render(
      <CustomLogin
        onSignIn={vi.fn().mockResolvedValue(undefined)}
        onSignUp={vi.fn().mockResolvedValue(undefined)}
        onGoogleSignIn={vi.fn().mockResolvedValue(undefined)}
        onResetPassword={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(screen.getByTestId("custom-login-review-panel")).toHaveClass("hidden", "lg:block");
    expect(screen.getByTestId("custom-login-form")).toHaveClass("max-w-md", "w-full");
    expect(screen.getByText("Accédez à votre espace Revyu")).toBeInTheDocument();
  });

  it("permet de toggler l'affichage du mot de passe", () => {
    render(
      <CustomLogin
        onSignIn={vi.fn().mockResolvedValue(undefined)}
        onSignUp={vi.fn().mockResolvedValue(undefined)}
        onGoogleSignIn={vi.fn().mockResolvedValue(undefined)}
        onResetPassword={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const passwordInput = screen.getByLabelText("Mot de passe");
    expect(passwordInput).toHaveAttribute("type", "password");

    fireEvent.click(screen.getByRole("button", { name: "Afficher le mot de passe" }));
    expect(passwordInput).toHaveAttribute("type", "text");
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

    fireEvent.change(screen.getByLabelText("Adresse e-mail"), { target: { value: "alice@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Recevoir un lien de réinitialisation" }));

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

    await user.type(screen.getByLabelText("Adresse e-mail"), "alice@example.com");
    await user.type(screen.getByLabelText("Mot de passe"), "Secret123!");
    await user.click(screen.getByRole("button", { name: "Se connecter" }));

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

    await user.click(screen.getByRole("button", { name: "Continuer avec Google" }));

    expect(await screen.findByText("OAuth indisponible")).toBeInTheDocument();
  });

  it("bascule vers l'inscription sur place et soumet le formulaire compact", async () => {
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

    await user.click(screen.getByRole("button", { name: "Créer un compte" }));

    expect(screen.getByRole("heading", { name: "Créer votre compte" })).toBeInTheDocument();

    await user.type(screen.getByLabelText("Nom complet"), "Alice Martin");
    await user.type(screen.getByLabelText("Téléphone"), "+33 6 12 34 56 78");
    await user.type(screen.getByLabelText("Adresse e-mail"), "alice@example.com");
    await user.type(screen.getByLabelText("Mot de passe"), "Secret123!");
    await user.type(screen.getByLabelText("Confirmer"), "Secret123!");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(onSignUp).toHaveBeenCalledWith("alice@example.com", "Secret123!", "+33612345678", "Alice Martin");
  });
});
