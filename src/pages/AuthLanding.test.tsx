import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { AuthLanding } from "./AuthLanding";
import { ToastProvider } from "../components/Toast";
import { REVUY_OAUTH_REDIRECT_KEY } from "../lib/routes";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../components/ui/sign-in-page", () => ({
  SignInPage: (props: any) => (
    <div>
      <span data-testid="mode">{props.initialMode ?? "signin"}</span>
      <button type="button" onClick={() => props.onCreateAccount?.("new@b.com", "pwd")}>
        SignUp
      </button>
      <button type="button" onClick={() => props.onSignIn("a@b.com", "pwd", true)}>
        SignIn
      </button>
      <button type="button" onClick={() => props.onGoogleSignIn()}>
        Google
      </button>
      <button type="button" onClick={() => props.onResetPassword?.("a@b.com")}>
        Reset
      </button>
    </div>
  ),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

const renderWithProviders = (ui: React.ReactNode) => render(<ToastProvider>{ui}</ToastProvider>);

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

    renderWithProviders(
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

    renderWithProviders(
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

    renderWithProviders(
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

    renderWithProviders(
      <MemoryRouter initialEntries={[{ pathname: "/auth", state: { from: { pathname: "/users" } } }] as any}>
        <Routes>
          <Route path="/auth" element={<AuthLanding />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Google" }));

    expect(sessionStorage.getItem(REVUY_OAUTH_REDIRECT_KEY)).toBe("/users");
    expect(signInWithGoogle).toHaveBeenCalledWith(true);
  });

  it("signup email : crée le compte puis redirige vers /verify-phone (étape suivante de l'inscription)", async () => {
    const user = userEvent.setup();
    const signup = vi.fn().mockResolvedValue({ hasActiveSession: true });
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      login: vi.fn(),
      signup,
      signInWithGoogle: vi.fn(),
      forgotPassword: vi.fn(),
    });

    renderWithProviders(
      <MemoryRouter initialEntries={["/auth"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth" element={<AuthLanding />} />
          <Route path="/verify-phone" element={<div>VerifyPhone</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "SignUp" }));
    expect(signup).toHaveBeenCalledWith("new@b.com", "pwd", "", "");
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/verify-phone"));
  });

  it("pré-ouvre le mode inscription quand AuthLanding reçoit initialMode='signup'", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ login: vi.fn(), signup: vi.fn(), signInWithGoogle: vi.fn(), forgotPassword: vi.fn() });

    renderWithProviders(
      <MemoryRouter initialEntries={["/auth/signup"]}>
        <Routes>
          <Route path="/auth/signup" element={<AuthLanding initialMode="signup" />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId("mode")).toHaveTextContent("signup");
  });

  it("consomme un toast différé présent en sessionStorage au montage et l'affiche", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ login: vi.fn(), signup: vi.fn(), signInWithGoogle: vi.fn(), forgotPassword: vi.fn() });

    sessionStorage.setItem(
      "revyu.pending_toast",
      JSON.stringify({ tone: "success", message: "E-mail et inscription confirmés, bienvenue !" }),
    );

    renderWithProviders(
      <MemoryRouter initialEntries={["/auth"]}>
        <Routes>
          <Route path="/auth" element={<AuthLanding />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByTestId("toast-success")).toHaveTextContent("E-mail et inscription confirmés, bienvenue !");
    expect(sessionStorage.getItem("revyu.pending_toast")).toBeNull();
  });

  it("après signup sans session active, dépose un toast 'e-mail envoyé' et reste sur l'inscription", async () => {
    const signup = vi.fn().mockResolvedValue({ hasActiveSession: false });
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ login: vi.fn(), signup, signInWithGoogle: vi.fn(), forgotPassword: vi.fn() });

    const user = userEvent.setup();
    renderWithProviders(
      <MemoryRouter initialEntries={["/auth/signup"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/signup" element={<AuthLanding initialMode="signup" />} />
          <Route path="/auth/login" element={<AuthLanding />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "SignUp" }));

    await waitFor(() => expect(sessionStorage.getItem("revyu.pending_toast")).not.toBeNull());
    expect(screen.getByTestId("location")).toHaveTextContent("/auth/signup");

    const stored = sessionStorage.getItem("revyu.pending_toast");
    expect(stored).not.toBeNull();
    const parsed = JSON.parse(stored as string);
    expect(parsed.tone).toBe("info");
    expect(parsed.message).toMatch(/E-mail de confirmation envoyé/);
    expect(parsed.message).toMatch(/new@b\.com/);
  });
});
