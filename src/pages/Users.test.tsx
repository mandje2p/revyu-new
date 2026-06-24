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
    deletePlayerForCurrentOrg: vi.fn(),
    loadUsersWithGains: vi.fn(),
  };
});

const mockMatchMedia = (matches: boolean) => {
  const addEventListener = vi.fn();
  const removeEventListener = vi.fn();

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation(() => ({
      matches,
      media: "(min-width: 1024px)",
      onchange: null,
      addEventListener,
      removeEventListener,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });

  return {
    addEventListener,
    removeEventListener,
  };
};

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

    const createObjectUrlCalls = (createObjectURL as unknown as { mock: { calls: unknown[][] } }).mock.calls;
    const firstCreateObjectUrlCall = createObjectUrlCalls[0];
    expect(firstCreateObjectUrlCall).toBeDefined();
    const blob = firstCreateObjectUrlCall?.[0];
    expect(blob).toBeInstanceOf(Blob);
    if (!(blob instanceof Blob)) {
      throw new Error("Le Blob exporté est introuvable.");
    }
    const text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("FileReader error"));
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.readAsText(blob);
    });
    expect(text).toContain("Marie Dupont");
  });

  it("supprime un joueur après confirmation puis rafraîchit la liste (cas nominal)", async () => {
    const now = new Date();
    const joinedAt = new Date(now.getFullYear(), now.getMonth(), 20, 10, 0, 0, 0).toISOString();
    const user = userEvent.setup();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const usersLib = (await import("../lib/users")) as any;
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    useAuth.mockReturnValue({
      user: { id: "admin-1" },
    });

    usersLib.loadUsersWithGains
      .mockResolvedValueOnce([
        {
          id: "player-1",
          displayName: "Marie Dupont",
          email: "marie@example.com",
          phone: "+33600000001",
          joinedAt,
          totalGains: 1,
          redeemedGains: 0,
          lastGainLabel: "Café offert",
          lastGainAt: joinedAt,
          lastGainRedeemed: false,
          lastGainRedeemedAt: null,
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
      ])
      .mockResolvedValueOnce([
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
    usersLib.deletePlayerForCurrentOrg.mockResolvedValue(undefined);

    render(
      <ThemeProvider>
        <Users />
      </ThemeProvider>,
    );

    await waitFor(() => expect(screen.getByText("Marie Dupont")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Supprimer Marie Dupont" }));

    await waitFor(() => {
      expect(usersLib.deletePlayerForCurrentOrg).toHaveBeenCalledWith({}, "admin-1", "player-1");
    });
    await waitFor(() => expect(screen.queryByText("Marie Dupont")).not.toBeInTheDocument());
    expect(screen.getByText("Paul Martin")).toBeInTheDocument();
    expect(usersLib.loadUsersWithGains).toHaveBeenCalledTimes(2);
    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining("Supprimer définitivement Marie Dupont"));

    confirmSpy.mockRestore();
  });

  it("affiche une erreur si la suppression Supabase échoue (cas d'erreur)", async () => {
    const now = new Date();
    const joinedAt = new Date(now.getFullYear(), now.getMonth(), 20, 10, 0, 0, 0).toISOString();
    const user = userEvent.setup();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const usersLib = (await import("../lib/users")) as any;
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

    useAuth.mockReturnValue({
      user: { id: "admin-2" },
    });

    usersLib.loadUsersWithGains.mockResolvedValue([
      {
        id: "player-3",
        displayName: "Sonia Leroy",
        email: "sonia@example.com",
        phone: "+33600000003",
        joinedAt,
        totalGains: 1,
        redeemedGains: 0,
        lastGainLabel: "Dessert offert",
        lastGainAt: joinedAt,
        lastGainRedeemed: false,
        lastGainRedeemedAt: null,
      },
    ]);
    usersLib.deletePlayerForCurrentOrg.mockRejectedValue(new Error("suppression interdite"));

    render(
      <ThemeProvider>
        <Users />
      </ThemeProvider>,
    );

    await waitFor(() => expect(screen.getByText("Sonia Leroy")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Supprimer Sonia Leroy" }));

    expect(await screen.findByText("suppression interdite")).toBeInTheDocument();
    expect(screen.getByText("Sonia Leroy")).toBeInTheDocument();
    expect(usersLib.loadUsersWithGains).toHaveBeenCalledTimes(1);

    confirmSpy.mockRestore();
  });

  it("affiche la variante mobile, le filtre custom invalide et l'état vide", async () => {
    const now = new Date();
    const joinedAt = new Date(now.getFullYear(), now.getMonth(), 12, 10, 0, 0, 0).toISOString();
    const user = userEvent.setup();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const usersLib = (await import("../lib/users")) as any;
    const mediaQueryMock = mockMatchMedia(false);

    useAuth.mockReturnValue({
      user: { id: "user-mobile" },
    });

    usersLib.loadUsersWithGains.mockResolvedValue([
      {
        id: "player-mobile",
        displayName: "Mobile User",
        email: "mobile@example.com",
        phone: "+33600000004",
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

    await waitFor(() => expect(screen.getByText("Mobile User")).toBeInTheDocument());
    expect(mediaQueryMock.addEventListener).toHaveBeenCalledWith("change", expect.any(Function));

    await user.selectOptions(screen.getByLabelText("Filtrer par période d'inscription"), "custom");
    expect(await screen.findByText("Sélectionnez une date de début et une date de fin.")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Date de début"), "2026-06-20");
    await user.type(screen.getByLabelText("Date de fin"), "2026-06-10");
    expect(await screen.findByText("La date de début doit être antérieure à la date de fin.")).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText(/Rechercher par nom/i), "introuvable");
    expect(await screen.findByText("Aucun utilisateur trouvé")).toBeInTheDocument();
  });

  it("annule la suppression mobile si la confirmation est refusée", async () => {
    const now = new Date();
    const joinedAt = new Date(now.getFullYear(), now.getMonth(), 12, 10, 0, 0, 0).toISOString();
    const user = userEvent.setup();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const usersLib = (await import("../lib/users")) as any;
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    mockMatchMedia(false);

    useAuth.mockReturnValue({
      user: { id: "admin-mobile" },
    });

    usersLib.loadUsersWithGains.mockResolvedValue([
      {
        id: "player-mobile-2",
        displayName: "Claire Mobile",
        email: "claire@example.com",
        phone: "+33600000005",
        joinedAt,
        totalGains: 1,
        redeemedGains: 1,
        lastGainLabel: "Dessert offert",
        lastGainAt: joinedAt,
        lastGainRedeemed: true,
        lastGainRedeemedAt: joinedAt,
      },
    ]);

    render(
      <ThemeProvider>
        <Users />
      </ThemeProvider>,
    );

    await waitFor(() => expect(screen.getByText("Claire Mobile")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Supprimer Claire Mobile" }));

    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(usersLib.deletePlayerForCurrentOrg).not.toHaveBeenCalled();
    expect(screen.getByText("Claire Mobile")).toBeInTheDocument();

    confirmSpy.mockRestore();
  });

  it("filtre une plage personnalisée valide sur desktop", async () => {
    const now = new Date();
    const joinedAtJune10 = new Date(now.getFullYear(), now.getMonth(), 10, 10, 0, 0, 0).toISOString();
    const joinedAtJune20 = new Date(now.getFullYear(), now.getMonth(), 20, 10, 0, 0, 0).toISOString();
    const user = userEvent.setup();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const usersLib = (await import("../lib/users")) as any;
    mockMatchMedia(true);

    useAuth.mockReturnValue({
      user: { id: "user-custom-range" },
    });

    usersLib.loadUsersWithGains.mockResolvedValue([
      {
        id: "player-range-1",
        displayName: "Plage Incluse",
        email: "range-1@example.com",
        phone: null,
        joinedAt: joinedAtJune10,
        totalGains: 0,
        redeemedGains: 0,
        lastGainLabel: "Aucun gain",
        lastGainAt: null,
        lastGainRedeemed: false,
        lastGainRedeemedAt: null,
      },
      {
        id: "player-range-2",
        displayName: "Plage Exclue",
        email: "range-2@example.com",
        phone: null,
        joinedAt: joinedAtJune20,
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

    await waitFor(() => expect(screen.getByText("Plage Incluse")).toBeInTheDocument());
    expect(screen.getByText("Plage Exclue")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Filtrer par période d'inscription"), "custom");
    await user.type(screen.getByLabelText("Date de début"), `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`);
    await user.type(screen.getByLabelText("Date de fin"), `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-15`);

    expect(await screen.findByText("Plage Incluse")).toBeInTheDocument();
    expect(screen.queryByText("Plage Exclue")).not.toBeInTheDocument();
  });

  it("affiche un message si aucun utilisateur n'est connecté", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;

    useAuth.mockReturnValue({
      user: null,
    });

    render(
      <ThemeProvider>
        <Users />
      </ThemeProvider>,
    );

    expect(await screen.findByText("Connexion requise")).toBeInTheDocument();
    expect(screen.getByText("Aucun utilisateur connecté.")).toBeInTheDocument();
  });
});
