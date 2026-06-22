import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { MemoryRouter } from "react-router-dom";

import { LanguageProvider } from "../contexts/LanguageContext";
import { SELECTED_GAME_ID_KEY } from "../lib/adminGame";
import Business from "./Business";

const mocks = vi.hoisted(() => {
  const saveOrgBusinessConfigsForOrg = vi.fn(async () => true);
  const saveOrgBusinessConfigsForOrgDetailed = vi.fn(async () => ({ ok: true, error: null }));
  const loadOrgBusinessConfigsForOrg = vi.fn(async () => null);
  const ensureDefaultOrgForUser = vi.fn(async () => "org-1");
  const ensureDefaultGameForOrg = vi.fn(async () => "game-fallback");
  const seedGamesStorage = vi.fn();
  const maybeSingle = vi.fn(async () => ({ data: { org_id: "org-1" }, error: null }));
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  const getUser = vi.fn(async () => ({ data: { user: { id: "user-1" } }, error: null }));
  return {
    saveOrgBusinessConfigsForOrg,
    saveOrgBusinessConfigsForOrgDetailed,
    loadOrgBusinessConfigsForOrg,
    ensureDefaultOrgForUser,
    ensureDefaultGameForOrg,
    seedGamesStorage,
    from,
    getUser,
    maybeSingle,
  };
});

vi.mock("../lib/orgConfigs", async () => {
  const actual = await vi.importActual<typeof import("../lib/orgConfigs")>("../lib/orgConfigs");
  return {
    ...actual,
    loadOrgBusinessConfigsForOrg: mocks.loadOrgBusinessConfigsForOrg,
    saveOrgBusinessConfigsForOrg: mocks.saveOrgBusinessConfigsForOrg,
    saveOrgBusinessConfigsForOrgDetailed: mocks.saveOrgBusinessConfigsForOrgDetailed,
  };
});

vi.mock("../lib/supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: mocks.from,
    auth: {
      getUser: mocks.getUser,
    },
  },
}));

vi.mock("../lib/org", () => ({
  ensureDefaultOrgForUser: mocks.ensureDefaultOrgForUser,
}));

vi.mock("../lib/gamesBootstrap", () => ({
  ensureDefaultGameForOrg: mocks.ensureDefaultGameForOrg,
  seedGamesStorage: mocks.seedGamesStorage,
}));

describe("Business (persistance orgConfigs)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("persiste les champs requis dans la table configs via la clé orgConfigs", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, "game-1");

    render(
      <LanguageProvider>
        <MemoryRouter>
          <Business />
        </MemoryRouter>
      </LanguageProvider>,
    );

    await waitFor(() => expect(mocks.from).toHaveBeenCalledWith("games"));

    await user.click(screen.getByRole("button", { name: "Modifier" }));
    await user.click(screen.getByRole("button", { name: "Sauvegarder" }));

    await waitFor(() =>
      expect(mocks.saveOrgBusinessConfigsForOrgDetailed).toHaveBeenCalledWith(expect.anything(), {
        orgId: "org-1",
        gameId: "game-1",
        configs: expect.objectContaining({
          name: expect.any(String),
          address: expect.any(String),
          phone: expect.any(String),
          defaultLanguage: expect.any(String),
          placeId: expect.any(String),
          reviewUrl: expect.any(String),
          instagramUrl: expect.any(String),
          facebookUrl: expect.any(String),
          tiktokUrl: expect.any(String),
          tripadvisorUrl: expect.any(String),
        }),
      }),
    );
  });

  it("retombe sur l'utilisateur authentifié et crée un game par défaut si aucun selected game n'est présent", async () => {
    const user = userEvent.setup();

    mocks.maybeSingle.mockResolvedValueOnce({ data: null, error: new Error("missing selected game") } as never);

    render(
      <LanguageProvider>
        <MemoryRouter>
          <Business />
        </MemoryRouter>
      </LanguageProvider>,
    );

    await user.click(await screen.findByRole("button", { name: "Modifier" }));
    await user.click(screen.getByRole("button", { name: "Sauvegarder" }));

    await waitFor(() => expect(mocks.ensureDefaultOrgForUser).toHaveBeenCalled());
    await waitFor(() => expect(mocks.ensureDefaultGameForOrg).toHaveBeenCalledWith(expect.anything(), "org-1"));
    await waitFor(() =>
      expect(mocks.seedGamesStorage).toHaveBeenCalledWith(window.localStorage, "game-fallback", {
        orgId: "org-1",
        forceSelectedId: true,
      }),
    );
    await waitFor(() =>
      expect(mocks.saveOrgBusinessConfigsForOrgDetailed).toHaveBeenCalledWith(expect.anything(), {
        orgId: "org-1",
        gameId: "game-fallback",
        configs: expect.objectContaining({
          name: expect.any(String),
          address: expect.any(String),
          phone: expect.any(String),
          defaultLanguage: expect.any(String),
          placeId: expect.any(String),
          reviewUrl: expect.any(String),
          instagramUrl: expect.any(String),
          facebookUrl: expect.any(String),
          tiktokUrl: expect.any(String),
          tripadvisorUrl: expect.any(String),
        }),
      }),
    );
  });

  it("ignore un selected game stale appartenant à une autre organisation et rebascule sur le jeu du compte courant", async () => {
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, "game-stale");
    mocks.maybeSingle.mockResolvedValueOnce({ data: { org_id: "org-legacy" }, error: null });

    render(
      <LanguageProvider>
        <MemoryRouter>
          <Business />
        </MemoryRouter>
      </LanguageProvider>,
    );

    await waitFor(() => expect(mocks.ensureDefaultOrgForUser).toHaveBeenCalled());
    await waitFor(() => expect(mocks.ensureDefaultGameForOrg).toHaveBeenCalledWith(expect.anything(), "org-1"));
    await waitFor(() =>
      expect(mocks.seedGamesStorage).toHaveBeenCalledWith(window.localStorage, "game-fallback", {
        orgId: "org-1",
        forceSelectedId: true,
      }),
    );
  });

  it("n'affiche plus le texte d'aide sous la langue par défaut des jeux", async () => {
    render(
      <LanguageProvider>
        <MemoryRouter>
          <Business />
        </MemoryRouter>
      </LanguageProvider>,
    );

    expect(await screen.findByText("Langue par Défaut des Jeux")).toBeInTheDocument();
    expect(screen.queryByText("Cette langue sera utilisée par défaut pour tous les nouveaux jeux")).not.toBeInTheDocument();
  });
});
