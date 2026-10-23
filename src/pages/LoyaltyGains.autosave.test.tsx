import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "../contexts/ThemeContext";

// Carte « Envoi du gain » : testée à part (elle dépend de la session et de la formule).
vi.mock("../components/GainDeliveryCard", () => ({ GainDeliveryCard: () => null }));

vi.mock("../lib/dbClient", () => ({
  isDbConfigured: true,
  db: {},
}));

const adminGameMocks = vi.hoisted(() => ({
  syncSnapshotToLocalStorageMock: vi.fn(),
  loadSelectedGameSnapshotMock: vi.fn(),
  savePrizesConfigurationMock: vi.fn(),
}));

vi.mock("../lib/adminGame", async () => {
  const actual = await vi.importActual<typeof import("../lib/adminGame")>("../lib/adminGame");
  return {
    ...actual,
    buildSnapshotPlayLink: (snapshot: { gameId: string }) => `http://localhost:3000/play?gameId=${snapshot.gameId}`,
    loadSelectedGameSnapshot: adminGameMocks.loadSelectedGameSnapshotMock,
    savePrizesConfiguration: adminGameMocks.savePrizesConfigurationMock,
    syncSnapshotToLocalStorage: adminGameMocks.syncSnapshotToLocalStorageMock,
  };
});

import { LoyaltyGains } from "./LoyaltyGains";

const renderPage = () =>
  render(
    <ThemeProvider>
      <LoyaltyGains />
    </ThemeProvider>,
  );

/**
 * Crée une promesse différée contrôlable depuis le test.
 *
 * @returns {{ promise: Promise<T>; resolve: (value: T) => void }} Objet contenant la promesse et sa fonction de résolution.
 * @throws {never} Ne lève pas d'erreur ; la résolution est pilotée explicitement par le test.
 * @example
 * const deferred = createDeferred<number>();
 * deferred.resolve(42);
 * await deferred.promise;
 */
const createDeferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolver) => {
    resolve = resolver;
  });
  return { promise, resolve };
};

const baseSnapshot = {
  gameId: "game-1",
  orgId: "org-1",
  name: "Game 1",
  isActive: true,
  configId: null,
  configVersion: 1,
  theme: {
    wheel: "#000000",
    segment: "#ff0000",
    lossSegment: "#ffffff",
    page: "#3d5afe",
    bulbs: "#ffca4f",
    outline: "#3d5afe",
  },
  branding: { logoDataUrl: null },
  wheel: { lossProbabilityPct: 10 },
  prizes: [{ id: "p1", name: "Café", category: "Autre", probability: 50, stockInitial: "-", stockUnlimited: true }],
  actions: [],
  enabledActions: [],
  display: {
    subLabel: "Label",
    gameTitle: "Title",
    gameSubtitle: "Subtitle",
    btnInstagramText: "Instagram",
    btnInstagramSub: "Sub",
    btnStopText: "Stop",
    winTitle: "Win",
    winSub: "Win sub",
    winBtnText: "Replay",
    lossTitleText: "Loss",
    lossBoxTitle: "Loss box",
    lossBoxSub: "Loss box sub",
    lossSubmitText: "Submit",
    formLegal: "Legal",
    bannerIcon: "🏆",
    bannerTitle: "Banner",
    bannerSubtitle: "Banner subtitle",
  },
  performance: { plays: 0, contacts: 0, gainsDistributed: 0, giftsRedeemed: 0, follows: 0 },
};

describe("LoyaltyGains (sauvegarde manuelle Supabase)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    adminGameMocks.syncSnapshotToLocalStorageMock.mockReset();
    adminGameMocks.loadSelectedGameSnapshotMock.mockReset();
    adminGameMocks.savePrizesConfigurationMock.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it(
    "n'envoie pas de sauvegarde Supabase tant que l'utilisateur n'a pas cliqué sur ENREGISTRER",
    async () => {
      const user = userEvent.setup();

      adminGameMocks.loadSelectedGameSnapshotMock.mockResolvedValue(baseSnapshot);
      adminGameMocks.savePrizesConfigurationMock.mockImplementation(
        async (
          _client: unknown,
          _storage: Storage,
          snapshot: typeof baseSnapshot,
          prizes: typeof baseSnapshot.prizes,
          wheelPatch: { lossProbabilityPct: number },
        ) =>
          await new Promise((resolve) => {
            setTimeout(() => resolve({ ...snapshot, prizes, wheel: { ...snapshot.wheel, ...wheelPatch } }), 300);
          }),
      );

      renderPage();

      const input = await screen.findByDisplayValue<HTMLInputElement>("Café");
      await user.clear(input);
      await user.type(input, "Café Deluxe");

      expect(adminGameMocks.savePrizesConfigurationMock).not.toHaveBeenCalled();

      await user.click(screen.getByRole("button", { name: "Enregistrer" }));
      expect(screen.getByText("Enregistrement…")).toBeInTheDocument();

      await waitFor(() => {
        expect(adminGameMocks.savePrizesConfigurationMock).toHaveBeenCalledTimes(1);
      });

      await waitFor(() => {
        expect(screen.getByText("Enregistré")).toBeInTheDocument();
      });
    },
    10_000,
  );

  it(
    "affiche une erreur et permet de relancer la sauvegarde via le bouton de retry",
    async () => {
      const user = userEvent.setup();

      adminGameMocks.loadSelectedGameSnapshotMock.mockResolvedValue(baseSnapshot);
      adminGameMocks.savePrizesConfigurationMock
        .mockImplementationOnce(async () => {
          throw new Error("boom");
        })
        .mockResolvedValueOnce({
          ...baseSnapshot,
          configVersion: 2,
          prizes: [{ ...baseSnapshot.prizes[0], name: "Café X" }],
        });

      renderPage();

      const input = await screen.findByDisplayValue<HTMLInputElement>("Café");
      await user.type(input, " X");

      await user.click(screen.getByRole("button", { name: "Enregistrer" }));

      expect(await screen.findByText("Erreur d'enregistrement")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Réessayer" }));

      await waitFor(() => {
        expect(adminGameMocks.savePrizesConfigurationMock).toHaveBeenCalledTimes(2);
      });
      expect(await screen.findByText("Enregistré")).toBeInTheDocument();
    },
    10_000,
  );

  it(
    "n'écrase pas une saisie plus récente quand une réponse de sauvegarde manuelle obsolète revient",
    async () => {
      const user = userEvent.setup();
      const firstSave = createDeferred<typeof baseSnapshot>();
      const secondSave = createDeferred<typeof baseSnapshot>();

      adminGameMocks.loadSelectedGameSnapshotMock.mockResolvedValue(baseSnapshot);
      adminGameMocks.savePrizesConfigurationMock
        .mockImplementationOnce(() => firstSave.promise)
        .mockImplementationOnce(() => secondSave.promise);

      renderPage();

      const input = await screen.findByDisplayValue<HTMLInputElement>("Café");
      await user.clear(input);
      await user.type(input, "Café Deluxe");

      await user.click(screen.getByRole("button", { name: "Enregistrer" }));
      await waitFor(() => {
        expect(adminGameMocks.savePrizesConfigurationMock).toHaveBeenCalledTimes(1);
      });

      await user.type(screen.getByDisplayValue<HTMLInputElement>("Café Deluxe"), " Plus");
      expect(screen.getByDisplayValue("Café Deluxe Plus")).toBeInTheDocument();

      await act(async () => {
        firstSave.resolve({
          ...baseSnapshot,
          configVersion: 2,
          prizes: [{ ...baseSnapshot.prizes[0], name: "Café Deluxe" }],
        });
        await firstSave.promise;
      });

      await waitFor(() => {
        expect(screen.getByDisplayValue("Café Deluxe Plus")).toBeInTheDocument();
      });

      expect(screen.queryByText("Enregistré")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Enregistrer" }));

      await waitFor(() => {
        expect(adminGameMocks.savePrizesConfigurationMock).toHaveBeenCalledTimes(2);
      });

      expect(adminGameMocks.savePrizesConfigurationMock.mock.calls[1]?.[3]).toEqual([
        { ...baseSnapshot.prizes[0], name: "Café Deluxe Plus" },
      ]);

      await act(async () => {
        secondSave.resolve({
          ...baseSnapshot,
          configVersion: 3,
          prizes: [{ ...baseSnapshot.prizes[0], name: "Café Deluxe Plus" }],
        });
        await secondSave.promise;
      });

      await waitFor(() => {
        expect(screen.getByText("Enregistré")).toBeInTheDocument();
      });
    },
    10_000,
  );
});
