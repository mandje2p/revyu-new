import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Outlet } from "react-router-dom";

vi.mock("./contexts/ThemeContext", () => ({
  ThemeProvider: ({ children }: any) => <>{children}</>,
}));

vi.mock("./contexts/LanguageContext", () => ({
  LanguageProvider: ({ children }: any) => <>{children}</>,
}));

vi.mock("./hooks/useAuth", () => ({
  AuthProvider: ({ children }: any) => <>{children}</>,
  useAuth: vi.fn(),
}));

vi.mock("./components/Layout/Layout", () => ({
  Layout: () => (
    <div>
      LayoutMock
      <Outlet />
    </div>
  ),
}));

vi.mock("./landing/LandingPage", () => ({
  default: () => <div>LandingPageMock</div>,
  LandingPage: () => <div>LandingPageMock</div>,
}));
vi.mock("./pages/AuthLanding", () => ({
  AuthLanding: () => <div>AuthLandingMock</div>,
}));
vi.mock("./pages/AuthLogin", () => ({
  AuthLogin: () => <div>AuthLoginMock</div>,
}));
vi.mock("./pages/AuthSignup", () => ({
  AuthSignup: () => <div>AuthSignupMock</div>,
}));
vi.mock("./pages/AuthForgotPassword", () => ({
  AuthForgotPassword: () => <div>AuthForgotPasswordMock</div>,
}));
vi.mock("./pages/AuthCallback", () => ({
  AuthCallback: () => <div>AuthCallbackMock</div>,
}));
vi.mock("./pages/VerifyPhone", () => ({
  VerifyPhone: () => <div>VerifyPhoneMock</div>,
}));
vi.mock("./pages/Onboarding", () => ({
  Onboarding: () => <div>OnboardingMock</div>,
}));
vi.mock("./pages/SuperAdminDashboard", () => ({
  SuperAdminDashboard: () => <div>SuperAdminDashboardMock</div>,
}));
vi.mock("./pages/SuperAdminUsers", () => ({
  SuperAdminUsers: () => <div>SuperAdminUsersMock</div>,
}));
vi.mock("./pages/SuperAdminProspection", () => ({
  SuperAdminProspection: () => <div>SuperAdminProspectionMock</div>,
}));

vi.mock("./pages/Dashboard", () => ({
  Dashboard: () => <div>DashboardMock</div>,
}));
vi.mock("./pages/Business", () => ({
  default: () => <div>BusinessMock</div>,
}));
vi.mock("./pages/FAQ", () => ({
  FAQ: () => <div>FAQMock</div>,
}));
vi.mock("./pages/Settings", () => ({
  Settings: () => <div>SettingsMock</div>,
}));
vi.mock("./pages/Account", () => ({
  Account: () => <div>AccountMock</div>,
}));
vi.mock("./pages/GoogleReviews", () => ({
  GoogleReviews: () => <div>GoogleReviewsMock</div>,
}));
vi.mock("./pages/LoyaltyPerformance", () => ({
  LoyaltyPerformance: () => <div>LoyaltyPerformanceMock</div>,
}));
vi.mock("./pages/LoyaltyGameConfig", () => ({
  LoyaltyGameConfig: () => <div>LoyaltyGameConfigMock</div>,
}));
vi.mock("./pages/LoyaltyActions", () => ({
  LoyaltyActions: () => <div>LoyaltyActionsMock</div>,
}));
vi.mock("./pages/LoyaltyCustomization", () => ({
  LoyaltyCustomization: () => <div>LoyaltyCustomizationMock</div>,
}));
vi.mock("./pages/LoyaltyGains", () => ({
  LoyaltyGains: () => <div>LoyaltyGainsMock</div>,
}));
vi.mock("./pages/LoyaltyPreview", () => ({
  LoyaltyPreview: () => <div>LoyaltyPreviewMock</div>,
}));
vi.mock("./pages/Communications", () => ({
  Communications: () => <div>CommunicationsMock</div>,
}));
vi.mock("./pages/Users", () => ({
  Users: () => <div>UsersMock</div>,
}));
vi.mock("./pages/TodoNow", () => ({
  TodoNow: () => <div>TodoNowMock</div>,
}));
vi.mock("./pages/FortuneWheelPlay", () => ({
  FortuneWheelPlay: () => <div>FortuneWheelPlayMock</div>,
}));

import App from "./App";

describe("App routing (auth)", () => {
  it("rend /auth -> AuthLanding", async () => {
    const { useAuth } = (await import("./hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
    });

    window.history.pushState({}, "", "/auth");
    render(<App />);

    expect(screen.getByText("AuthLandingMock")).toBeInTheDocument();
  });

  it("rend / -> landing publique quand le visiteur n'est pas authentifié", async () => {
    const { useAuth } = (await import("./hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
    });

    window.history.pushState({}, "", "/");
    render(<App />);

    await waitFor(() => expect(screen.getByText("LandingPageMock")).toBeInTheDocument());
    expect(window.location.pathname).toBe("/");
  });

  it("rend / -> landing publique même si l'utilisateur a déjà une session", async () => {
    const { useAuth } = (await import("./hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: true,
      isOnboardingComplete: true,
    });

    window.history.pushState({}, "", "/");
    render(<App />);

    await waitFor(() => expect(screen.getByText("LandingPageMock")).toBeInTheDocument());
    expect(window.location.pathname).toBe("/");
  });

  it("redirige /verify-phone vers /onboarding pendant le bypass temporaire du téléphone", async () => {
    const { useAuth } = (await import("./hooks/useAuth")) as any;
    useAuth.mockReturnValue({ isAuthenticated: true, isLoading: false, isProfileLoading: false, isPhoneVerified: false });

    window.history.pushState({}, "", "/verify-phone");
    render(<App />);

    await waitFor(() => expect(screen.getByText("OnboardingMock")).toBeInTheDocument());
    expect(window.location.pathname).toBe("/onboarding");
  });

  it("redirige /dashboard vers /auth quand non authentifié", async () => {
    const { useAuth } = (await import("./hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: false,
      isOnboardingComplete: false,
    });

    window.history.pushState({}, "", "/dashboard");
    render(<App />);

    await waitFor(() => expect(screen.getByText("AuthLandingMock")).toBeInTheDocument());
    expect(window.location.pathname).toBe("/auth");
  });

  it("redirige l'ancien chemin /games vers /dashboard", async () => {
    const { useAuth } = (await import("./hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: true,
      isOnboardingComplete: true,
    });

    window.history.pushState({}, "", "/games");
    render(<App />);

    await waitFor(() => expect(screen.getByText("DashboardMock")).toBeInTheDocument());
    expect(window.location.pathname).toBe("/dashboard");
  });

  it.each([
    ["/dashboard/performance", "/loyalty/performance", "LoyaltyPerformanceMock"],
    ["/dashboard/actions", "/loyalty/actions", "LoyaltyActionsMock"],
    ["/dashboard/game", "/loyalty/customization", "LoyaltyCustomizationMock"],
    ["/dashboard/reviews", "/google-reviews", "GoogleReviewsMock"],
  ])("redirige l'alias legacy %s vers %s", async (legacyPath, expectedPath, expectedScreen) => {
    const { useAuth } = (await import("./hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: true,
      isOnboardingComplete: true,
    });

    window.history.pushState({}, "", legacyPath);
    render(<App />);

    await waitFor(() => expect(screen.getByText(expectedScreen)).toBeInTheDocument());
    expect(window.location.pathname).toBe(expectedPath);
  });

  it("redirige /dashboard vers /super-admin pour paul@ninaapp.co hors impersonation", async () => {
    const { useAuth } = (await import("./hooks/useAuth")) as any;

    useAuth.mockReturnValue({
      user: { email: "paul@ninaapp.co" },
      isAuthenticated: true,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: true,
      isOnboardingComplete: true,
    });

    window.history.pushState({}, "", "/dashboard");
    render(<App />);

    await waitFor(() => expect(screen.getByText("SuperAdminDashboardMock")).toBeInTheDocument());
    expect(window.location.pathname).toBe("/super-admin");
  });

  it("rend /super-admin/users sur la page utilisateurs dédiée", async () => {
    const { useAuth } = (await import("./hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      user: { email: "paul@ninaapp.co" },
      isAuthenticated: true,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: true,
      isOnboardingComplete: true,
    });

    window.history.pushState({}, "", "/super-admin/users");
    render(<App />);

    await waitFor(() => expect(screen.getByText("SuperAdminUsersMock")).toBeInTheDocument());
    expect(window.location.pathname).toBe("/super-admin/users");
  });

  it("rend /super-admin/prospection sur la page prospection dédiée", async () => {
    const { useAuth } = (await import("./hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      user: { email: "paul@ninaapp.co" },
      isAuthenticated: true,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: true,
      isOnboardingComplete: true,
    });

    window.history.pushState({}, "", "/super-admin/prospection");
    render(<App />);

    await waitFor(() => expect(screen.getByText("SuperAdminProspectionMock")).toBeInTheDocument());
    expect(window.location.pathname).toBe("/super-admin/prospection");
  });

  it("laisse /dashboard sur le dashboard classique si une impersonation est déjà active", async () => {
    const { useAuth } = (await import("./hooks/useAuth")) as any;

    useAuth.mockReturnValue({
      user: { email: "paul@ninaapp.co" },
      isAuthenticated: true,
      isLoading: false,
      isProfileLoading: false,
      isPhoneVerified: true,
      isOnboardingComplete: true,
    });

    window.localStorage.setItem(
      "revyu.superAdminImpersonation.v1",
      JSON.stringify({
        accountId: "user-1",
        orgId: "org-1",
        gameId: "game-1",
        accountKind: "saas_user",
      }),
    );

    window.history.pushState({}, "", "/dashboard");
    render(<App />);

    await waitFor(() => expect(screen.getByText("DashboardMock")).toBeInTheDocument());
    expect(window.location.pathname).toBe("/dashboard");
  });
});
