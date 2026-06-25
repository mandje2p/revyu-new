import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { ThemeProvider } from "../contexts/ThemeContext";
import { SuperAdminUsers } from "./SuperAdminUsers";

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

const renderUsersPage = () =>
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={["/super-admin/users"]}>
        <Routes>
          <Route path="/super-admin/users" element={<SuperAdminUsers />} />
          <Route path="/dashboard" element={<div>Dashboard impersoné</div>} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe("SuperAdminUsers", () => {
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

  it("affiche la page utilisateurs dédiée avec billing, pastilles et bouton Se connecter", async () => {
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

    renderUsersPage();

    expect(await screen.findByRole("heading", { name: "Utilisateurs SaaS" })).toBeInTheDocument();
    expect(screen.getByText("Premium mensuel")).toBeInTheDocument();
    expect(screen.getByText("Actif")).toBeInTheDocument();
    expect(screen.getByText("Téléphone vérifié")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Se connecter à client@revyu\.co/i }));
    expect(await screen.findByText("Dashboard impersoné")).toBeInTheDocument();
  });

  it("pagine la liste utilisateurs par blocs de 25 comptes", async () => {
    const user = userEvent.setup();

    mockRpc.mockResolvedValue({
      data: Array.from({ length: 30 }, (_, index) => ({
        account_id: `user-${index + 1}`,
        email: `client${index + 1}@revyu.co`,
        full_name: `Client ${index + 1}`,
        phone: null,
        role: "user",
        created_at: "2026-06-20T10:00:00.000Z",
        last_sign_in_at: null,
        phone_verified_at: null,
        onboarding_completed_at: null,
        org_id: null,
        org_name: null,
        org_created_at: null,
        membership_role: null,
        membership_created_at: null,
        primary_game_id: null,
        primary_game_name: null,
        players_count: 0,
        spins_count: 0,
        billing_plan_name: null,
        billing_subscription_status: "inactive",
        billing_amount_cents: null,
        billing_interval: null,
        billing_next_billing_at: null,
        account_kind: "saas_user",
        lifecycle_stage: "workspace_ready",
      })),
      error: null,
    });

    renderUsersPage();

    expect(await screen.findByText("Client 1")).toBeInTheDocument();
    expect(screen.getByText("Client 25")).toBeInTheDocument();
    expect(screen.queryByText("Client 26")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Suivant" }));

    await waitFor(() => expect(screen.getByText("Client 26")).toBeInTheDocument());
    expect(screen.getByText("Client 30")).toBeInTheDocument();
    expect(screen.queryByText("Client 1")).not.toBeInTheDocument();
  });
});
