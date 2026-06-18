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
      getSession: vi.fn(async () => ({ data: { session: null } })),
    },
  },
}));

vi.mock("../lib/org", () => ({
  ensureDefaultOrgForUserDetailed: vi.fn(async () => ({ orgId: null, created: false })),
}));

vi.mock("../lib/gamesBootstrap", () => ({
  ensureDefaultGameForOrg: vi.fn(async () => null),
  seedGamesStorage: vi.fn(),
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
    useAuth.mockReturnValue({ exchangeCodeForSession, session: null, isLoading: false });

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

  it("redirige vers / si la valeur sessionStorage n'est pas un chemin relatif sûr (cas d'erreur/fallback)", async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ exchangeCodeForSession, session: null, isLoading: false });

    sessionStorage.setItem("revyu_oauth_redirect", "https://evil.example/path");

    render(
      <MemoryRouter initialEntries={["/auth/callback"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/" element={<div>Home</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(exchangeCodeForSession).toHaveBeenCalledWith(window.location.href));
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/"));
    expect(sessionStorage.getItem("revyu_oauth_redirect")).toBe(null);
  });

  it("affiche une erreur si exchangeCodeForSession échoue et permet de revenir à /auth (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const exchangeCodeForSession = vi.fn().mockRejectedValue(new Error("Invalid code"));
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ exchangeCodeForSession, session: null, isLoading: false });

    render(
      <MemoryRouter initialEntries={["/auth/callback"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/auth" element={<div>Auth</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Invalid code")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Revenir à la connexion" }));
    expect(screen.getByTestId("location")).toHaveTextContent("/auth");
  });

  it("redirige sans appeler exchangeCodeForSession si une session est déjà disponible (anti double exchange)", async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      exchangeCodeForSession,
      session: { user: { id: "u1" } } as unknown as Session,
      isLoading: false,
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

  it("redirige vers /business quand le callback crée une nouvelle organisation", async () => {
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
      created: true,
    });

    render(
      <MemoryRouter initialEntries={["/auth/callback"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/business" element={<div>Business</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/business"));
  });
});
