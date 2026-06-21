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
      <button type="button" onClick={() => props.onSignUp("new@b.com", "pwd", "+33612345678", "Alice Martin")}>
        SignUp
      </button>
      <div data-testid="mode">{props.initialMode ?? "signin"}</div>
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

  it("signup email: redirige vers /verify-phone avec préremplissage OTP", async () => {
    const user = userEvent.setup();
    const signup = vi.fn().mockResolvedValue({ hasActiveSession: true });
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      login: vi.fn(),
      signup,
      signInWithGoogle: vi.fn(),
      forgotPassword: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={["/auth"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth" element={<AuthLanding />} />
          <Route path="/verify-phone" element={<div>VerifyPhone</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "SignUp" }));
    expect(signup).toHaveBeenCalledWith("new@b.com", "pwd", "+33612345678", "Alice Martin");
    expect(screen.getByTestId("location")).toHaveTextContent("/verify-phone");
  });

  it("pré-ouvre le mode inscription quand AuthLanding reçoit initialMode='signup'", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ login: vi.fn(), signup: vi.fn(), signInWithGoogle: vi.fn(), forgotPassword: vi.fn() });

    render(
      <MemoryRouter initialEntries={["/auth/signup"]}>
        <Routes>
          <Route path="/auth/signup" element={<AuthLanding initialMode="signup" />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId("mode")).toHaveTextContent("signup");
  });
});
