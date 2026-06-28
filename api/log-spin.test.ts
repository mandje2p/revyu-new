import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler from "./log-spin.js";

type MockResponse = {
  statusCode: number;
  headers: Record<string, string>;
  body: unknown;
};

function createMockRes(): {
  res: {
    setHeader(name: string, value: string): void;
    status(code: number): { json(body: unknown): void; end(body?: string): void };
    json(body: unknown): void;
    end(body?: string): void;
  };
  state: MockResponse;
} {
  const state: MockResponse = { statusCode: 200, headers: {}, body: null };
  const res = {
    setHeader(name: string, value: string) {
      state.headers[name] = value;
    },
    status(code: number) {
      state.statusCode = code;
      return {
        json(body: unknown) {
          state.body = body;
        },
        end(body?: string) {
          state.body = body ?? null;
        },
      };
    },
    json(body: unknown) {
      state.body = body;
    },
    end(body?: string) {
      state.body = body ?? null;
    },
  };

  return { res, state };
}

describe("api/log-spin", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://test.supabase.co");
    vi.stubEnv("SERVICE_ROLE_KEY", "srv_test");
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it("valide les champs requis", async () => {
    const { res, state } = createMockRes();

    await handler({ method: "POST", body: { externalId: "ex-1" } }, res);

    expect(state.statusCode).toBe(400);
    expect(state.body).toEqual({ error: "gameId is required" });
  });

  it("proxifie le RPC log_public_spin et renvoie le payload public attendu", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        game_id: "game-1",
        org_id: "org-1",
        player_id: "player-1",
        spin_id: "spin-1",
        win_id: "win-1",
        is_win: true,
        prize_id: "prize-1",
        prize_label: "BOISSON",
      }),
    });

    const { res, state } = createMockRes();
    await handler(
      {
        method: "POST",
        body: {
          gameId: "game-1",
          externalId: "ext-1",
          spin: { serverSelect: true },
        },
      },
      res,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "https://test.supabase.co/rest/v1/rpc/log_public_spin",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          apikey: "srv_test",
          Authorization: "Bearer srv_test",
          Accept: "application/vnd.pgrst.object+json",
        }),
      }),
    );
    expect(state.statusCode).toBe(200);
    expect(state.body).toEqual({
      ok: true,
      gameId: "game-1",
      orgId: "org-1",
      playerId: "player-1",
      spinId: "spin-1",
      winId: "win-1",
      spinResult: {
        win: true,
        prizeId: "prize-1",
        prizeLabel: "BOISSON",
      },
    });
  });
});
