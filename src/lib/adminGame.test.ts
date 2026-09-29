import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LoyaltyActionSource } from "./actionsEnabled";
import {
  buildSnapshotPlayLink,
  getSelectedGameId,
  GAMES_STORAGE_KEY,
  loadSelectedGameSnapshot,
  saveActionsConfiguration,
  saveGameBasics,
  savePrizesConfiguration,
  saveThemeAndBranding,
  SELECTED_GAME_ID_KEY,
  syncSnapshotToLocalStorage,
  WHEEL_BRANDING_STORAGE_KEY,
  WHEEL_PRIZES_STORAGE_KEY,
  WHEEL_THEME_STORAGE_KEY,
  type AdminGameSnapshot,
} from "./adminGame";

type MockState = {
  game: { id: string; org_id: string; name: string; is_active: boolean };
  configs: Array<{ id: string; version: number; data: Record<string, unknown>; created_at: string }>;
  prizes: Array<{ id: string; game_id: string; label: string; value: string | null; probability: number | null; quantity: number | null; is_active: boolean; created_at: string; position?: number | null }>;
  actions: Array<{ id: string; org_id: string; key: LoyaltyActionSource; label: string; enabled: boolean; points: number; created_at: string }>;
  spins: Array<{ id: string; game_id: string; player_id: string }>;
  players: Array<{ id: string; email: string | null; phone: string | null }>;
  wins: Array<{ id: string; spin_id: string; status: "won" | "redeemed" | "canceled"; prize_id: string | null }>;
};

const createState = (): MockState => ({
  game: { id: "game-1", org_id: "org-1", name: "Jeu DB", is_active: true },
  configs: [
    {
      id: "cfg-1",
      version: 2,
      created_at: "2026-06-16T10:00:00.000Z",
      data: {
        theme: { wheel: "#112233", segment: "#445566", lossSegment: "#f8fafc", page: "#778899" },
        branding: { logoDataUrl: "data:image/png;base64,AAAA" },
        display: { gameTitle: "JEU SUPABASE" },
        actions: [
          { id: "cfg-action-1", source: "google", target: "https://google.example/review" },
          { id: "cfg-action-2", source: "instagram", target: "https://instagram.example/revyu" },
        ],
      },
    },
  ],
  prizes: [
    {
      id: "prize-1",
      game_id: "game-1",
      label: "Boisson",
      value: "Boisson",
      probability: 0.25,
      quantity: null,
      is_active: true,
      created_at: "2026-06-16T10:00:00.000Z",
    },
    {
      id: "prize-2",
      game_id: "game-1",
      label: "Dessert",
      value: "Dessert",
      probability: 0.15,
      quantity: 4,
      is_active: true,
      created_at: "2026-06-16T10:01:00.000Z",
    },
  ],
  actions: [
    {
      id: "action-1",
      org_id: "org-1",
      key: "google",
      label: "Avis Google",
      enabled: true,
      points: 0,
      created_at: "2026-06-16T10:00:00.000Z",
    },
    {
      id: "action-2",
      org_id: "org-1",
      key: "instagram",
      label: "Instagram",
      enabled: true,
      points: 0,
      created_at: "2026-06-16T10:01:00.000Z",
    },
    {
      id: "action-3",
      org_id: "org-1",
      key: "facebook",
      label: "Facebook",
      enabled: false,
      points: 0,
      created_at: "2026-06-16T10:02:00.000Z",
    },
  ],
  spins: [
    { id: "spin-1", game_id: "game-1", player_id: "player-1" },
    { id: "spin-2", game_id: "game-1", player_id: "player-2" },
    { id: "spin-3", game_id: "game-1", player_id: "player-1" },
  ],
  players: [
    { id: "player-1", email: "alice@example.com", phone: null },
    { id: "player-2", email: null, phone: "0600000000" },
  ],
  wins: [
    { id: "win-1", spin_id: "spin-1", status: "won", prize_id: "prize-1" },
    { id: "win-2", spin_id: "spin-2", status: "redeemed", prize_id: "prize-2" },
    { id: "win-3", spin_id: "spin-3", status: "canceled", prize_id: null },
  ],
});

const sortByCreatedAt = <T extends { created_at: string }>(rows: T[], ascending = true): T[] =>
  [...rows].sort((left, right) =>
    ascending ? left.created_at.localeCompare(right.created_at) : right.created_at.localeCompare(left.created_at),
  );

function createMockClient(state: MockState) {
  const client = {
    from: vi.fn((table: string) => {
      if (table === "games") {
        return {
          select: vi.fn(() => {
            let game = state.game;
            return {
              eq: vi.fn((_column: string, value: string) => {
                game = state.game.id === value ? state.game : (null as any);
                return {
                  maybeSingle: vi.fn(async () => ({ data: game ?? null, error: null })),
                };
              }),
            };
          }),
          update: vi.fn((payload: Partial<MockState["game"]>) => ({
            eq: vi.fn(async (_column: string, value: string) => {
              if (state.game.id === value) {
                state.game = { ...state.game, ...payload };
              }
              return { data: null, error: null };
            }),
          })),
        };
      }

      if (table === "configs") {
        return {
          select: vi.fn(() => {
            let rows = [...state.configs];
            const chain: any = {
              eq: vi.fn((_column: string, value: string) => {
                rows = rows.filter((row) => row.data && state.game.id === value);
                return chain;
              }),
              is: vi.fn((column: string, value: unknown) => {
                if (column === "key" && value === null) {
                  rows = rows.filter((row) => (row as any).key == null);
                }
                return chain;
              }),
              order: vi.fn((column: "version" | "created_at", options?: { ascending?: boolean }) => {
                const ascending = options?.ascending ?? true;
                rows = [...rows].sort((left, right) => {
                  const leftValue = left[column];
                  const rightValue = right[column];
                  if (typeof leftValue === "number" && typeof rightValue === "number") {
                    return ascending ? leftValue - rightValue : rightValue - leftValue;
                  }
                  return ascending
                    ? String(leftValue).localeCompare(String(rightValue))
                    : String(rightValue).localeCompare(String(leftValue));
                });
                return chain;
              }),
              limit: vi.fn((count: number) => {
                rows = rows.slice(0, count);
                return {
                  maybeSingle: vi.fn(async () => ({ data: rows[0] ?? null, error: null })),
                };
              }),
            };
            return chain;
          }),
          insert: vi.fn((payload: { version: number; data: Record<string, unknown> }) => ({
            select: vi.fn(() => ({
              single: vi.fn(async () => {
                const row = {
                  id: `cfg-${state.configs.length + 1}`,
                  version: payload.version,
                  data: payload.data,
                  created_at: `2026-06-16T10:0${state.configs.length + 1}:00.000Z`,
                };
                state.configs = [row, ...state.configs];
                return { data: row, error: null };
              }),
            })),
          })),
        };
      }

      if (table === "prizes") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn((_column: string, value: string) => {
              // Tri chaîné façon SQL : position (NULL en premier), created_at, puis id.
              const sorted = () =>
                [...state.prizes.filter((row) => row.game_id === value)].sort(
                  (left, right) =>
                    (left.position ?? -1) - (right.position ?? -1) ||
                    left.created_at.localeCompare(right.created_at) ||
                    left.id.localeCompare(right.id),
                );
              const builder = {
                order: vi.fn(() => builder),
                then: (resolve: (result: { data: MockState["prizes"]; error: null }) => unknown) =>
                  resolve({ data: sorted(), error: null }),
              };
              return builder;
            }),
          })),
          delete: vi.fn(() => ({
            eq: vi.fn(async (_column: string, value: string) => {
              state.prizes = state.prizes.filter((row) => row.game_id !== value);
              return { data: null, error: null };
            }),
          })),
          insert: vi.fn(async (rows: Array<Record<string, unknown>>) => {
            // Insertion en lot : même created_at pour toutes les lignes, ids aléatoires (UUID).
            state.prizes = rows.map((row, index) => ({
              id: `prize-${(rows.length - index) * 7919}`,
              game_id: String(row.game_id),
              label: String(row.label),
              value: typeof row.value === "string" ? row.value : null,
              probability: typeof row.probability === "number" ? row.probability : null,
              quantity: typeof row.quantity === "number" ? row.quantity : null,
              is_active: row.is_active !== false,
              created_at: "2026-06-16T11:00:00.000Z",
              position: typeof row.position === "number" ? row.position : null,
            }));
            return { data: null, error: null };
          }),
        };
      }

      if (table === "actions") {
        return {
          select: vi.fn(() => {
            let rows = [...state.actions];
            const chain: any = {
              eq: vi.fn((column: string, value: unknown) => {
                rows = rows.filter((row) => row[column as "org_id" | "enabled"] === value);
                return chain;
              }),
              order: vi.fn(async () => ({
                data: sortByCreatedAt(rows),
                error: null,
              })),
            };
            return chain;
          }),
          upsert: vi.fn(async (rows: Array<Record<string, unknown>>) => {
            state.actions = rows.map((row, index) => ({
              id: `upserted-action-${index + 1}`,
              org_id: String(row.org_id),
              key: row.key as LoyaltyActionSource,
              label: String(row.label),
              enabled: Boolean(row.enabled),
              points: Number(row.points ?? 0),
              created_at: `2026-06-16T12:0${index}:00.000Z`,
            }));
            return { data: null, error: null };
          }),
        };
      }

      if (table === "spins") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(async (_column: string, value: string) => ({
              data: state.spins.filter((row) => row.game_id === value),
              error: null,
            })),
          })),
        };
      }

      if (table === "players") {
        return {
          select: vi.fn(() => ({
            in: vi.fn(async (_column: string, values: string[]) => ({
              data: state.players.filter((row) => values.includes(row.id)),
              error: null,
            })),
          })),
        };
      }

      if (table === "wins") {
        return {
          select: vi.fn(() => ({
            in: vi.fn(async (_column: string, values: string[]) => ({
              data: state.wins.filter((row) => values.includes(row.spin_id)),
              error: null,
            })),
          })),
        };
      }

      throw new Error(`unexpected table: ${table}`);
    }),
  };

  return client as any;
}

const snapshotFixture = (): AdminGameSnapshot => ({
  gameId: "game-1",
  orgId: "org-1",
  name: "Jeu DB",
  isActive: true,
  configId: "cfg-1",
  configVersion: 2,
  theme: { wheel: "#112233", segment: "#445566", lossSegment: "#f8fafc", page: "#778899", bulbs: "#ffca4f", outline: "#778899" },
  branding: { logoDataUrl: "data:image/png;base64,AAAA" },
  wheel: { lossProbabilityPct: 50 },
  prizes: [
    { id: "prize-1", name: "Boisson", category: "Autre", probability: 25, stockInitial: "-", stockUnlimited: true },
    { id: "prize-2", name: "Dessert", category: "Autre", probability: 15, stockInitial: "4", stockUnlimited: false },
  ],
  actions: [
    { id: "cfg-action-1", source: "google", target: "https://google.example/review" },
    { id: "cfg-action-2", source: "instagram", target: "https://instagram.example/revyu" },
  ],
  enabledActions: ["google", "instagram"],
  display: {
    subLabel: "Premier Berliner — Hauts de France",
    gameTitle: "JEU SUPABASE",
    gameSubtitle: "100% Gratuit — Tente ta chance !",
    btnInstagramText: "SUIVEZ-NOUS SUR INSTAGRAM",
    btnInstagramSub: "pour débloquer l'arrêt de la roue",
    btnStopText: "J'ARRÊTE LA ROUE",
    winTitle: "Félicitations !",
    winSub: "Montre cet écran à la caisse",
    winBtnText: "REJOUER",
    lossTitleText: "DOMMAGE !",
    lossBoxTitle: "RETENTE TA CHANCE !",
    lossBoxSub: "Laisse tes coordonnées pour un 2e spin 🎰",
    lossSubmitText: "RETENTER MA CHANCE 🎰",
    formLegal:
      "En cliquant sur « Retenter ma chance », j'accepte que mes informations soient collectées et utilisées pour m'envoyer mon lot par email. Je pourrai me désinscrire à tout moment.",
    bannerIcon: "🏆",
    bannerTitle: "#1 SPIN & WIN",
    bannerSubtitle: "Reviens chaque jour pour gagner",
  },
  performance: {
    plays: 3,
    contacts: 2,
    gainsDistributed: 2,
    giftsRedeemed: 1,
    follows: 0,
  },
});

describe("adminGame", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("lit le jeu sélectionné et hydrate le storage local", () => {
    const snapshot = snapshotFixture();
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, snapshot.gameId);

    expect(getSelectedGameId(window.localStorage)).toBe("game-1");

    syncSnapshotToLocalStorage(window.localStorage, snapshot);

    expect(window.localStorage.getItem(WHEEL_THEME_STORAGE_KEY)).toBe(JSON.stringify(snapshot.theme));
    expect(window.localStorage.getItem(WHEEL_BRANDING_STORAGE_KEY)).toBe(JSON.stringify(snapshot.branding));
    expect(window.localStorage.getItem(WHEEL_PRIZES_STORAGE_KEY)).toBe(
      JSON.stringify({ prizes: snapshot.prizes, lossProbabilityPct: snapshot.wheel.lossProbabilityPct }),
    );
    expect(window.localStorage.getItem("revyu.wheelActions.v1")).toBe(JSON.stringify(snapshot.actions));

    const storedGames = JSON.parse(window.localStorage.getItem(GAMES_STORAGE_KEY) ?? "[]") as Array<Record<string, unknown>>;
    expect(storedGames[0]?.id).toBe("game-1");
    expect((storedGames[0]?.config as Record<string, unknown>).actions).toEqual(snapshot.actions);
  });

  it("charge un snapshot complet depuis Supabase", async () => {
    const state = createState();
    const client = createMockClient(state);
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, "game-1");

    const snapshot = await loadSelectedGameSnapshot(client, window.localStorage);

    expect(snapshot).not.toBeNull();
    expect(snapshot?.name).toBe("Jeu DB");
    expect(snapshot?.theme).toEqual({
      wheel: "#112233",
      segment: "#445566",
      lossSegment: "#f8fafc",
      page: "#778899",
      bulbs: "#ffca4f",
      outline: "#3d5afe",
    });
    expect(snapshot?.branding.logoDataUrl).toBe("data:image/png;base64,AAAA");
    expect(snapshot?.wheel.lossProbabilityPct).toBe(10);
    expect(snapshot?.prizes.map((prize) => prize.name)).toEqual(["Boisson", "Dessert"]);
    expect(snapshot?.actions.map((action) => action.source)).toEqual(["google", "instagram"]);
    expect(snapshot?.enabledActions).toEqual(["google", "instagram"]);
    expect(snapshot?.performance).toEqual({
      plays: 3,
      contacts: 2,
      gainsDistributed: 2,
      giftsRedeemed: 1,
      follows: 0,
    });
  });

  it("utilise les cibles publiques par défaut quand seules les plateformes activées sont disponibles", async () => {
    const state = createState();
    state.configs = [
      {
        id: "cfg-1",
        version: 1,
        created_at: "2026-06-16T10:00:00.000Z",
        data: {
          theme: { wheel: "#112233", segment: "#445566" },
        },
      },
    ];
    state.actions = [
      {
        id: "action-1",
        org_id: "org-1",
        key: "google",
        label: "Avis Google",
        enabled: true,
        points: 0,
        created_at: "2026-06-16T10:00:00.000Z",
      },
      {
        id: "action-2",
        org_id: "org-1",
        key: "instagram",
        label: "Instagram",
        enabled: true,
        points: 0,
        created_at: "2026-06-16T10:01:00.000Z",
      },
      {
        id: "action-3",
        org_id: "org-1",
        key: "tiktok",
        label: "TikTok",
        enabled: true,
        points: 0,
        created_at: "2026-06-16T10:02:00.000Z",
      },
    ];
    const client = createMockClient(state);
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, "game-1");

    const snapshot = await loadSelectedGameSnapshot(client, window.localStorage);

    expect(snapshot?.actions).toEqual([
      {
        id: "enabled-google-1",
        source: "google",
        target: "https://www.google.com/maps/search/?api=1&query=Mon%20entreprise",
      },
      {
        id: "enabled-instagram-2",
        source: "instagram",
        target: "https://instagram.com/votre-compte",
      },
      {
        id: "enabled-tiktok-3",
        source: "tiktok",
        target: "https://tiktok.com/@votre-compte",
      },
    ]);
  });

  it("sauvegarde thème et branding en ajoutant une nouvelle version de config", async () => {
    const state = createState();
    const client = createMockClient(state);
    const snapshot = snapshotFixture();
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, "game-1");

    const saved = await saveThemeAndBranding(client, window.localStorage, snapshot, {
      theme: { wheel: "#000001", segment: "#000002", lossSegment: "#ffffff", page: "#000003", bulbs: "#ffca4f", outline: "#000003" },
      branding: { logoDataUrl: "data:image/png;base64,BBBB" },
      display: { gameTitle: "NOUVEAU TITRE" },
    });

    expect(saved?.configVersion).toBe(3);
    expect(saved?.theme).toEqual({
      wheel: "#000001",
      segment: "#000002",
      lossSegment: "#ffffff",
      page: "#000003",
      bulbs: "#ffca4f",
      outline: "#000003",
    });
    expect(saved?.branding.logoDataUrl).toBe("data:image/png;base64,BBBB");
    expect(saved?.display.gameTitle).toBe("NOUVEAU TITRE");
    expect(window.localStorage.getItem(WHEEL_THEME_STORAGE_KEY)).toBe(JSON.stringify(saved?.theme));
  });

  it("sauvegarde les actions configurées et les plateformes activées", async () => {
    const state = createState();
    const client = createMockClient(state);
    const snapshot = snapshotFixture();
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, "game-1");

    const saved = await saveActionsConfiguration(
      client,
      window.localStorage,
      snapshot,
      [{ id: "cfg-action-3", source: "facebook", target: "https://facebook.example/revyu" }],
      ["google", "facebook"],
    );

    expect(saved?.actions).toEqual([{ id: "cfg-action-3", source: "facebook", target: "https://facebook.example/revyu" }]);
    expect(saved?.enabledActions).toEqual(["google", "facebook"]);
    expect(state.actions.map((action) => `${action.key}:${action.enabled}`)).toEqual([
      "google:true",
      "instagram:false",
      "tiktok:false",
      "facebook:true",
      "tripadvisor:false",
    ]);
  });

  it("sauvegarde les gains en convertissant les probabilités et les stocks", async () => {
    const state = createState();
    const client = createMockClient(state);
    const snapshot = snapshotFixture();
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, "game-1");

    const saved = await savePrizesConfiguration(client, window.localStorage, snapshot, [
      { id: "tmp-1", name: "Burger", category: "Nourriture", probability: 40, stockInitial: "7", stockUnlimited: false },
      { id: "tmp-2", name: "Soda", category: "Boisson", probability: 60, stockInitial: "-", stockUnlimited: true },
    ]);

    expect(state.prizes).toHaveLength(2);
    expect(state.prizes[0]?.probability).toBe(0.4);
    expect(state.prizes[0]?.quantity).toBe(7);
    expect(state.prizes[1]?.probability).toBe(0.6);
    expect(state.prizes[1]?.quantity).toBeNull();
    expect(saved?.prizes.map((prize) => prize.name)).toEqual(["Burger", "Soda"]);
  });

  it("conserve l'ordre des gains après sauvegarde puis rechargement", async () => {
    const state = createState();
    const client = createMockClient(state);
    const snapshot = snapshotFixture();
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, "game-1");

    await savePrizesConfiguration(client, window.localStorage, snapshot, [
      { id: "tmp-1", name: "Burger", category: "Nourriture", probability: 20, stockInitial: "-", stockUnlimited: true },
      { id: "tmp-2", name: "Soda", category: "Boisson", probability: 30, stockInitial: "-", stockUnlimited: true },
      { id: "tmp-3", name: "Café", category: "Boisson", probability: 50, stockInitial: "-", stockUnlimited: true },
    ]);

    expect(state.prizes.map((prize) => prize.position)).toEqual([0, 1, 2]);
    const reloaded = await loadSelectedGameSnapshot(client, window.localStorage);
    expect(reloaded?.prizes.map((prize) => prize.name)).toEqual(["Burger", "Soda", "Café"]);
  });

  it("met à jour les métadonnées du jeu et construit le lien /play", async () => {
    const state = createState();
    const client = createMockClient(state);
    const snapshot = snapshotFixture();
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, "game-1");
    vi.stubEnv("VITE_SUPABASE_URL", "https://demo.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "demo-anon");

    const saved = await saveGameBasics(client, window.localStorage, snapshot, { name: "Jeu Renommé", isActive: false });

    expect(saved?.name).toBe("Jeu Renommé");
    expect(saved?.isActive).toBe(false);
    expect(buildSnapshotPlayLink(saved as AdminGameSnapshot)).toContain("/play?");
    expect(buildSnapshotPlayLink(saved as AdminGameSnapshot)).toContain("gameId=game-1");
  });
});
