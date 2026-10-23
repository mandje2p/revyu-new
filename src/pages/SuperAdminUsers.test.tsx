import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import type { AdminAccount } from "../lib/adminApi";
import { SuperAdminUsers } from "./SuperAdminUsers";

const { mockUseAuth, mockFetchAccounts } = vi.hoisted(() => ({ mockUseAuth: vi.fn(), mockFetchAccounts: vi.fn() }));

vi.mock("../hooks/useAuth", () => ({ useAuth: mockUseAuth }));
vi.mock("../lib/adminApi", async () => {
  const actual = await vi.importActual<typeof import("../lib/adminApi")>("../lib/adminApi");
  return { ...actual, fetchAdminAccounts: mockFetchAccounts };
});

const account = (overrides: Partial<AdminAccount>): AdminAccount =>
  ({
    id: "u1",
    email: "marie@example.com",
    display_name: null,
    full_name: "Marie Dupont",
    phone: null,
    role: "user",
    created_at: "2026-09-01T10:00:00.000Z",
    email_verified_at: "2026-09-01T10:05:00.000Z",
    phone_verified_at: null,
    onboarding_completed_at: "2026-09-01T10:30:00.000Z",
    last_login_at: null,
    org_id: "org-1",
    org_name: "Org",
    business_name: "Café Marie",
    plan_name: "Starter",
    subscription_status: "active",
    billing_interval: "month",
    amount_cents: 39900,
    currency: "aed",
    current_period_end: "2099-01-01T00:00:00.000Z",
    next_billing_at: null,
    cancel_at_period_end: false,
    stripe_customer_id: "cus_1",
    stripe_subscription_id: "sub_1",
    latest_invoice_status: "paid",
    games_count: 1,
    players_count: 3,
    spins_count: 5,
    wins_count: 2,
    redeemed_count: 1,
    ...overrides,
  }) as AdminAccount;

const LocationDisplay = () => <div data-testid="location">{useLocation().pathname}</div>;

const renderUsers = () =>
  render(
    <MemoryRouter initialEntries={["/super-admin/users"]}>
      <LocationDisplay />
      <Routes>
        <Route path="/super-admin/users" element={<SuperAdminUsers />} />
        <Route path="/super-admin/users/:id" element={<div>Fiche client</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe("SuperAdminUsers", () => {
  beforeEach(() => {
    mockUseAuth.mockReturnValue({ user: { email: "paul@ninaapp.co", isSuperAdmin: true } });
    mockFetchAccounts.mockReset().mockResolvedValue([
      account({ id: "u1" }),
      account({ id: "u2", email: "jean@example.com", full_name: "Jean Martin", business_name: "Pizzeria Jean" }),
    ]);
  });

  it("liste les comptes clients avec leur établissement", async () => {
    renderUsers();

    expect(screen.getByRole("heading", { name: "Clients" })).toBeInTheDocument();
    expect(await screen.findByText("Café Marie")).toBeInTheDocument();
    expect(screen.getByText("Pizzeria Jean")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Créer un utilisateur/ })).toBeInTheDocument();
  });

  it("filtre par recherche puis ouvre la fiche d'un client", async () => {
    const user = userEvent.setup();
    renderUsers();
    await screen.findByText("Café Marie");

    await user.type(screen.getByPlaceholderText(/Rechercher par e-mail/), "pizzeria");
    expect(screen.queryByText("Café Marie")).not.toBeInTheDocument();

    await user.click(screen.getByText("Pizzeria Jean"));
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/super-admin/users/u2"));
  });
});
