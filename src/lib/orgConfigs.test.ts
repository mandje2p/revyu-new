import { describe, expect, it, vi } from "vitest";

import {
  GOOGLE_PLACE_ID_CONFIG_KEY,
  ORG_CONFIGS_CONFIG_KEY,
  buildGooglePlacePageUrl,
  buildGoogleReviewUrl,
  getDefaultActionTarget,
  loadGooglePlaceIdForOrg,
  loadOrgBusinessConfigsForOrg,
  saveGooglePlaceIdForOrg,
  saveOrgBusinessConfigsForOrg,
} from "./orgConfigs";

type ConfigStateRow = {
  id: string;
  org_id: string;
  game_id: string;
  key: string | null;
  version: number;
  data: Record<string, unknown> | null;
  created_at: string;
};

function createMockClient(state: { configs: ConfigStateRow[]; inserted: Array<Record<string, unknown>> }) {
  return {
    from: vi.fn((table: string) => {
      if (table !== "configs") throw new Error(`unexpected table: ${table}`);

      return {
        select: vi.fn(() => {
          let rows = [...state.configs];
          const chain: any = {
            eq: vi.fn((column: string, value: string) => {
              rows = rows.filter((row) => String((row as any)[column]) === value);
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
            maybeSingle: vi.fn(async () => ({ data: rows[0] ?? null, error: null })),
          };
          return chain;
        }),
        insert: vi.fn(async (payload: Record<string, unknown>) => {
          state.inserted.push(payload);
          return { data: null, error: null };
        }),
      };
    }),
  } as any;
}

describe("orgConfigs", () => {
  it("charge les informations business pour un org (cas nominal)", async () => {
    const state = {
      inserted: [],
      configs: [
        {
          id: "cfg-1",
          org_id: "org-1",
          game_id: "game-1",
          key: ORG_CONFIGS_CONFIG_KEY,
          version: 1,
          data: {
            name: "Revyu",
            address: "Paris",
            phone: "+33",
            defaultLanguage: "fr",
            placeId: "ChIJ123",
            reviewUrl: "https://google.example/review",
            instagramUrl: "https://instagram.com/revyu",
            facebookUrl: null,
            tiktokUrl: null,
            tripadvisorUrl: null,
          },
          created_at: "2026-06-17T08:00:00.000Z",
        },
      ],
    };
    const client = createMockClient(state);

    await expect(loadOrgBusinessConfigsForOrg(client, "org-1")).resolves.toEqual({
      name: "Revyu",
      address: "Paris",
      phone: "+33",
      defaultLanguage: "fr",
      placeId: "ChIJ123",
      reviewUrl: "https://google.example/review",
      instagramUrl: "https://instagram.com/revyu",
      facebookUrl: null,
      tiktokUrl: null,
      tripadvisorUrl: null,
    });
  });

  it("charge le Google Place ID pour un org (cas nominal)", async () => {
    const state = {
      inserted: [],
      configs: [
        {
          id: "cfg-1",
          org_id: "org-1",
          game_id: "game-1",
          key: GOOGLE_PLACE_ID_CONFIG_KEY,
          version: 2,
          data: { placeId: "ChIJ123" },
          created_at: "2026-06-17T08:00:00.000Z",
        },
      ],
    };
    const client = createMockClient(state);

    await expect(loadGooglePlaceIdForOrg(client, "org-1")).resolves.toBe("ChIJ123");
  });

  it("retourne null si la config est absente ou vide (cas d'erreur)", async () => {
    const state = {
      inserted: [],
      configs: [
        {
          id: "cfg-1",
          org_id: "org-1",
          game_id: "game-1",
          key: GOOGLE_PLACE_ID_CONFIG_KEY,
          version: 1,
          data: { placeId: "   " },
          created_at: "2026-06-17T08:00:00.000Z",
        },
      ],
    };
    const client = createMockClient(state);

    await expect(loadGooglePlaceIdForOrg(client, "org-1")).resolves.toBeNull();
    await expect(loadGooglePlaceIdForOrg(client, "org-404")).resolves.toBeNull();
  });

  it("sauvegarde le Google Place ID en créant une nouvelle version (cas nominal)", async () => {
    const state = {
      inserted: [],
      configs: [
        {
          id: "cfg-1",
          org_id: "org-1",
          game_id: "game-1",
          key: GOOGLE_PLACE_ID_CONFIG_KEY,
          version: 3,
          data: { placeId: "ChIJold" },
          created_at: "2026-06-17T08:00:00.000Z",
        },
      ],
    };
    const client = createMockClient(state);

    await expect(
      saveGooglePlaceIdForOrg(client, { orgId: "org-1", gameId: "game-1", placeId: "  ChIJnew  " }),
    ).resolves.toBe(true);

    expect(state.inserted).toEqual([
      {
        org_id: "org-1",
        game_id: "game-1",
        key: ORG_CONFIGS_CONFIG_KEY,
        version: 1,
        data: {
          name: null,
          address: null,
          phone: null,
          defaultLanguage: null,
          placeId: "ChIJnew",
          reviewUrl: null,
          instagramUrl: null,
          facebookUrl: null,
          tiktokUrl: null,
          tripadvisorUrl: null,
        },
      },
      {
        org_id: "org-1",
        game_id: "game-1",
        key: GOOGLE_PLACE_ID_CONFIG_KEY,
        version: 4,
        data: { placeId: "ChIJnew" },
      },
    ]);
  });

  it("permet de sauvegarder un placeId vide (suppression logique)", async () => {
    const state = { inserted: [], configs: [] as ConfigStateRow[] };
    const client = createMockClient(state);

    await expect(saveGooglePlaceIdForOrg(client, { orgId: "org-1", gameId: "game-1", placeId: "" })).resolves.toBe(true);

    expect(state.inserted).toEqual([
      expect.objectContaining({
        key: ORG_CONFIGS_CONFIG_KEY,
        version: 1,
            data: expect.objectContaining({
              placeId: null,
              reviewUrl: null,
              instagramUrl: null,
              facebookUrl: null,
              tiktokUrl: null,
              tripadvisorUrl: null,
            }),
      }),
      expect.objectContaining({
        key: GOOGLE_PLACE_ID_CONFIG_KEY,
        version: 1,
        data: { placeId: null },
      }),
    ]);
  });

  it("sauvegarde des infos business en créant une nouvelle version (cas nominal)", async () => {
    const state = {
      inserted: [],
      configs: [
        {
          id: "cfg-1",
          org_id: "org-1",
          game_id: "game-1",
          key: ORG_CONFIGS_CONFIG_KEY,
          version: 2,
          data: {
            name: "Old",
            address: "Old",
            phone: "Old",
            defaultLanguage: "fr",
            placeId: null,
            reviewUrl: null,
            instagramUrl: null,
            facebookUrl: null,
            tiktokUrl: null,
            tripadvisorUrl: null,
          },
          created_at: "2026-06-17T08:00:00.000Z",
        },
      ],
    };
    const client = createMockClient(state);

    await expect(
      saveOrgBusinessConfigsForOrg(client, {
        orgId: "org-1",
        gameId: "game-1",
        configs: { name: "  New Name  ", defaultLanguage: "en", instagramUrl: " https://instagram.com/revyu " },
      }),
    ).resolves.toBe(true);

    expect(state.inserted).toEqual([
      {
        org_id: "org-1",
        game_id: "game-1",
        key: ORG_CONFIGS_CONFIG_KEY,
        version: 3,
        data: {
          name: "New Name",
          address: "Old",
          phone: "Old",
          defaultLanguage: "en",
          placeId: null,
          reviewUrl: null,
          instagramUrl: "https://instagram.com/revyu",
          facebookUrl: null,
          tiktokUrl: null,
          tripadvisorUrl: null,
        },
      },
    ]);
  });

  it("construit les URLs Google attendues et réutilise les URLs business dans les actions", () => {
    expect(buildGoogleReviewUrl("ChIJ123")).toBe("https://search.google.com/local/writereview?placeid=ChIJ123");
    expect(buildGooglePlacePageUrl("ChIJ123")).toBe("https://www.google.com/maps/search/?api=1&query=Google&query_place_id=ChIJ123");
    expect(
      getDefaultActionTarget("google", {
        name: null,
        address: null,
        phone: null,
        defaultLanguage: null,
        placeId: "ChIJ123",
        reviewUrl: null,
        instagramUrl: "https://instagram.com/revyu",
        facebookUrl: null,
        tiktokUrl: null,
        tripadvisorUrl: null,
      }),
    ).toBe("https://www.google.com/maps/search/?api=1&query=Google&query_place_id=ChIJ123");
    expect(
      getDefaultActionTarget("instagram", {
        name: null,
        address: null,
        phone: null,
        defaultLanguage: null,
        placeId: null,
        reviewUrl: null,
        instagramUrl: "https://instagram.com/revyu",
        facebookUrl: null,
        tiktokUrl: null,
        tripadvisorUrl: null,
      }),
    ).toBe("https://instagram.com/revyu");
    expect(
      getDefaultActionTarget("tiktok", {
        name: null,
        address: null,
        phone: null,
        defaultLanguage: null,
        placeId: null,
        reviewUrl: null,
        instagramUrl: null,
        facebookUrl: null,
        tiktokUrl: "https://tiktok.com/@revyu",
        tripadvisorUrl: null,
      }),
    ).toBe("https://tiktok.com/@revyu");
  });
});
