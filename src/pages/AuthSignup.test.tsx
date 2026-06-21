import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { AuthSignup } from "./AuthSignup";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return (
    <div data-testid="location">
      {JSON.stringify({
        pathname: location.pathname,
        state: location.state ?? null,
      })}
    </div>
  );
};

describe("AuthSignup", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it("soumet le formulaire avec le nom, appelle signup et redirige vers /verify-phone avec préremplissage OTP (cas nominal)", async () => {
    const user = userEvent.setup();
    const signup = vi.fn().mockResolvedValue({ hasActiveSession: true });
    const signInWithGoogle = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ signup, signInWithGoogle });

    render(
      <MemoryRouter initialEntries={["/auth/signup"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/signup" element={<AuthSignup />} />
          <Route path="/verify-phone" element={<div>VerifyPhone</div>} />
          <Route path="/" element={<div>Home</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Nom complet"), "Alice Martin");
    await user.type(screen.getByLabelText("Adresse e-mail"), "new@example.com");
    await user.type(screen.getByLabelText("Téléphone professionnel"), "+33 6 12 34 56 78");
    await user.type(screen.getByLabelText("Mot de passe"), "pass123");
    await user.type(screen.getByLabelText("Confirmer le mot de passe"), "pass123");
    expect(screen.getByText("Ouvrir votre espace Revyu")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(signup).toHaveBeenCalledWith("new@example.com", "pass123", "+33612345678", "Alice Martin");
    expect(screen.getByTestId("location")).toHaveTextContent(
      JSON.stringify({
        pathname: "/verify-phone",
        state: {
          autoSendOtp: true,
          prefilledPhone: "+33612345678",
        },
      }),
    );
  });

  it("affiche une erreur si les mots de passe ne correspondent pas (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const signup = vi.fn().mockResolvedValue({ hasActiveSession: true });
    const signInWithGoogle = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ signup, signInWithGoogle });

    render(
      <MemoryRouter initialEntries={["/auth/signup"]}>
        <Routes>
          <Route path="/auth/signup" element={<AuthSignup />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Nom complet"), "Alice Martin");
    await user.type(screen.getByLabelText("Adresse e-mail"), "new@example.com");
    await user.type(screen.getByLabelText("Téléphone professionnel"), "0612345678");
    await user.type(screen.getByLabelText("Mot de passe"), "pass123");
    await user.type(screen.getByLabelText("Confirmer le mot de passe"), "DIFFERENT");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(await screen.findByText("Les mots de passe saisis ne correspondent pas.")).toBeInTheDocument();
    expect(signup).not.toHaveBeenCalled();
  });

  it("affiche une erreur si signup échoue (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const signup = vi.fn().mockRejectedValue(new Error("Signup failed"));
    const signInWithGoogle = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ signup, signInWithGoogle });

    render(
      <MemoryRouter initialEntries={["/auth/signup"]}>
        <Routes>
          <Route path="/auth/signup" element={<AuthSignup />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Nom complet"), "Alice Martin");
    await user.type(screen.getByLabelText("Adresse e-mail"), "new@example.com");
    await user.type(screen.getByLabelText("Téléphone professionnel"), "0612345678");
    await user.type(screen.getByLabelText("Mot de passe"), "pass123");
    await user.type(screen.getByLabelText("Confirmer le mot de passe"), "pass123");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(await screen.findByText("Signup failed")).toBeInTheDocument();
  });

  it("Google: écrit le redirect /dashboard en sessionStorage et affiche une erreur si signInWithGoogle échoue (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const signup = vi.fn().mockResolvedValue({ hasActiveSession: true });
    const signInWithGoogle = vi.fn().mockRejectedValue(new Error("OAuth failed"));
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ signup, signInWithGoogle });

    render(
      <MemoryRouter initialEntries={["/auth/signup"]}>
        <Routes>
          <Route path="/auth/signup" element={<AuthSignup />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Continuer avec Google" }));

    expect(sessionStorage.getItem("revyu_oauth_redirect")).toBe("/dashboard");
    expect(await screen.findByText("OAuth failed")).toBeInTheDocument();
  });

  it("affiche une erreur si le téléphone est invalide (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const signup = vi.fn().mockResolvedValue({ hasActiveSession: true });
    const signInWithGoogle = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ signup, signInWithGoogle });

    render(
      <MemoryRouter initialEntries={["/auth/signup"]}>
        <Routes>
          <Route path="/auth/signup" element={<AuthSignup />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Nom complet"), "Alice Martin");
    await user.type(screen.getByLabelText("Adresse e-mail"), "new@example.com");
    await user.type(screen.getByLabelText("Téléphone professionnel"), "abc");
    await user.type(screen.getByLabelText("Mot de passe"), "pass123");
    await user.type(screen.getByLabelText("Confirmer le mot de passe"), "pass123");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(await screen.findByText("Le numéro de téléphone renseigné est invalide.")).toBeInTheDocument();
    expect(signup).not.toHaveBeenCalled();
  });

  it("affiche une erreur si le nom est vide après trim (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const signup = vi.fn().mockResolvedValue({ hasActiveSession: true });
    const signInWithGoogle = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ signup, signInWithGoogle });

    render(
      <MemoryRouter initialEntries={["/auth/signup"]}>
        <Routes>
          <Route path="/auth/signup" element={<AuthSignup />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Nom complet"), "   ");
    await user.type(screen.getByLabelText("Adresse e-mail"), "new@example.com");
    await user.type(screen.getByLabelText("Téléphone professionnel"), "0612345678");
    await user.type(screen.getByLabelText("Mot de passe"), "pass123");
    await user.type(screen.getByLabelText("Confirmer le mot de passe"), "pass123");
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(await screen.findByText("Veuillez renseigner votre nom complet.")).toBeInTheDocument();
    expect(signup).not.toHaveBeenCalled();
  });
});
