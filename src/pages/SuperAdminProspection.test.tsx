import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { ThemeProvider } from "../contexts/ThemeContext";
import { SuperAdminProspection } from "./SuperAdminProspection";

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

const renderProspectionPage = () =>
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={["/super-admin/prospection"]}>
        <Routes>
          <Route path="/super-admin/prospection" element={<SuperAdminProspection />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe("SuperAdminProspection", () => {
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

  it("prévisualise puis fusionne un CSV prospects en rapprochant les emails existants", async () => {
    const user = userEvent.setup();
    const mergedPayloads: unknown[] = [];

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
              billing_plan_name: null,
              billing_subscription_status: "inactive",
              billing_amount_cents: null,
              billing_interval: null,
              billing_next_billing_at: null,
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

    renderProspectionPage();

    expect(await screen.findByRole("heading", { name: "Prospection" })).toBeInTheDocument();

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
              billing_plan_name: null,
              billing_subscription_status: "inactive",
              billing_amount_cents: null,
              billing_interval: null,
              billing_next_billing_at: null,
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

    renderProspectionPage();

    await user.click(await screen.findByRole("button", { name: /Modifier prospect@revyu\.co/i }));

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
});
