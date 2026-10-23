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

/** Liste ordonnée des actions affichées (anciennement un tableau). */
const getRenderedActionsTable = (): HTMLElement => screen.getByRole("list", { name: "Ordre des actions" });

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

    const availablePlatforms = screen.getByRole("list", { name: "Plateformes disponibles" });
    const instagramButton = within(availablePlatforms).getByRole("button", { name: /Instagram/i });
    expect(within(availablePlatforms).queryByRole("button", { name: /Avis Google/i })).not.toBeInTheDocument();
    expect(instagramButton).toHaveAttribute("aria-pressed", "true");
    expect(instagramButton.className).toContain("w-full");
    expect(within(availablePlatforms).getByRole("button", { name: /TikTok/i })).toHaveAttribute("aria-pressed", "false");
    expect(within(availablePlatforms).getByRole("button", { name: /Facebook/i })).toHaveAttribute("aria-pressed", "false");
    expect(within(availablePlatforms).getByRole("button", { name: /Tripadvisor/i })).toHaveAttribute("aria-pressed", "false");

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

    await user.click(screen.getByRole("button", { name: /TikTok/i }));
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

  it("affiche les plateformes disponibles sur des lignes pleine largeur et met à jour la cible au clic", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(ACTIONS_ENABLED_STORAGE_KEY, JSON.stringify(["google", "instagram", "facebook"]));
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
        <MemoryRouter initialEntries={["/loyalty/actions?addAction=1"]}>
          <Routes>
            <Route path="/loyalty/actions" element={<LoyaltyActions />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    const availablePlatforms = await screen.findByRole("list", { name: "Plateformes disponibles" });
    const facebookButton = within(availablePlatforms).getByRole("button", { name: /Facebook/i });
    const instagramButton = within(availablePlatforms).getByRole("button", { name: /Instagram/i });
    const targetInput = screen.getByPlaceholderText("https://...") as HTMLInputElement;

    expect(facebookButton.className).toContain("w-full");
    expect(facebookButton).toHaveAttribute("aria-pressed", "true");
    expect(targetInput.value).toBe("https://facebook.com/votre-page");

    await user.click(instagramButton);

    expect(instagramButton).toHaveAttribute("aria-pressed", "true");
    expect(targetInput.value).toBe("https://instagram.com/votre-compte");
  });

  it("permet de modifier une cible existante via la modale d'édition et persiste la valeur", async () => {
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
        <MemoryRouter initialEntries={["/loyalty/actions"]}>
          <Routes>
            <Route path="/loyalty/actions" element={<LoyaltyActions />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    const table = getRenderedActionsTable();
    await user.click(within(table).getAllByRole("button", { name: "Modifier le lien" })[0]);

    const targetInput = screen.getByDisplayValue("https://search.google.com/local/writereview?placeid=...") as HTMLInputElement;
    await user.clear(targetInput);
    await user.type(targetInput, "https://google.example/new-review");
    await user.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(screen.queryByText("Modifier le lien")).not.toBeInTheDocument();
    });

    const storedActions = getStoredActionsForSelectedGame();
    expect(storedActions[0]?.target).toBe("https://google.example/new-review");
    expect(within(table).getAllByText("https://google.example/new-review").length).toBeGreaterThan(0);
  });

  it("ferme la modale d'ajout via Annuler et nettoie les query params", async () => {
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

    await user.click(screen.getByRole("button", { name: "Annuler" }));

    await waitFor(() => {
      expect(screen.queryByText(/Choisissez une plateforme à ajouter\./)).not.toBeInTheDocument();
    });
    expect(screen.getByTestId("location")).toHaveTextContent("/loyalty/actions");
  });

  it("n'ouvre pas la modale d'ajout quand la limite de deux actions est déjà atteinte", () => {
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
        <MemoryRouter initialEntries={["/loyalty/actions?addAction=1&source=facebook"]}>
          <Routes>
            <Route path="/loyalty/actions" element={<LoyaltyActions />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(screen.queryByText(/Choisissez une plateforme à ajouter\./)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Ajouter une action/ })).toBeDisabled();
    expect(screen.getByText(/Limite atteinte/)).toBeInTheDocument();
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
    await user.click(screen.getByRole("button", { name: /Instagram/i }));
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
