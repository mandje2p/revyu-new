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
  return <div data-testid="location">{location.pathname}</div>;
};

describe("AuthSignup", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it("soumet le formulaire, appelle signup et redirige vers / (cas nominal)", async () => {
    const user = userEvent.setup();
    const signup = vi.fn().mockResolvedValue(undefined);
    const signInWithGoogle = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ signup, signInWithGoogle });

    render(
      <MemoryRouter initialEntries={["/auth/signup"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/signup" element={<AuthSignup />} />
          <Route path="/" element={<div>Home</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText("Email"), "new@example.com");
    await user.type(screen.getByLabelText("Mot de passe"), "pass123");
    await user.type(screen.getByLabelText("Confirmer le mot de passe"), "pass123");
    await user.click(screen.getByRole("button", { name: "Créer le compte" }));

    expect(signup).toHaveBeenCalledWith("new@example.com", "pass123");
    expect(screen.getByTestId("location")).toHaveTextContent("/");
  });

  it("affiche une erreur si les mots de passe ne correspondent pas (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const signup = vi.fn().mockResolvedValue(undefined);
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

    await user.type(screen.getByLabelText("Email"), "new@example.com");
    await user.type(screen.getByLabelText("Mot de passe"), "pass123");
    await user.type(screen.getByLabelText("Confirmer le mot de passe"), "DIFFERENT");
    await user.click(screen.getByRole("button", { name: "Créer le compte" }));

    expect(await screen.findByText("Les mots de passe ne correspondent pas")).toBeInTheDocument();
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

    await user.type(screen.getByLabelText("Email"), "new@example.com");
    await user.type(screen.getByLabelText("Mot de passe"), "pass123");
    await user.type(screen.getByLabelText("Confirmer le mot de passe"), "pass123");
    await user.click(screen.getByRole("button", { name: "Créer le compte" }));

    expect(await screen.findByText("Signup failed")).toBeInTheDocument();
  });

  it("Google: écrit le redirect en sessionStorage et affiche une erreur si signInWithGoogle échoue (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const signup = vi.fn().mockResolvedValue(undefined);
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

    expect(sessionStorage.getItem("revyu_oauth_redirect")).toBe("/");
    expect(await screen.findByText("OAuth failed")).toBeInTheDocument();
  });
});
