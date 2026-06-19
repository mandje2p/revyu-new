import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { ThemeProvider } from "../contexts/ThemeContext";
import { ACTIONS_ENABLED_STORAGE_KEY } from "../lib/actionsEnabled";
import { LoyaltyActions } from "./LoyaltyActions";

const GAMES_STORAGE_KEY = "revyu.games.v1";
const SELECTED_GAME_ID_KEY = "revyu.games.selectedId";

type StoredAction = {
  id: string;
  source: string;
  target: string;
};

type StoredGame = {
  id: string;
  config?: {
    actions?: StoredAction[];
  };
};

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
};

const setStoredGames = (games: StoredGame[], selectedId: string) => {
  window.localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(games));
  window.localStorage.setItem(SELECTED_GAME_ID_KEY, selectedId);
};

const getStoredActionsForSelectedGame = (): StoredAction[] => {
  const selectedId = window.localStorage.getItem(SELECTED_GAME_ID_KEY);
  const raw = window.localStorage.getItem(GAMES_STORAGE_KEY);
  if (!selectedId || !raw) return [];
  const games = JSON.parse(raw) as StoredGame[];
  const selected = games.find((g) => String(g.id) === selectedId);
  return (selected?.config?.actions ?? []) as StoredAction[];
};

const getRenderedActionsTable = (): HTMLTableElement => screen.getAllByRole<HTMLTableElement>("table")[0] as HTMLTableElement;

describe("LoyaltyActions", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("tolère un JSON invalide dans revyu.games.v1 (fallback sur l'action Google par défaut)", () => {
    window.localStorage.setItem(ACTIONS_ENABLED_STORAGE_KEY, JSON.stringify(["google", "instagram"]));
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, "game-1");
    window.localStorage.setItem(GAMES_STORAGE_KEY, "{not-valid-json");

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/loyalty/actions"]}>
          <Routes>
            <Route path="/loyalty/actions" element={<LoyaltyActions />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    const table = getRenderedActionsTable();
    expect(within(table).getByText("Avis Google")).toBeInTheDocument();
  });

  it("met à jour la table quand un événement storage modifie les actions du jeu sélectionné", async () => {
    window.localStorage.setItem(ACTIONS_ENABLED_STORAGE_KEY, JSON.stringify(["google", "instagram"]));
    setStoredGames(
      [
        {
          id: "game-1",
          config: {
            actions: [{ id: "action-1", source: "google", target: "https://search.google.com/local/writereview?placeid=..." }],
          },
        },
      ],
      "game-1",
    );

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/loyalty/actions"]}>
          <Routes>
            <Route path="/loyalty/actions" element={<LoyaltyActions />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    const table = getRenderedActionsTable();
    expect(within(table).getByText("Avis Google")).toBeInTheDocument();
    expect(within(table).queryByText("Instagram")).not.toBeInTheDocument();

    // Simulation d'un autre onglet qui met à jour la config dans localStorage
    setStoredGames(
      [
        {
          id: "game-1",
          config: {
            actions: [
              { id: "action-1", source: "google", target: "https://search.google.com/local/writereview?placeid=..." },
              { id: "action-2", source: "instagram", target: "https://instagram.com/votre-compte" },
            ],
          },
        },
      ],
      "game-1",
    );
    window.dispatchEvent(new StorageEvent("storage", { key: GAMES_STORAGE_KEY }));

    await waitFor(() => {
      expect(within(table).getByText("Instagram")).toBeInTheDocument();
    });
  });

  it("ajoute une action via addAction=1 (source=instagram) et persiste dans localStorage", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(ACTIONS_ENABLED_STORAGE_KEY, JSON.stringify(["google", "instagram"]));
    setStoredGames(
      [
        {
          id: "game-1",
          config: {
            actions: [{ id: "action-1", source: "google", target: "https://search.google.com/local/writereview?placeid=..." }],
          },
        },
      ],
      "game-1",
    );

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/loyalty/actions?addAction=1&source=instagram"]}>
          <Routes>
            <Route
              path="/loyalty/actions"
              element={
                <>
                  <LocationDisplay />
                  <LoyaltyActions />
                </>
              }
            />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(await screen.findByText(/Choisissez une plateforme à ajouter\./)).toBeInTheDocument();

    // "Avis Google" est déjà dans le tableau => elle n'apparaît plus dans la liste, et aucune plateforme
    // disponible n'est grisée.
    const platformSelect = screen.getByRole<HTMLSelectElement>("combobox");
    expect(within(platformSelect).getByRole("option", { name: "Choisir une plateforme" })).toBeDisabled();
    expect(within(platformSelect).queryByRole("option", { name: "Avis Google" })).not.toBeInTheDocument();
    expect(within(platformSelect).getByRole("option", { name: "Instagram" })).not.toBeDisabled();
    expect(within(platformSelect).getByRole("option", { name: "TikTok" })).not.toBeDisabled();
    expect(within(platformSelect).getByRole("option", { name: "Facebook" })).not.toBeDisabled();
    expect(within(platformSelect).getByRole("option", { name: "Tripadvisor" })).not.toBeDisabled();

    await user.selectOptions(platformSelect, "instagram");
    await user.click(screen.getByRole("button", { name: "Ajouter" }));

    // La modale se ferme, la ligne est ajoutée et c'est persisté
    await waitFor(() => {
      expect(screen.queryByText(/Choisissez une plateforme à ajouter\./)).not.toBeInTheDocument();
    });
    const table = getRenderedActionsTable();
    expect(within(table).getByText("Instagram")).toBeInTheDocument();
    await waitFor(() => {
      const storedActions = getStoredActionsForSelectedGame();
      expect(storedActions).toHaveLength(2);
      expect(storedActions.map((action) => action.source)).toEqual(expect.arrayContaining(["google", "instagram"]));
      expect(storedActions.find((action) => action.source === "instagram")?.target).toBe("https://instagram.com/votre-compte");
    });

    // Les query params sont nettoyés
    expect(screen.getByTestId("location")).toHaveTextContent("/loyalty/actions");
  });

  it("active automatiquement une plateforme inactive quand on l'ajoute via la modale", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(ACTIONS_ENABLED_STORAGE_KEY, JSON.stringify(["google"]));
    setStoredGames(
      [
        {
          id: "game-1",
          config: {
            actions: [{ id: "action-1", source: "google", target: "https://search.google.com/local/writereview?placeid=..." }],
          },
        },
      ],
      "game-1",
    );

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/loyalty/actions?addAction=1&source=tiktok"]}>
          <Routes>
            <Route path="/loyalty/actions" element={<LoyaltyActions />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(await screen.findByText(/Choisissez une plateforme à ajouter\./)).toBeInTheDocument();

    const platformSelect = screen.getByRole<HTMLSelectElement>("combobox");
    await user.selectOptions(platformSelect, "tiktok");
    await user.click(screen.getByRole("button", { name: "Ajouter" }));

    await waitFor(() => {
      expect(screen.queryByText(/Choisissez une plateforme à ajouter\./)).not.toBeInTheDocument();
    });

    // La plateforme choisie est activée automatiquement dans la config "Performance"
    expect(window.localStorage.getItem(ACTIONS_ENABLED_STORAGE_KEY)).toBe(JSON.stringify(["google", "tiktok"]));
    expect(getStoredActionsForSelectedGame().find((action) => action.source === "tiktok")?.target).toBe(
      "https://tiktok.com/@votre-compte",
    );
  });

  it("supprime une action via 'Supprimer' et persiste dans localStorage", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(ACTIONS_ENABLED_STORAGE_KEY, JSON.stringify(["google", "instagram"]));
    setStoredGames(
      [
        {
          id: "game-1",
          config: {
            actions: [
              { id: "action-1", source: "google", target: "https://search.google.com/local/writereview?placeid=..." },
              { id: "action-2", source: "instagram", target: "https://instagram.com/votre-compte" },
            ],
          },
        },
      ],
      "game-1",
    );

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/loyalty/actions"]}>
          <Routes>
            <Route path="/loyalty/actions" element={<LoyaltyActions />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    const table = getRenderedActionsTable();
    expect(within(table).getByText("Instagram")).toBeInTheDocument();

    const deleteButtons = within(table).getAllByRole("button", { name: "Supprimer" });
    // Supprime Instagram (2e ligne)
    await user.click(deleteButtons[1]);

    await waitFor(() => {
      expect(within(table).queryByText("Instagram")).not.toBeInTheDocument();
    });

    await waitFor(() => {
      const storedActions = getStoredActionsForSelectedGame();
      expect(storedActions).toHaveLength(1);
      expect(storedActions[0]?.source).toBe("google");
    });
  });

  it("affiche un bouton corbeille (icon-only) pour supprimer une action", () => {
    window.localStorage.setItem(ACTIONS_ENABLED_STORAGE_KEY, JSON.stringify(["google", "instagram"]));
    setStoredGames(
      [
        {
          id: "game-1",
          config: {
            actions: [{ id: "action-1", source: "google", target: "https://search.google.com/local/writereview?placeid=..." }],
          },
        },
      ],
      "game-1",
    );

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/loyalty/actions"]}>
          <Routes>
            <Route path="/loyalty/actions" element={<LoyaltyActions />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    const table = getRenderedActionsTable();

    // Le bouton est accessible via aria-label/title, mais aucun libellé n'est affiché dans la table.
    expect(within(table).queryByText(/^Supprimer$/)).not.toBeInTheDocument();

    const deleteButton = within(table).getByRole("button", { name: "Supprimer" });
    expect(deleteButton).toHaveAttribute("title", "Supprimer");
    expect(deleteButton.querySelector("svg")).toBeTruthy();
  });

  it("tolère un JSON invalide dans revyu.games.v1 et permet quand même la suppression via le bouton corbeille", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(ACTIONS_ENABLED_STORAGE_KEY, JSON.stringify(["google", "instagram"]));
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, "game-1");
    window.localStorage.setItem(GAMES_STORAGE_KEY, "{not-valid-json");

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/loyalty/actions"]}>
          <Routes>
            <Route path="/loyalty/actions" element={<LoyaltyActions />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    const table = getRenderedActionsTable();
    expect(within(table).getByText("Avis Google")).toBeInTheDocument();

    await user.click(within(table).getByRole("button", { name: "Supprimer" }));

    await waitFor(() => {
      expect(within(table).queryByText("Avis Google")).not.toBeInTheDocument();
    });
  });

  it("ne persiste rien si aucun jeu n'est sélectionné (revyu.games.selectedId absent)", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(ACTIONS_ENABLED_STORAGE_KEY, JSON.stringify(["google", "instagram"]));
    // Games présents mais pas de selectedId => writeActionsForSelectedGame doit no-op
    window.localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify([{ id: "game-1", config: { actions: [] } }]));

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/loyalty/actions?addAction=1&source=instagram"]}>
          <Routes>
            <Route path="/loyalty/actions" element={<LoyaltyActions />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(await screen.findByText(/Choisissez une plateforme à ajouter\./)).toBeInTheDocument();
    await user.selectOptions(screen.getByRole("combobox"), "instagram");
    await user.click(screen.getByRole("button", { name: "Ajouter" }));

    await waitFor(() => {
      expect(screen.queryByText(/Choisissez une plateforme à ajouter\./)).not.toBeInTheDocument();
    });

    // On ne peut pas vérifier la table (pas de selectedId => state interne démarre sur Google par défaut),
    // mais on vérifie surtout que localStorage n'a pas été modifié (toujours pas de selectedId et pas d'actions ajoutées).
    expect(window.localStorage.getItem(SELECTED_GAME_ID_KEY)).toBeNull();
    const games = JSON.parse(window.localStorage.getItem(GAMES_STORAGE_KEY) ?? "[]") as StoredGame[];
    expect(games[0]?.config?.actions ?? []).toHaveLength(0);
  });
});
