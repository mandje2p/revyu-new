import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import type { AdminAccount } from "../lib/adminApi";
import { SuperAdminDashboard } from "./SuperAdminDashboard";

const { mockUseAuth, mockFetchAccounts } = vi.hoisted(() => ({ mockUseAuth: vi.fn(), mockFetchAccounts: vi.fn() }));

vi.mock("../hooks/useAuth", () => ({ useAuth: mockUseAuth }));
vi.mock("../lib/adminApi", async () => {
  const actual = await vi.importActual<typeof import("../lib/adminApi")>("../lib/adminApi");
  return { ...actual, fetchAdminAccounts: mockFetchAccounts };
});

const account = (overrides: Partial<AdminAccount>): AdminAccount =>
  ({
    id: "u1",
    email: "client@example.com",
    display_name: null,
    full_name: "Client Un",
    phone: null,
    role: "user",
    created_at: "2026-09-01T10:00:00.000Z",
    email_verified_at: "2026-09-01T10:05:00.000Z",
    phone_verified_at: null,
    onboarding_completed_at: "2026-09-01T10:30:00.000Z",
    last_login_at: null,
    org_id: "org-1",
    org_name: "Org",
    business_name: "Chez Un",
    plan_name: "Pro",
    subscription_status: "active",
    billing_interval: "month",
    amount_cents: 49900,
    currency: "aed",
    current_period_end: "2099-01-01T00:00:00.000Z",
    next_billing_at: null,
    cancel_at_period_end: false,
    stripe_customer_id: "cus_1",
    stripe_subscription_id: "sub_1",
    latest_invoice_status: "paid",
    games_count: 1,
    players_count: 0,
    spins_count: 0,
    wins_count: 0,
    redeemed_count: 0,
    ...overrides,
  }) as AdminAccount;

const LocationDisplay = () => <div data-testid="location">{useLocation().pathname}</div>;

const renderDashboard = () =>
  render(
    <MemoryRouter initialEntries={["/super-admin"]}>
      <LocationDisplay />
      <Routes>
        <Route path="/super-admin" element={<SuperAdminDashboard />} />
        <Route path="/dashboard" element={<div>Espace client</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe("SuperAdminDashboard", () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({ user: { email: "paul@ninaapp.co", isSuperAdmin: true } });
    mockFetchAccounts.mockReset();
  });

  it("affiche les indicateurs et les comptes à surveiller", async () => {
    mockFetchAccounts.mockResolvedValue([
      account({ id: "u1" }),
      account({ id: "u2", email: "late@example.com", business_name: "Essai fini", subscription_status: "trialing", plan_name: "Essai gratuit", current_period_end: "2020-01-01T00:00:00.000Z" }),
      account({ id: "admin", role: "admin", email: "paul@ninaapp.co" }),
    ]);
    renderDashboard();

    expect(screen.getByRole("heading", { name: "Vue d'ensemble" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByText("Essai fini").length).toBeGreaterThan(0));
    // Le compte administrateur n'est pas compté parmi les clients.
    expect(screen.queryByText("paul@ninaapp.co")).not.toBeInTheDocument();
    expect(screen.getByText("Comptes clients")).toBeInTheDocument();
  });

  it("affiche un message si le chargement échoue (cas d'erreur)", async () => {
    mockFetchAccounts.mockRejectedValue(new Error("Accès refusé"));
    renderDashboard();

    expect(await screen.findByText("Accès refusé")).toBeInTheDocument();
  });

  it("renvoie un compte non administrateur vers son tableau de bord", () => {
    mockUseAuth.mockReturnValue({ user: { email: "client@example.com" } });
    renderDashboard();

    expect(screen.getByTestId("location")).toHaveTextContent("/dashboard");
    expect(mockFetchAccounts).not.toHaveBeenCalled();
  });
});
