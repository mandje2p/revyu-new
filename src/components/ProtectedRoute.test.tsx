import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { ProtectedRoute } from "./ProtectedRoute";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

describe("ProtectedRoute", () => {
  it("rend les enfants quand l'utilisateur est authentifié", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: true,
      isOnboardingComplete: true,
    });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <div>Private</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Private")).toBeInTheDocument();
  });

  it("redirige vers / quand l'utilisateur n'est pas authentifié (cas d'erreur)", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
    });

    render(
      <MemoryRouter initialEntries={["/secret"]}>
        <LocationDisplay />
        <Routes>
          <Route
            path="/secret"
            element={
              <ProtectedRoute>
                <div>Secret</div>
              </ProtectedRoute>
            }
          />
          <Route path="/" element={<div>Auth</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId("location")).toHaveTextContent("/");
    expect(screen.getByText("Auth")).toBeInTheDocument();
  });

  it("affiche un écran de chargement quand isLoading=true", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: false,
      isLoading: true,
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
    });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <div>Secret</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("redirige vers /verify-phone quand le compte n'a pas encore vérifié son téléphone", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
    });

    render(
      <MemoryRouter initialEntries={["/secret"]}>
        <LocationDisplay />
        <Routes>
          <Route
            path="/secret"
            element={
              <ProtectedRoute>
                <div>Secret</div>
              </ProtectedRoute>
            }
          />
          <Route path="/verify-phone" element={<div>VerifyPhone</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId("location")).toHaveTextContent("/verify-phone");
    expect(screen.getByText("VerifyPhone")).toBeInTheDocument();
  });

  it("autorise explicitement la page /verify-phone tant que le téléphone n'est pas vérifié", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
    });

    render(
      <MemoryRouter initialEntries={["/verify-phone"]}>
        <Routes>
          <Route
            path="/verify-phone"
            element={
              <ProtectedRoute allowUnverified>
                <div>VerifyPhone</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("VerifyPhone")).toBeInTheDocument();
  });

  it("redirige vers /onboarding quand le téléphone est vérifié mais que l'onboarding n'est pas terminé", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: true,
      isOnboardingComplete: false,
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <LocationDisplay />
        <Routes>
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <div>Dashboard</div>
              </ProtectedRoute>
            }
          />
          <Route path="/onboarding" element={<div>Onboarding</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId("location")).toHaveTextContent("/onboarding");
    expect(screen.getByText("Onboarding")).toBeInTheDocument();
  });

  it("autorise explicitement la page /onboarding tant que l'activation n'est pas terminée", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: true,
      isOnboardingComplete: false,
    });

    render(
      <MemoryRouter initialEntries={["/onboarding"]}>
        <Routes>
          <Route
            path="/onboarding"
            element={
              <ProtectedRoute allowIncompleteOnboarding>
                <div>Onboarding</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Onboarding")).toBeInTheDocument();
  });

  it("laisse passer le super-admin sans verify-phone ni onboarding wizard", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      user: { email: "paul@revyu.co" },
      isAuthenticated: true,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <div>Dashboard</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Dashboard")).toBeInTheDocument();
  });
});
