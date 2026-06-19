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
    const now = new Date();
    const joinedAt = new Date(now.getFullYear(), now.getMonth(), 15, 10, 0, 0, 0).toISOString();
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
        joinedAt,
        totalGains: 2,
        redeemedGains: 1,
        lastGainLabel: "Café offert",
        lastGainAt: joinedAt,
        lastGainRedeemed: true,
        lastGainRedeemedAt: joinedAt,
      },
      {
        id: "player-2",
        displayName: "Paul Martin",
        email: "paul@example.com",
        phone: "+33600000002",
        joinedAt,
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

  it("affiche 25 utilisateurs par page avec une pagination en bas à droite", async () => {
    const now = new Date();
    const joinedAt = new Date(now.getFullYear(), now.getMonth(), 19, 10, 0, 0, 0).toISOString();
    const user = userEvent.setup();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const usersLib = (await import("../lib/users")) as any;

    useAuth.mockReturnValue({
      user: { id: "user-3" },
    });

    usersLib.loadUsersWithGains.mockResolvedValue(
      Array.from({ length: 30 }, (_, index) => ({
        id: `player-${index + 1}`,
        displayName: `Participant ${index + 1}`,
        email: `participant${index + 1}@example.com`,
        phone: `06000000${String(index + 1).padStart(2, "0")}`,
        joinedAt,
        totalGains: 1,
        redeemedGains: 0,
        lastGainLabel: "Boisson",
        lastGainAt: joinedAt,
        lastGainRedeemed: false,
        lastGainRedeemedAt: null,
      })),
    );

    render(
      <ThemeProvider>
        <Users />
      </ThemeProvider>,
    );

    await waitFor(() => expect(screen.getByText("Participant 1")).toBeInTheDocument());
    expect(screen.getByText("Participant 25")).toBeInTheDocument();
    expect(screen.queryByText("Participant 26")).not.toBeInTheDocument();
    expect(screen.getByText("Page 1 / 2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Suivant" }));

    expect(screen.getByText("Participant 26")).toBeInTheDocument();
    expect(screen.getByText("Participant 30")).toBeInTheDocument();
    expect(screen.queryByText("Participant 1")).not.toBeInTheDocument();
    expect(screen.getByText("Page 2 / 2")).toBeInTheDocument();
  });

  it("filtre par mois précédent sur joinedAt et reflète la pagination (cas nominal)", async () => {
    const now = new Date();
    const joinedAtCurrentMonth = new Date(now.getFullYear(), now.getMonth(), 10, 10, 0, 0, 0).toISOString();
    const joinedAtPreviousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 10, 10, 0, 0, 0).toISOString();
    const user = userEvent.setup();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const usersLib = (await import("../lib/users")) as any;

    useAuth.mockReturnValue({
      user: { id: "user-4" },
    });

    usersLib.loadUsersWithGains.mockResolvedValue([
      {
        id: "player-june",
        displayName: "Inscrit Juin",
        email: "june@example.com",
        phone: null,
        joinedAt: joinedAtCurrentMonth,
        totalGains: 0,
        redeemedGains: 0,
        lastGainLabel: "Aucun gain",
        lastGainAt: null,
        lastGainRedeemed: false,
        lastGainRedeemedAt: null,
      },
      {
        id: "player-may",
        displayName: "Inscrit Mai",
        email: "may@example.com",
        phone: null,
        joinedAt: joinedAtPreviousMonth,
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

    await waitFor(() => expect(screen.getByText("Inscrit Juin")).toBeInTheDocument());
    expect(screen.queryByText("Inscrit Mai")).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Filtrer par période d'inscription"), "previousMonth");
    expect(await screen.findByText("Inscrit Mai")).toBeInTheDocument();
    expect(screen.queryByText("Inscrit Juin")).not.toBeInTheDocument();
  });

  it("exporte en CSV tous les résultats filtrés (sans pagination)", async () => {
    const now = new Date();
    const joinedAt = new Date(now.getFullYear(), now.getMonth(), 15, 10, 0, 0, 0).toISOString();
    const user = userEvent.setup();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const usersLib = (await import("../lib/users")) as any;

    useAuth.mockReturnValue({
      user: { id: "user-5" },
    });

    usersLib.loadUsersWithGains.mockResolvedValue([
      {
        id: "player-1",
        displayName: "Marie Dupont",
        email: "marie@example.com",
        phone: null,
        joinedAt,
        totalGains: 0,
        redeemedGains: 0,
        lastGainLabel: "Aucun gain",
        lastGainAt: null,
        lastGainRedeemed: false,
        lastGainRedeemedAt: null,
      },
    ]);

    const createObjectURL = vi.fn(() => "blob:mock");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", {
      createObjectURL,
      revokeObjectURL,
    });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(
      <ThemeProvider>
        <Users />
      </ThemeProvider>,
    );

    await waitFor(() => expect(screen.getByText("Marie Dupont")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Exporter CSV" }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
    const text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("FileReader error"));
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.readAsText(blob);
    });
    expect(text).toContain("Marie Dupont");
  });
});
