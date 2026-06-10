import { describe, expect, it } from "vitest";

import { buildPlayLink, getGameIdFromStorage } from "./playLink";

describe("playLink", () => {
  it("buildPlayLink construit une URL /play avec les query params encodés", () => {
    const url = buildPlayLink({
      origin: "https://example.com",
      gameId: "550e8400-e29b-41d4-a716-446655440000",
      sbUrl: "https://test.supabase.co",
      sbAnonKey: "anon-key",
    });

    expect(url).toBe(
      "https://example.com/play?gameId=550e8400-e29b-41d4-a716-446655440000&sbUrl=https%3A%2F%2Ftest.supabase.co&sbAnonKey=anon-key",
    );
  });

  it("buildPlayLink omet les paramètres vides", () => {
    const url = buildPlayLink({ origin: "https://example.com", gameId: null, sbUrl: "", sbAnonKey: undefined });
    expect(url).toBe("https://example.com/play");
  });

  it("getGameIdFromStorage retourne le selectedId s'il existe", () => {
    const storage = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => void storage.set(k, v),
      removeItem: (k: string) => void storage.delete(k),
      clear: () => void storage.clear(),
      key: () => null,
      length: 0,
    } as unknown as Storage;

    fakeStorage.setItem("revyu.games.selectedId", "game-123");
    expect(getGameIdFromStorage(fakeStorage)).toBe("game-123");
  });

  it("getGameIdFromStorage fallback sur le premier jeu de revyu.games.v1", () => {
    const storage = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => void storage.set(k, v),
      removeItem: (k: string) => void storage.delete(k),
      clear: () => void storage.clear(),
      key: () => null,
      length: 0,
    } as unknown as Storage;

    fakeStorage.setItem(
      "revyu.games.v1",
      JSON.stringify([{ id: "first" }, { id: "second" }]),
    );

    expect(getGameIdFromStorage(fakeStorage)).toBe("first");
  });
});

