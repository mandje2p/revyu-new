import { describe, expect, it, vi } from "vitest";
import { clearGamesStorage, ensureDefaultGameForOrg, seedGamesStorage } from "./gamesBootstrap";

type MockQueryResult<T> = { data: T | null; error: unknown | null };

describe("ensureDefaultGameForOrg", () => {
  it("retourne null si orgId est vide", async () => {
    const client = {
      rpc: vi.fn(),
      from: vi.fn(),
    } as any;

    const gameId = await ensureDefaultGameForOrg(client, "   ");
    expect(gameId).toBe(null);
    expect(client.rpc).not.toHaveBeenCalled();
    expect(client.from).not.toHaveBeenCalled();
  });

  it("appelle la RPC Supabase et retourne le jeu par défaut", async () => {
    const client = {
      rpc: vi.fn(async () => ({ data: "game-existing", error: null })),
      from: vi.fn(),
    } as any;

    const gameId = await ensureDefaultGameForOrg(client, "org-1");
    expect(gameId).toBe("game-existing");
    expect(client.rpc).toHaveBeenCalledWith("ensure_default_game", {
      p_org_id: "org-1",
      p_name: "Mon jeu",
    });
    expect(client.from).not.toHaveBeenCalled();
  });

  it("retombe sur la stratégie legacy si la RPC n'est pas encore déployée", async () => {
    const maybeSingle = vi.fn(async (): Promise<MockQueryResult<{ id: string }>> => ({
      data: null,
      error: null,
    }));

    const single = vi.fn(async (): Promise<MockQueryResult<{ id: string }>> => ({
      data: { id: "game-created" },
      error: null,
    }));

    const client = {
      rpc: vi.fn(async () => ({
        data: null,
        error: { code: "PGRST202", message: "Could not find the function public.ensure_default_game" },
      })),
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            order: vi.fn(() => ({
              limit: vi.fn(() => ({
                maybeSingle,
              })),
            })),
          })),
        })),
        insert: vi.fn(() => ({
          select: vi.fn(() => ({
            single,
          })),
        })),
      })),
    } as any;

    const gameId = await ensureDefaultGameForOrg(client, "org-1");
    expect(gameId).toBe("game-created");
    expect(client.rpc).toHaveBeenCalledOnce();
  });

  it("retombe sur le jeu existant en legacy si la RPC manque mais qu'un jeu est déjà présent", async () => {
    const maybeSingle = vi.fn(async (): Promise<MockQueryResult<{ id: string }>> => ({
      data: { id: "game-legacy" },
      error: null,
    }));

    const insert = vi.fn();
    const client = {
      rpc: vi.fn(async () => ({
        data: null,
        error: { hint: "ensure_default_game" },
      })),
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            order: vi.fn(() => ({
              limit: vi.fn(() => ({
                maybeSingle,
              })),
            })),
          })),
        })),
        insert,
      })),
    } as any;

    const gameId = await ensureDefaultGameForOrg(client, "org-1");
    expect(gameId).toBe("game-legacy");
    expect(insert).not.toHaveBeenCalled();
  });

  it("retourne null si la RPC échoue pour une autre raison (403/RLS)", async () => {
    const client = {
      rpc: vi.fn(async () => ({
        data: null,
        error: { code: "42501", message: "new row violates row-level security policy for table games" },
      })),
      from: vi.fn(),
    } as any;

    const gameId = await ensureDefaultGameForOrg(client, "org-1");
    expect(gameId).toBe(null);
    expect(client.from).not.toHaveBeenCalled();
  });
});

describe("seedGamesStorage", () => {
  const makeStorage = () => {
    const map = new Map<string, string>();
    const setItem = vi.fn((k: string, v: string) => void map.set(k, v));
    const getItem = vi.fn((k: string) => map.get(k) ?? null);
    const storage = {
      getItem,
      setItem,
      removeItem: vi.fn((k: string) => void map.delete(k)),
      clear: vi.fn(() => void map.clear()),
      key: vi.fn(() => null),
      length: 0,
    } as unknown as Storage;
    return { storage, map, setItem, getItem };
  };

  it("écrit revyu.games.v1 + revyu.games.selectedId si rien n'est présent", () => {
    const { storage, map } = makeStorage();
    seedGamesStorage(storage, "550e8400-e29b-41d4-a716-446655440000");

    expect(map.get("revyu.games.selectedId")).toBe("550e8400-e29b-41d4-a716-446655440000");
    expect(JSON.parse(map.get("revyu.games.v1") ?? "[]")).toEqual([
      { id: "550e8400-e29b-41d4-a716-446655440000", config: {} },
    ]);
  });

  it("n'écrase pas une sélection existante cohérente", () => {
    const { storage, setItem } = makeStorage();
    storage.setItem("revyu.games.v1", JSON.stringify([{ id: "game-1", config: { a: 1 } }]));
    storage.setItem("revyu.games.selectedId", "game-1");
    setItem.mockClear();

    seedGamesStorage(storage, "game-2");
    expect(setItem).not.toHaveBeenCalled();
  });

  it("force la sélection quand l'organisation change pour éviter un selectedGameId stale entre comptes", () => {
    const { storage, map } = makeStorage();
    storage.setItem("revyu.currentOrgId", "org-1");
    storage.setItem("revyu.games.v1", JSON.stringify([{ id: "game-1", orgId: "org-1", config: { a: 1 } }]));
    storage.setItem("revyu.games.selectedId", "game-1");

    seedGamesStorage(storage, "game-2", { orgId: "org-2", forceSelectedId: true });

    expect(map.get("revyu.currentOrgId")).toBe("org-2");
    expect(map.get("revyu.games.selectedId")).toBe("game-2");
    expect(JSON.parse(map.get("revyu.games.v1") ?? "[]")).toEqual([
      { id: "game-2", orgId: "org-2", config: {} },
    ]);
  });

  it("corrige une sélection absente (ou incohérente) en pointant sur l'UUID DB", () => {
    const { storage, map } = makeStorage();
    storage.setItem("revyu.games.v1", JSON.stringify([{ id: "legacy-game" }]));
    storage.setItem("revyu.games.selectedId", "missing-from-list");

    seedGamesStorage(storage, "db-game");
    expect(map.get("revyu.games.selectedId")).toBe("db-game");

    const games = JSON.parse(map.get("revyu.games.v1") ?? "[]") as any[];
    expect(games.some((g) => g.id === "legacy-game")).toBe(true);
    expect(games.some((g) => g.id === "db-game")).toBe(true);
  });

  it("ignore un gameId vide", () => {
    const { storage, setItem } = makeStorage();
    seedGamesStorage(storage, "   ");
    expect(setItem).not.toHaveBeenCalled();
  });

  it("supprime les clés de bootstrap quand clearGamesStorage est appelé", () => {
    const { storage, map } = makeStorage();
    storage.setItem("revyu.currentOrgId", "org-1");
    storage.setItem("revyu.games.v1", JSON.stringify([{ id: "game-1" }]));
    storage.setItem("revyu.games.selectedId", "game-1");

    clearGamesStorage(storage);

    expect(map.has("revyu.currentOrgId")).toBe(false);
    expect(map.has("revyu.games.v1")).toBe(false);
    expect(map.has("revyu.games.selectedId")).toBe(false);
  });
});
