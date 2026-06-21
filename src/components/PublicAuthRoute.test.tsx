import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { PublicAuthRoute } from "./PublicAuthRoute";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

describe("PublicAuthRoute", () => {
  it("rend l'écran public quand aucun utilisateur n'est connecté", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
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
              <PublicAuthRoute>
                <div>Auth landing</div>
              </PublicAuthRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Auth landing")).toBeInTheDocument();
  });

  it("redirige vers /dashboard quand la route publique est ouverte avec une session prête", async () => {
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
        <LocationDisplay />
        <Routes>
          <Route
            path="/"
            element={
              <PublicAuthRoute>
                <div>Auth landing</div>
              </PublicAuthRoute>
            }
          />
          <Route path="/dashboard" element={<div>Dashboard</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/dashboard");
  });

  it("redirige vers /verify-phone en conservant la cible privée voulue", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
    });

    render(
      <MemoryRouter initialEntries={[{ pathname: "/", state: { from: { pathname: "/settings" } } }] as any}>
        <LocationDisplay />
        <Routes>
          <Route
            path="/"
            element={
              <PublicAuthRoute>
                <div>Auth landing</div>
              </PublicAuthRoute>
            }
          />
          <Route path="/verify-phone" element={<div>VerifyPhone</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("VerifyPhone")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/verify-phone");
  });
});
