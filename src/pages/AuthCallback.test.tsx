import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";

import { AuthCallback } from "./AuthCallback";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../lib/supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: { user: { id: "u-1" } } } })),
    },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({
            data: {
              phone_verified_at: "2026-06-21T14:05:00.000Z",
              onboarding_completed_at: "2026-06-21T14:15:00.000Z",
            },
            error: null,
          })),
        })),
      })),
    })),
  },
}));

vi.mock("../lib/org", () => ({
  ensureDefaultOrgForUserDetailed: vi.fn(async () => ({ orgId: null, created: false })),
}));

vi.mock("../lib/gamesBootstrap", () => ({
  ensureDefaultGameForOrg: vi.fn(async () => null),
  seedGamesStorage: vi.fn(),
}));

vi.mock("../lib/onboarding", () => ({
  resolveLegacyOnboardingCompletion: vi.fn().mockResolvedValue({ isConfigured: false, completedAt: null }),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

describe("AuthCallback", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it("échange le code, supprime la clé sessionStorage et redirige vers la route stockée (cas nominal)", async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const orgModule = (await import("../lib/org")) as any;
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    useAuth.mockReturnValue({ exchangeCodeForSession, session: null, isLoading: false });
    orgModule.ensureDefaultOrgForUserDetailed.mockResolvedValueOnce({ orgId: "org-1", created: false });
    supabaseClient.supabase.from.mockReturnValueOnce({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({
            data: {
              phone_verified_at: "2026-06-21T14:05:00.000Z",
              onboarding_completed_at: "2026-06-21T14:15:00.000Z",
            },
            error: null,
          })),
        })),
      })),
    });

    sessionStorage.setItem("revyu_oauth_redirect", "/users");

    render(
      <MemoryRouter initialEntries={["/auth/callback"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/users" element={<div>Users</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(exchangeCodeForSession).toHaveBeenCalledWith(window.location.href));
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/users"));
    expect(sessionStorage.getItem("revyu_oauth_redirect")).toBe(null);
  });

  it("redirige vers /dashboard si la valeur sessionStorage n'est pas un chemin relatif sûr (cas d'erreur/fallback)", async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const orgModule = (await import("../lib/org")) as any;
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    useAuth.mockReturnValue({ exchangeCodeForSession, session: null, isLoading: false });
    orgModule.ensureDefaultOrgForUserDetailed.mockResolvedValueOnce({ orgId: "org-1", created: false });
    supabaseClient.supabase.from.mockReturnValueOnce({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({
            data: {
              phone_verified_at: "2026-06-21T14:05:00.000Z",
              onboarding_completed_at: "2026-06-21T14:15:00.000Z",
            },
            error: null,
          })),
        })),
      })),
    });

    sessionStorage.setItem("revyu_oauth_redirect", "https://evil.example/path");

    render(
      <MemoryRouter initialEntries={["/auth/callback"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/dashboard" element={<div>Dashboard</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(exchangeCodeForSession).toHaveBeenCalledWith(window.location.href));
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/dashboard"));
    expect(sessionStorage.getItem("revyu_oauth_redirect")).toBe(null);
  });

  it("affiche une erreur si exchangeCodeForSession échoue et permet de revenir à / (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const exchangeCodeForSession = vi.fn().mockRejectedValue(new Error("Invalid code"));
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ exchangeCodeForSession, session: null, isLoading: false });

    render(
      <MemoryRouter initialEntries={["/auth/callback"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/" element={<div>Auth</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Invalid code")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Revenir à l'espace de connexion" }));
    expect(screen.getByTestId("location")).toHaveTextContent("/");
  });

  it("redirige sans appeler exchangeCodeForSession si une session est déjà disponible (anti double exchange)", async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const orgModule = (await import("../lib/org")) as any;
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    useAuth.mockReturnValue({
      exchangeCodeForSession,
      session: { user: { id: "u1" } } as unknown as Session,
      isLoading: false,
    });
    orgModule.ensureDefaultOrgForUserDetailed.mockResolvedValueOnce({ orgId: "org-1", created: false });
    supabaseClient.supabase.from.mockReturnValueOnce({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({
            data: {
              phone_verified_at: "2026-06-21T14:05:00.000Z",
              onboarding_completed_at: "2026-06-21T14:15:00.000Z",
            },
            error: null,
          })),
        })),
      })),
    });

    sessionStorage.setItem("revyu_oauth_redirect", "/users");

    render(
      <MemoryRouter initialEntries={["/auth/callback"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/users" element={<div>Users</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/users"));
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("revyu_oauth_redirect")).toBe(null);
  });

  it("redirige vers /onboarding tant que le téléphone n'est pas vérifié (verify-phone bypassé)", async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    const orgModule = (await import("../lib/org")) as any;
    useAuth.mockReturnValue({ exchangeCodeForSession, session: null, isLoading: false });
    supabaseClient.supabase.auth.getSession.mockResolvedValueOnce({
      data: { session: { user: { id: "u-new" } } },
    });
    orgModule.ensureDefaultOrgForUserDetailed.mockResolvedValueOnce({
      orgId: "org-new",
      created: false,
    });
    supabaseClient.supabase.from.mockReturnValueOnce({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({
            data: {
              phone_verified_at: null,
              onboarding_completed_at: null,
            },
            error: null,
          })),
        })),
      })),
    });

    render(
      <MemoryRouter initialEntries={["/auth/callback"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/onboarding" element={<div>Onboarding</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/onboarding"));
  });

  it("redirige vers /onboarding quand le téléphone est vérifié mais pas l'onboarding", async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const orgModule = (await import("../lib/org")) as any;
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    const gamesBootstrapModule = (await import("../lib/gamesBootstrap")) as any;
    useAuth.mockReturnValue({ exchangeCodeForSession, session: null, isLoading: false });
    orgModule.ensureDefaultOrgForUserDetailed.mockResolvedValueOnce({
      orgId: "org-existing",
      created: false,
    });
    supabaseClient.supabase.from.mockReturnValueOnce({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({
            data: {
              phone_verified_at: "2026-06-21T14:05:00.000Z",
              onboarding_completed_at: null,
            },
            error: null,
          })),
        })),
      })),
    });
    gamesBootstrapModule.ensureDefaultGameForOrg.mockResolvedValueOnce("game-123");

    sessionStorage.setItem("revyu_oauth_redirect", "/users");

    render(
      <MemoryRouter initialEntries={["/auth/callback"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/onboarding" element={<div>Onboarding</div>} />
          <Route path="/users" element={<div>Users</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/onboarding"));
    expect(gamesBootstrapModule.seedGamesStorage).toHaveBeenCalledWith(window.localStorage, "game-123", {
      orgId: "org-existing",
      forceSelectedId: true,
    });
  });

  it("ignore l'onboarding pour un compte legacy déjà configuré et redirige vers la page demandée", async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const orgModule = (await import("../lib/org")) as any;
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    const onboardingModule = (await import("../lib/onboarding")) as any;
    useAuth.mockReturnValue({ exchangeCodeForSession, session: null, isLoading: false });
    orgModule.ensureDefaultOrgForUserDetailed.mockResolvedValueOnce({
      orgId: "org-legacy",
      created: false,
    });
    supabaseClient.supabase.from.mockReturnValueOnce({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({
            data: {
              phone_verified_at: "2026-06-21T14:05:00.000Z",
              onboarding_completed_at: null,
            },
            error: null,
          })),
        })),
      })),
    });
    onboardingModule.resolveLegacyOnboardingCompletion.mockResolvedValueOnce({
      isConfigured: true,
      completedAt: "2026-06-21T14:15:00.000Z",
    });

    sessionStorage.setItem("revyu_oauth_redirect", "/users");

    render(
      <MemoryRouter initialEntries={["/auth/callback"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/users" element={<div>Users</div>} />
          <Route path="/onboarding" element={<div>Onboarding</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/users"));
    expect(onboardingModule.resolveLegacyOnboardingCompletion).toHaveBeenCalledTimes(1);
  });

  it("confirmation d'e-mail fraîche : dépose un toast et redirige vers /auth/login", async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    useAuth.mockReturnValue({ exchangeCodeForSession, session: null, isLoading: false });
    supabaseClient.supabase.auth.getSession.mockResolvedValueOnce({
      data: {
        session: {
          user: {
            id: "u-fresh",
            email_confirmed_at: new Date().toISOString(),
            app_metadata: { provider: "email" },
          },
        },
      },
    });
    supabaseClient.supabase.from.mockReturnValueOnce({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({
            data: { phone_verified_at: null, onboarding_completed_at: null },
            error: null,
          })),
        })),
      })),
    });

    render(
      <MemoryRouter initialEntries={["/auth/callback"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/auth/login" element={<div>Login</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/auth/login"));

    const stored = sessionStorage.getItem("revyu.pending_toast");
    expect(stored).not.toBeNull();
    const parsed = JSON.parse(stored as string);
    expect(parsed.tone).toBe("success");
    expect(parsed.message).toMatch(/Inscription confirmée/);
    expect(parsed.message).toMatch(/veuillez vous connecter/i);
    expect(parsed.durationMs).toBe(12000);
  });

  it("Google OAuth : email_confirmed_at récent NE déclenche PAS le redirect /auth/login (bug Google OAuth)", async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const supabaseClient = (await import("../lib/supabaseClient")) as any;
    useAuth.mockReturnValue({ exchangeCodeForSession, session: null, isLoading: false });
    supabaseClient.supabase.auth.getSession.mockResolvedValueOnce({
      data: {
        session: {
          user: {
            id: "u-google",
            email_confirmed_at: new Date().toISOString(),
            app_metadata: { provider: "google" },
          },
        },
      },
    });
    supabaseClient.supabase.from.mockReturnValueOnce({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({
            data: { phone_verified_at: null, onboarding_completed_at: null },
            error: null,
          })),
        })),
      })),
    });

    sessionStorage.removeItem("revyu.pending_toast");

    render(
      <MemoryRouter initialEntries={["/auth/callback"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/onboarding" element={<div data-testid="onboarding" />} />
          <Route path="/dashboard" element={<div data-testid="dashboard" />} />
          <Route path="/auth/login" element={<div data-testid="login" />} />
        </Routes>
      </MemoryRouter>,
    );

    // Le user Google doit être redirigé vers /onboarding (ou /dashboard), JAMAIS /auth/login.
    await waitFor(() =>
      expect(screen.getByTestId("location").textContent).not.toBe("/auth/login"),
    );
    expect(screen.queryByTestId("login")).toBeNull();
    expect(sessionStorage.getItem("revyu.pending_toast")).toBeNull();
  });
});
