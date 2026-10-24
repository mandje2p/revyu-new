import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "../contexts/ThemeContext";

// Carte « Envoi du gain » : testée à part (elle dépend de la session et de la formule).
vi.mock("../components/GainDeliveryCard", () => ({ GainDeliveryCard: () => null }));
import { LoyaltyGains } from "./LoyaltyGains";

const GAMES_STORAGE_KEY = "revyu.games.v1";
const SELECTED_GAME_ID_KEY = "revyu.games.selectedId";
const WHEEL_PRIZES_STORAGE_KEY = "revyu.wheelPrizes.v1";

type StoredPrize = {
  id: string;
  name: string;
  category: string;
  probability: number;
  stockInitial: string;
  stockUnlimited: boolean;
};

type StoredGame = {
  id: string;
  config?: {
    prizes?: StoredPrize[];
    wheel?: {
      lossProbabilityPct?: number;
    };
  };
};

const renderPage = () =>
  render(
    <ThemeProvider>
      <LoyaltyGains />
    </ThemeProvider>,
  );

const setStoredGames = (games: StoredGame[], selectedId: string) => {
  window.localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(games));
  window.localStorage.setItem(SELECTED_GAME_ID_KEY, selectedId);
};

const getStoredPrizesForSelectedGame = (): StoredPrize[] => {
  const selectedId = window.localStorage.getItem(SELECTED_GAME_ID_KEY);
  const raw = window.localStorage.getItem(GAMES_STORAGE_KEY);
  if (!selectedId || !raw) return [];
  const games = JSON.parse(raw) as StoredGame[];
  const selected = games.find((g) => g.id === selectedId);
  return (selected?.config?.prizes ?? []) as StoredPrize[];
};

const getStoredWheelPrizes = (): StoredPrize[] => {
  const raw = window.localStorage.getItem(WHEEL_PRIZES_STORAGE_KEY);
  if (!raw) return [];
  const parsed = JSON.parse(raw) as unknown;
  if (Array.isArray(parsed)) return parsed as StoredPrize[];
  if (parsed && typeof parsed === "object" && "prizes" in parsed && Array.isArray((parsed as { prizes: unknown }).prizes)) {
    return (parsed as { prizes: StoredPrize[] }).prizes;
  }
  return [];
};

const getStoredLossProbabilityForSelectedGame = (): number | null => {
  const selectedId = window.localStorage.getItem(SELECTED_GAME_ID_KEY);
  const raw = window.localStorage.getItem(GAMES_STORAGE_KEY);
  if (!selectedId || !raw) return null;
  const games = JSON.parse(raw) as StoredGame[];
  const selected = games.find((g) => g.id === selectedId);
  return selected?.config?.wheel?.lossProbabilityPct ?? null;
};

describe("LoyaltyGains", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it("affiche le titre de page 'Gains & conditions'", () => {
    setStoredGames([{ id: "game-1", config: { prizes: [] } }], "game-1");
    renderPage();
    expect(screen.getByText("Gains & conditions")).toBeInTheDocument();
  });

  it("n'affiche plus le champ catégorie dans le tableau des gains", () => {
    setStoredGames(
      [
        {
          id: "game-1",
          config: {
            prizes: [
              { id: "p1", name: "Gain Game 1", category: "Autre", probability: 10, stockInitial: "-", stockUnlimited: true },
            ],
          },
        },
      ],
      "game-1",
    );

    renderPage();

    expect(screen.queryByText("Catégorie")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("charge les gains depuis localStorage (revyu.games.v1) en utilisant revyu.games.selectedId", () => {
    setStoredGames(
      [
        {
          id: "game-1",
          config: {
            prizes: [
              { id: "p1", name: "Gain Game 1", category: "Autre", probability: 10, stockInitial: "-", stockUnlimited: true },
            ],
          },
        },
        {
          id: "game-2",
          config: {
            prizes: [
              { id: "p2", name: "Gain Game 2", category: "Boisson", probability: 42, stockInitial: "-", stockUnlimited: true },
            ],
          },
        },
      ],
      "game-2",
    );

    renderPage();

    expect(screen.getByDisplayValue("Gain Game 2")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("Gain Game 1")).not.toBeInTheDocument();

    const probabilityInputs = screen.getAllByRole<HTMLInputElement>("spinbutton", { name: "Probabilité" });
    expect(probabilityInputs).toHaveLength(1);
    expect(probabilityInputs[0]).toHaveValue(42);
  });

  it("ajoute une ligne via le bouton 'Ajouter un gain' sans persister avant ENREGISTRER puis sauvegarde au clic", async () => {
    const user = userEvent.setup();
    setStoredGames(
      [
        {
          id: "game-1",
          config: {
            prizes: [
              { id: "p1", name: "Café", category: "Boisson", probability: 25, stockInitial: "-", stockUnlimited: true },
            ],
          },
        },
      ],
      "game-1",
    );

    renderPage();

    await user.click(screen.getByRole("button", { name: /Ajouter un gain/ }));

    expect(await screen.findByDisplayValue("Nouveau gain")).toBeInTheDocument();
    expect(getStoredPrizesForSelectedGame()).toHaveLength(1);
    expect(getStoredWheelPrizes()).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => {
      const prizes = getStoredPrizesForSelectedGame();
      expect(prizes).toHaveLength(2);
      expect(prizes.map((p) => p.name)).toContain("Nouveau gain");
    });
  });

  it("retire un gain via le bouton 'Supprimer' sans persister avant ENREGISTRER puis sauvegarde au clic", async () => {
    const user = userEvent.setup();
    setStoredGames(
      [
        {
          id: "game-1",
          config: {
            prizes: [
              { id: "p1", name: "-15%", category: "Codes promo", probability: 50, stockInitial: "-", stockUnlimited: true },
              { id: "p2", name: "Soda", category: "Boisson", probability: 50, stockInitial: "-", stockUnlimited: true },
            ],
          },
        },
      ],
      "game-1",
    );

    renderPage();

    const deleteButtons = screen.getAllByRole("button", { name: "Supprimer" });
    expect(deleteButtons.length).toBeGreaterThanOrEqual(1);

    await user.click(deleteButtons[0]);

    await waitFor(() => {
      expect(screen.queryByDisplayValue("-15%")).not.toBeInTheDocument();
    });
    expect(getStoredPrizesForSelectedGame()).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => {
      const prizes = getStoredPrizesForSelectedGame();
      expect(prizes).toHaveLength(1);
      expect(prizes[0].name).toBe("Soda");
    });
  });

  it("met à jour le nom d'un gain sans persister avant ENREGISTRER puis sauvegarde au clic", async () => {
    const user = userEvent.setup();
    setStoredGames(
      [
        {
          id: "game-1",
          config: {
            prizes: [
              { id: "p1", name: "Ancien nom", category: "Autre", probability: 10, stockInitial: "-", stockUnlimited: true },
            ],
          },
        },
      ],
      "game-1",
    );

    renderPage();

    const input = screen.getByDisplayValue<HTMLInputElement>("Ancien nom");
    await user.clear(input);
    await user.type(input, "Nouveau nom");

    expect(input).toHaveValue("Nouveau nom");
    expect(getStoredPrizesForSelectedGame()[0]?.name).toBe("Ancien nom");

    await user.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => {
      const prizes = getStoredPrizesForSelectedGame();
      expect(prizes).toHaveLength(1);
      expect(prizes[0].name).toBe("Nouveau nom");
    });
  });

  it("ne persiste pas la probabilité PERDU avant ENREGISTRER puis la sauvegarde au clic", async () => {
    const user = userEvent.setup();
    setStoredGames([{ id: "game-1", config: { prizes: [], wheel: { lossProbabilityPct: 10 } } }], "game-1");

    renderPage();

    const input = screen.getByRole<HTMLInputElement>("spinbutton", { name: "Probabilité « Perdu »" });
    fireEvent.change(input, { target: { value: "35" } });

    expect(input).toHaveValue(35);
    expect(getStoredLossProbabilityForSelectedGame()).toBe(10);

    await user.click(screen.getByRole("button", { name: "Enregistrer" }));

    await waitFor(() => {
      expect(getStoredLossProbabilityForSelectedGame()).toBe(35);
    });
  });

  it("vider le champ PERDU n'active pas « 100 % gagnant »", async () => {
    setStoredGames([{ id: "game-1", config: { prizes: [], wheel: { lossProbabilityPct: 10 } } }], "game-1");

    renderPage();

    const input = screen.getByRole<HTMLInputElement>("spinbutton", { name: "Probabilité « Perdu »" });
    fireEvent.change(input, { target: { value: "" } });

    expect(screen.getByRole<HTMLInputElement>("spinbutton", { name: "Probabilité « Perdu »" })).toHaveValue(null);
    expect(screen.getByRole("switch", { name: "Jeu 100 % gagnant" })).not.toBeChecked();

    fireEvent.change(input, { target: { value: "60" } });
    expect(input).toHaveValue(60);
    expect(screen.getByRole("switch", { name: "Jeu 100 % gagnant" })).not.toBeChecked();
  });

  it("se synchronise quand localStorage change via l'évènement 'storage'", async () => {
    setStoredGames(
      [
        {
          id: "game-1",
          config: {
            prizes: [
              { id: "p1", name: "Ancien gain", category: "Autre", probability: 10, stockInitial: "-", stockUnlimited: true },
            ],
          },
        },
      ],
      "game-1",
    );

    renderPage();

    expect(screen.getByDisplayValue("Ancien gain")).toBeInTheDocument();

    window.localStorage.setItem(
      GAMES_STORAGE_KEY,
      JSON.stringify([
        {
          id: "game-1",
          config: {
            prizes: [
              { id: "p1", name: "Nouveau gain (storage)", category: "Boisson", probability: 42, stockInitial: "-", stockUnlimited: true },
            ],
          },
        },
      ]),
    );

    window.dispatchEvent(new StorageEvent("storage", { key: GAMES_STORAGE_KEY }));

    await waitFor(() => {
      expect(screen.getByDisplayValue("Nouveau gain (storage)")).toBeInTheDocument();
      expect(screen.queryByDisplayValue("Ancien gain")).not.toBeInTheDocument();
    });
  });

  it("affiche un bouton 'ENREGISTRER' et écrit aussi dans revyu.wheelPrizes.v1 au clic (sans selectedId)", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(screen.getByText("Enregistré")).toBeInTheDocument();

    const wheelPrizes = getStoredWheelPrizes();
    expect(wheelPrizes.length).toBeGreaterThan(0);
    expect(wheelPrizes.map((p) => p.name)).toEqual(["Boisson", "Dessert", "-10%"]);
  });

  it("ouvre la vraie roue via le lien /play au lieu d'une popup d'aperçu", () => {
    setStoredGames([{ id: "game-1", config: { prizes: [] } }], "game-1");
    renderPage();

    const playLink = screen.getByRole("link", { name: "Lancer le tirage au sort" });
    expect(playLink).toHaveAttribute("href", "http://localhost:3000/play?gameId=game-1");
    expect(playLink).toHaveAttribute("target", "_blank");
    expect(playLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.queryByText("Aperçu du tirage au sort")).not.toBeInTheDocument();
  });

  it("retombe sur les gains par défaut si le JSON de revyu.games.v1 est invalide", () => {
    window.localStorage.setItem(GAMES_STORAGE_KEY, "{ invalid json");
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, "game-1");

    renderPage();

    expect(screen.getAllByDisplayValue("Boisson").length).toBeGreaterThan(0);
    expect(screen.getByDisplayValue("Dessert")).toBeInTheDocument();
    expect(screen.getByDisplayValue("-10%")).toBeInTheDocument();
  });

  it("retombe sur les gains par défaut si localStorage.getItem lève une exception", () => {
    const getItemSpy = vi.spyOn(Storage.prototype, "getItem").mockImplementation((key: string) => {
      if (key === SELECTED_GAME_ID_KEY || key === GAMES_STORAGE_KEY) {
        throw new Error("boom");
      }
      return null;
    });

    renderPage();

    expect(screen.getAllByDisplayValue("Boisson").length).toBeGreaterThan(0);
    expect(getItemSpy).toHaveBeenCalled();
  });

  it("n'écrit pas dans revyu.games.v1 si selectedId ne correspond à aucun jeu (mais écrit dans revyu.wheelPrizes.v1)", async () => {
    const user = userEvent.setup();
    setStoredGames([{ id: "game-1", config: { prizes: [] } }], "game-missing");

    const beforeGames = window.localStorage.getItem(GAMES_STORAGE_KEY);
    renderPage();

    await user.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(window.localStorage.getItem(GAMES_STORAGE_KEY)).toBe(beforeGames);
    expect(getStoredWheelPrizes().length).toBeGreaterThan(0);
  });
});
