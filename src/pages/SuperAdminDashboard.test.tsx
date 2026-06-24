import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { ThemeProvider } from "../contexts/ThemeContext";
import { SuperAdminDashboard } from "./SuperAdminDashboard";

const { mockUseAuth, mockRpc, mockFrom, mockEnsureDefaultGameForOrg } = vi.hoisted(() => ({
  mockUseAuth: vi.fn(),
  mockRpc: vi.fn(),
  mockFrom: vi.fn(),
  mockEnsureDefaultGameForOrg: vi.fn(),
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
  ensureDefaultGameForOrg: mockEnsureDefaultGameForOrg,
  seedGamesStorage: vi.fn(),
  clearGamesStorage: vi.fn(),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

const renderSuperAdminDashboard = () =>
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={["/super-admin"]}>
        <LocationDisplay />
        <Routes>
          <Route path="/super-admin" element={<SuperAdminDashboard />} />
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
    mockEnsureDefaultGameForOrg.mockReset();
  });

  it("charge les comptes SaaS puis ouvre une impersonation tenant", async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue({
      user: { email: "paul@revyu.co" },
    });
    mockRpc.mockImplementation(async (fn: string) => {
      if (fn === "super_admin_dashboard_accounts") {
        return {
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
              account_kind: "saas_user",
              lifecycle_stage: "active",
            },
          ],
          error: null,
        };
      }
      return { data: null, error: null };
    });
    mockFrom.mockReturnValue({
      select: vi.fn(() => ({
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      })),
      update: vi.fn(() => ({
        eq: vi.fn().mockResolvedValue({ error: null }),
      })),
    });

    renderSuperAdminDashboard();

    expect(await screen.findByText("Client Revyu")).toBeInTheDocument();
    expect(screen.getByText("Org 1")).toBeInTheDocument();
    expect(screen.getByText("Jeu 1")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Impersoner client@revyu\.co/i }));

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/dashboard"));
    expect(screen.getByText("Dashboard impersoné")).toBeInTheDocument();
    expect(window.localStorage.getItem("revyu.superAdminImpersonation.v1")).toContain("org-1");
  });

  it("prévisualise puis fusionne un CSV prospects en rapprochant les emails existants", async () => {
    const user = userEvent.setup();
    const mergedPayloads: unknown[] = [];

    mockUseAuth.mockReturnValue({
      user: { email: "paul@revyu.co" },
    });
    mockRpc.mockImplementation(async (fn: string, args?: unknown) => {
      if (fn === "super_admin_dashboard_accounts") {
        return {
          data: [
            {
              account_id: "user-2",
              email: "lead@revyu.co",
              full_name: "Lead Auth",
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
              account_kind: "prospect",
              lifecycle_stage: "prospect",
            },
          ],
          error: null,
        };
      }
      if (fn === "upsert_prospect_imports") {
        mergedPayloads.push(args);
        return { data: 2, error: null };
      }
      return { data: null, error: null };
    });
    mockFrom.mockReturnValue({
      select: vi.fn(() => ({
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      })),
      update: vi.fn(() => ({
        eq: vi.fn().mockResolvedValue({ error: null }),
      })),
    });

    renderSuperAdminDashboard();

    await user.click(await screen.findByRole("button", { name: "Prospection" }));

    const input = document.querySelector('input[type="file"]') as HTMLInputElement | null;
    expect(input).not.toBeNull();
    const file = new File(
      [
        ["email;full_name;phone;company;notes", "lead@revyu.co;Lead One;+3361;Revyu;Hot", "new@prospect.co;New Prospect;;Future Corp;Cold"].join(
          "\n",
        ),
      ],
      "prospects.csv",
      { type: "text/csv" },
    );
    Object.defineProperty(file, "text", {
      value: () =>
        Promise.resolve(
          ["email;full_name;phone;company;notes", "lead@revyu.co;Lead One;+3361;Revyu;Hot", "new@prospect.co;New Prospect;;Future Corp;Cold"].join(
            "\n",
          ),
        ),
    });

    await user.upload(input!, file);

    expect(await screen.findByText("Prévisualisation import CSV")).toBeInTheDocument();
    expect(screen.getByText(/2 lignes, 2 créations, 0 mises à jour, 1 rapprochements/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Fusionner le CSV/i }));

    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith("upsert_prospect_imports", expect.any(Object)));
    expect(mergedPayloads[0]).toEqual({
      p_rows: [
        {
          email: "lead@revyu.co",
          full_name: "Lead One",
          phone: "+3361",
          company: "Revyu",
          notes: "Hot",
          merged_user_id: "user-2",
        },
        {
          email: "new@prospect.co",
          full_name: "New Prospect",
          phone: null,
          company: "Future Corp",
          notes: "Cold",
          merged_user_id: null,
        },
      ],
    });
  });

  it("ouvre le panneau d'édition et sauvegarde les détails d'un prospect", async () => {
    const user = userEvent.setup();

    mockUseAuth.mockReturnValue({
      user: { email: "paul@revyu.co" },
    });
    mockRpc.mockImplementation(async (fn: string) => {
      if (fn === "super_admin_dashboard_accounts") {
        return {
          data: [
            {
              account_id: "user-3",
              email: "prospect@revyu.co",
              full_name: "Prospect Auth",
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
              account_kind: "prospect",
              lifecycle_stage: "prospect",
            },
          ],
          error: null,
        };
      }
      if (fn === "super_admin_update_account") {
        return { data: null, error: null };
      }
      if (fn === "upsert_prospect_imports") {
        return { data: 1, error: null };
      }
      return { data: null, error: null };
    });
    mockFrom.mockReturnValue({
      select: vi.fn(() => ({
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      })),
      update: vi.fn(() => ({
        eq: vi.fn().mockResolvedValue({ error: null }),
      })),
    });

    renderSuperAdminDashboard();

    await user.click(await screen.findByRole("button", { name: "Prospection" }));
    await user.click(screen.getByRole("button", { name: /Modifier prospect@revyu\.co/i }));

    expect(await screen.findByText(/Édition détail compte/i)).toBeInTheDocument();

    const companyField = screen.getByLabelText(/Entreprise \/ signal CRM/i);
    const notesField = screen.getByLabelText(/Notes/i);
    const fullNameField = screen.getByLabelText(/Nom complet/i);

    await user.clear(fullNameField);
    await user.type(fullNameField, "Prospect Modifié");
    await user.type(companyField, "Acme");
    await user.type(notesField, "Lead prioritaire");
    await user.click(screen.getByRole("button", { name: /Enregistrer les changements/i }));

    await waitFor(() =>
      expect(mockRpc).toHaveBeenCalledWith(
        "super_admin_update_account",
        expect.objectContaining({ p_account_id: "user-3", p_full_name: "Prospect Modifié" }),
      ),
    );
    expect(mockRpc).toHaveBeenCalledWith(
      "upsert_prospect_imports",
      expect.objectContaining({
        p_rows: [
          expect.objectContaining({
            email: "prospect@revyu.co",
            company: "Acme",
            notes: "Lead prioritaire",
            merged_user_id: "user-3",
          }),
        ],
      }),
    );
  });

  it("affiche un message d'erreur si la RPC super-admin échoue", async () => {
    mockUseAuth.mockReturnValue({
      user: { email: "paul@revyu.co" },
    });
    mockRpc.mockResolvedValue({
      data: null,
      error: new Error("rpc failed"),
    });
    mockFrom.mockReturnValue({
      select: vi.fn(() => ({
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      })),
      update: vi.fn(() => ({
        eq: vi.fn().mockResolvedValue({ error: null }),
      })),
    });

    renderSuperAdminDashboard();

    expect(await screen.findByText("Accès indisponible")).toBeInTheDocument();
    expect(screen.getByText("rpc failed")).toBeInTheDocument();
  });

  it("pagine la liste utilisateurs par blocs de 25 comptes", async () => {
    const user = userEvent.setup();

    mockUseAuth.mockReturnValue({
      user: { email: "paul@revyu.co" },
    });
    mockRpc.mockImplementation(async (fn: string) => {
      if (fn === "super_admin_dashboard_accounts") {
        return {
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
            account_kind: "saas_user",
            lifecycle_stage: "workspace_ready",
          })),
          error: null,
        };
      }
      return { data: null, error: null };
    });
    mockFrom.mockReturnValue({
      select: vi.fn(() => ({
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      })),
      update: vi.fn(() => ({
        eq: vi.fn().mockResolvedValue({ error: null }),
      })),
    });

    renderSuperAdminDashboard();

    expect(await screen.findByText("Client 1")).toBeInTheDocument();
    expect(screen.getByText("Client 25")).toBeInTheDocument();
    expect(screen.queryByText("Client 26")).not.toBeInTheDocument();
    expect(
      screen.getAllByText((content, node) => node?.textContent?.includes("Affichage de 1 à 25 sur 30 utilisateurs") ?? false).length,
    ).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "Suivant" }));

    expect(await screen.findByText("Client 26")).toBeInTheDocument();
    expect(screen.getByText("Client 30")).toBeInTheDocument();
    expect(screen.queryByText("Client 1")).not.toBeInTheDocument();
    expect(
      screen.getAllByText((content, node) => node?.textContent?.includes("Affichage de 26 à 30 sur 30 utilisateurs") ?? false).length,
    ).toBeGreaterThan(0);
  });
});
