import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "../contexts/ThemeContext";
import { Users } from "./Users";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../lib/supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabase: {},
}));

vi.mock("../lib/users", async () => {
  const actual = await vi.importActual<typeof import("../lib/users")>("../lib/users");
  return {
    ...actual,
    loadUsersWithGains: vi.fn(),
  };
});

describe("Users", () => {
  it("charge les utilisateurs puis applique recherche et filtre de gains (cas nominal)", async () => {
    const user = userEvent.setup();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const usersLib = (await import("../lib/users")) as any;

    useAuth.mockReturnValue({
      user: { id: "user-1" },
    });

    usersLib.loadUsersWithGains.mockResolvedValue([
      {
        id: "player-1",
        displayName: "Marie Dupont",
        email: "marie@example.com",
        phone: "+33600000001",
        joinedAt: "2026-06-15T10:00:00.000Z",
        totalGains: 2,
        redeemedGains: 1,
        lastGainLabel: "Café offert",
        lastGainAt: "2026-06-17T12:00:00.000Z",
        lastGainRedeemed: true,
        lastGainRedeemedAt: "2026-06-18T09:00:00.000Z",
      },
      {
        id: "player-2",
        displayName: "Paul Martin",
        email: "paul@example.com",
        phone: "+33600000002",
        joinedAt: "2026-06-14T10:00:00.000Z",
        totalGains: 0,
        redeemedGains: 0,
        lastGainLabel: "Aucun gain",
        lastGainAt: null,
        lastGainRedeemed: false,
        lastGainRedeemedAt: null,
      },
    ]);

    render(
      <ThemeProvider>
        <Users />
      </ThemeProvider>,
    );

    await waitFor(() => expect(screen.getByText("Marie Dupont")).toBeInTheDocument());
    expect(screen.getByText("Paul Martin")).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText(/Rechercher par nom/i), "marie");
    expect(screen.getByText("Marie Dupont")).toBeInTheDocument();
    expect(screen.queryByText("Paul Martin")).not.toBeInTheDocument();

    await user.clear(screen.getByPlaceholderText(/Rechercher par nom/i));
    await user.selectOptions(screen.getByLabelText("Filtrer les utilisateurs"), "withoutGains");

    expect(screen.getByText("Paul Martin")).toBeInTheDocument();
    expect(screen.queryByText("Marie Dupont")).not.toBeInTheDocument();
  });

  it("affiche un message d'erreur si le chargement Supabase échoue (cas d'erreur)", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const usersLib = (await import("../lib/users")) as any;

    useAuth.mockReturnValue({
      user: { id: "user-2" },
    });

    usersLib.loadUsersWithGains.mockRejectedValue(new Error("boom"));

    render(
      <ThemeProvider>
        <Users />
      </ThemeProvider>,
    );

    expect(await screen.findByText("Connexion requise")).toBeInTheDocument();
    expect(screen.getByText("boom")).toBeInTheDocument();
  });
});
