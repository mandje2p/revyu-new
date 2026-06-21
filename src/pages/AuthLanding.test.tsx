import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { AuthLanding } from "./AuthLanding";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../components/ui/custom-login", () => ({
  CustomLogin: (props: any) => (
    <div>
      <button type="button" onClick={() => props.onSignIn("a@b.com", "pwd", true)}>
        SignIn
      </button>
      <button type="button" onClick={() => props.onGoogleSignIn()}>
        Google
      </button>
      <button type="button" onClick={() => props.onResetPassword("a@b.com")}>
        Reset
      </button>
      <button type="button" onClick={() => props.onCreateAccount()}>
        CreateAccount
      </button>
    </div>
  ),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

describe("AuthLanding", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it("après login, redirige vers la route d'origine (location.state.from)", async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockResolvedValue(undefined);
    const signInWithGoogle = vi.fn().mockResolvedValue(undefined);
    const forgotPassword = vi.fn().mockResolvedValue(undefined);

    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ login, signInWithGoogle, forgotPassword });

    render(
      <MemoryRouter initialEntries={[{ pathname: "/auth", state: { from: { pathname: "/business" } } }] as any}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth" element={<AuthLanding />} />
          <Route path="/business" element={<div>Business</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "SignIn" }));

    expect(login).toHaveBeenCalledWith("a@b.com", "pwd", true);
    expect(screen.getByTestId("location")).toHaveTextContent("/business");
  });

  it("après login, redirige vers /dashboard quand location.state.from est absent (cas d'erreur/fallback)", async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockResolvedValue(undefined);
    const signInWithGoogle = vi.fn().mockResolvedValue(undefined);
    const forgotPassword = vi.fn().mockResolvedValue(undefined);

    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ login, signInWithGoogle, forgotPassword });

    render(
      <MemoryRouter initialEntries={["/auth"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth" element={<AuthLanding />} />
          <Route path="/dashboard" element={<div>Dashboard</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "SignIn" }));

    expect(screen.getByTestId("location")).toHaveTextContent("/dashboard");
  });

  it("après login, redirige vers /dashboard quand location.state.from.pathname est unsafe (cas d'erreur/fallback)", async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockResolvedValue(undefined);
    const signInWithGoogle = vi.fn().mockResolvedValue(undefined);
    const forgotPassword = vi.fn().mockResolvedValue(undefined);

    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ login, signInWithGoogle, forgotPassword });

    render(
      <MemoryRouter
        initialEntries={[{ pathname: "/auth", state: { from: { pathname: "https://evil.example.com/phish" } } }] as any}
      >
        <LocationDisplay />
        <Routes>
          <Route path="/auth" element={<AuthLanding />} />
          <Route path="/dashboard" element={<div>Dashboard</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "SignIn" }));
    expect(screen.getByTestId("location")).toHaveTextContent("/dashboard");
  });

  it("Google sign-in: stocke le redirect en sessionStorage (cas nominal) et appelle signInWithGoogle", async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockResolvedValue(undefined);
    const signInWithGoogle = vi.fn().mockResolvedValue(undefined);
    const forgotPassword = vi.fn().mockResolvedValue(undefined);

    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ login, signInWithGoogle, forgotPassword });

    render(
      <MemoryRouter initialEntries={[{ pathname: "/auth", state: { from: { pathname: "/users" } } }] as any}>
        <Routes>
          <Route path="/auth" element={<AuthLanding />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Google" }));

    expect(sessionStorage.getItem("revyu_oauth_redirect")).toBe("/users");
    expect(signInWithGoogle).toHaveBeenCalledWith(true);
  });

  it("Create account: redirige vers /auth/signup", async () => {
    const user = userEvent.setup();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ login: vi.fn(), signInWithGoogle: vi.fn(), forgotPassword: vi.fn() });

    render(
      <MemoryRouter initialEntries={["/auth"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth" element={<AuthLanding />} />
          <Route path="/auth/signup" element={<div>Signup</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "CreateAccount" }));
    expect(screen.getByTestId("location")).toHaveTextContent("/auth/signup");
  });
});
