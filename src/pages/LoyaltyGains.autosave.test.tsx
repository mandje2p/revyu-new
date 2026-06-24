import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "../contexts/ThemeContext";

vi.mock("../lib/supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabase: {},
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

describe("LoyaltyGains (auto-save Supabase)", () => {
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
    "déclenche une sauvegarde Supabase debounced quand on modifie un gain",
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

      await new Promise((resolve) => setTimeout(resolve, 920));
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
    "affiche une erreur et un bouton de retry si la sauvegarde Supabase échoue",
    async () => {
      const user = userEvent.setup();

      adminGameMocks.loadSelectedGameSnapshotMock.mockResolvedValue(baseSnapshot);
      adminGameMocks.savePrizesConfigurationMock.mockImplementation(async () => {
        throw new Error("boom");
      });

      renderPage();

      const input = await screen.findByDisplayValue<HTMLInputElement>("Café");
      await user.type(input, " X");

      await new Promise((resolve) => setTimeout(resolve, 920));

      expect(await screen.findByText("Erreur d'enregistrement")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
    },
    10_000,
  );

  it(
    "n'écrase pas une saisie plus récente quand une réponse de sauvegarde obsolète revient",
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

      await new Promise((resolve) => setTimeout(resolve, 920));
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
