import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { ThemeProvider } from "../contexts/ThemeContext";
import { SuperAdminDashboard } from "./SuperAdminDashboard";

const { mockUseAuth, mockRpc, mockFrom } = vi.hoisted(() => ({
  mockUseAuth: vi.fn(),
  mockRpc: vi.fn(),
  mockFrom: vi.fn(),
}));

vi.mock("../hooks/useAuth", () => ({
  useAuth: mockUseAuth,
}));

vi.mock("../lib/supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabase: {
    rpc: mockRpc,
    from: mockFrom,
  },
}));

vi.mock("../lib/gamesBootstrap", () => ({
  ensureDefaultGameForOrg: vi.fn(),
  seedGamesStorage: vi.fn(),
  clearGamesStorage: vi.fn(),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

const renderDashboard = () =>
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={["/super-admin"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/super-admin" element={<SuperAdminDashboard />} />
          <Route path="/super-admin/users" element={<div>Page Utilisateurs</div>} />
          <Route path="/super-admin/prospection" element={<div>Page Prospection</div>} />
          <Route path="/dashboard" element={<div>Dashboard impersoné</div>} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe("SuperAdminDashboard", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockUseAuth.mockReset();
    mockRpc.mockReset();
    mockFrom.mockReset();
    mockUseAuth.mockReturnValue({
      user: { email: "paul@revyu.co" },
    });
    mockFrom.mockReturnValue({
      select: vi.fn(() => ({
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      })),
      update: vi.fn(() => ({
        eq: vi.fn().mockResolvedValue({ error: null }),
      })),
    });
  });

  it("affiche la vue overview avec les pages admin séparées et les CTA de navigation", async () => {
    mockRpc.mockResolvedValue({
      data: [
        {
          account_id: "user-1",
          email: "client@revyu.co",
          full_name: "Client Revyu",
          phone: "+33612345678",
          role: "admin",
          created_at: "2026-06-20T10:00:00.000Z",
          last_sign_in_at: "2026-06-24T10:00:00.000Z",
          phone_verified_at: "2026-06-20T10:10:00.000Z",
          onboarding_completed_at: "2026-06-20T11:00:00.000Z",
          org_id: "org-1",
          org_name: "Org 1",
          org_created_at: "2026-06-20T10:05:00.000Z",
          membership_role: "owner",
          membership_created_at: "2026-06-20T10:05:00.000Z",
          primary_game_id: "game-1",
          primary_game_name: "Jeu 1",
          players_count: 12,
          spins_count: 56,
          billing_plan_name: "Premium mensuel",
          billing_subscription_status: "active",
          billing_amount_cents: 4999,
          billing_interval: "month",
          billing_next_billing_at: "2026-07-15T00:00:00.000Z",
          account_kind: "saas_user",
          lifecycle_stage: "active",
        },
      ],
      error: null,
    });

    renderDashboard();

    expect(await screen.findByRole("heading", { name: "Tableau de bord admin" })).toBeInTheDocument();
    expect(screen.getByText("Pages admin séparées")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ouvrir les utilisateurs/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ouvrir la prospection/i })).toBeInTheDocument();
    expect(screen.getByText("Client Revyu")).toBeInTheDocument();
  });

  it("ouvre une session client depuis le bouton Se connecter", async () => {
    const user = userEvent.setup();

    mockRpc.mockResolvedValue({
      data: [
        {
          account_id: "user-1",
          email: "client@revyu.co",
          full_name: "Client Revyu",
          phone: "+33612345678",
          role: "admin",
          created_at: "2026-06-20T10:00:00.000Z",
          last_sign_in_at: "2026-06-24T10:00:00.000Z",
          phone_verified_at: "2026-06-20T10:10:00.000Z",
          onboarding_completed_at: "2026-06-20T11:00:00.000Z",
          org_id: "org-1",
          org_name: "Org 1",
          org_created_at: "2026-06-20T10:05:00.000Z",
          membership_role: "owner",
          membership_created_at: "2026-06-20T10:05:00.000Z",
          primary_game_id: "game-1",
          primary_game_name: "Jeu 1",
          players_count: 12,
          spins_count: 56,
          billing_plan_name: "Premium mensuel",
          billing_subscription_status: "active",
          billing_amount_cents: 4999,
          billing_interval: "month",
          billing_next_billing_at: "2026-07-15T00:00:00.000Z",
          account_kind: "saas_user",
          lifecycle_stage: "active",
        },
      ],
      error: null,
    });

    renderDashboard();

    await user.click(await screen.findByRole("button", { name: /Se connecter à client@revyu\.co/i }));

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/dashboard"));
    expect(screen.getByText("Dashboard impersoné")).toBeInTheDocument();
    expect(window.localStorage.getItem("revyu.superAdminImpersonation.v1")).toContain("org-1");
  });

  it("affiche un message d'erreur si la RPC super-admin échoue", async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: new Error("rpc failed"),
    });

    renderDashboard();

    expect(await screen.findByText("Accès indisponible")).toBeInTheDocument();
    expect(screen.getByText("rpc failed")).toBeInTheDocument();
  });
});
