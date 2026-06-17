import { beforeEach, describe, expect, it, vi } from "vitest";

import handler from "./google-places-search";

type MockResponse = {
  statusCode: number;
  jsonBody: unknown;
  ended: boolean;
  headers: Record<string, string>;
  setHeader: (name: string, value: string) => void;
  status: (code: number) => MockResponse;
  json: (body: unknown) => void;
  end: (body?: string) => void;
};

function createMockResponse(): MockResponse {
  return {
    statusCode: 200,
    jsonBody: null,
    ended: false,
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.jsonBody = body;
    },
    end() {
      this.ended = true;
    },
  };
}

describe("google-places-search API", () => {
  const envSnapshot = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...envSnapshot };
    delete process.env.GOOGLE_PLACES_API_KEY;
  });

  it("refuse une méthode autre que POST/OPTIONS (cas d'erreur)", async () => {
    process.env.GOOGLE_PLACES_API_KEY = "key_123";
    const res = createMockResponse();

    await handler({ method: "GET", headers: {} }, res);

    expect(res.statusCode).toBe(405);
    expect(res.jsonBody).toEqual({ error: "Method not allowed" });
  });

  it("retourne 500 si la clé API est absente (cas d'erreur)", async () => {
    const res = createMockResponse();
    await handler({ method: "POST", headers: {}, body: { query: "revyu" } }, res);

    expect(res.statusCode).toBe(500);
    expect(res.jsonBody).toEqual({ error: "Missing GOOGLE_PLACES_API_KEY" });
  });

  it("retourne 400 si la query est absente (cas d'erreur)", async () => {
    process.env.GOOGLE_PLACES_API_KEY = "key_123";
    const res = createMockResponse();

    await handler({ method: "POST", headers: {}, body: {} }, res);

    expect(res.statusCode).toBe(400);
    expect(res.jsonBody).toEqual({ error: "Missing query" });
  });

  it("retourne une liste normalisée via places:searchText (cas nominal)", async () => {
    process.env.GOOGLE_PLACES_API_KEY = "key_123";

    const fetchMock = vi.fn(async (url: string, init: any) => {
      expect(url).toBe("https://places.googleapis.com/v1/places:searchText");
      expect(init.method).toBe("POST");
      expect(init.headers["X-Goog-Api-Key"]).toBe("key_123");
      expect(init.headers["X-Goog-FieldMask"]).toContain("places.id");

      return {
        ok: true,
        status: 200,
        json: vi.fn().mockResolvedValue({
          places: [
            { id: "place_1", displayName: { text: "Revyu Café" }, formattedAddress: "1 Rue de Paris, 75001 Paris" },
            { id: "place_2", displayName: { text: "Revyu Bar" }, formattedAddress: "" },
          ],
        }),
      };
    });

    vi.stubGlobal("fetch", fetchMock as any);

    const res = createMockResponse();
    await handler({ method: "POST", headers: {}, body: { query: "revyu" } }, res);

    expect(res.statusCode).toBe(200);
    expect(res.jsonBody).toEqual([
      { placeId: "place_1", name: "Revyu Café", address: "1 Rue de Paris, 75001 Paris" },
      { placeId: "place_2", name: "Revyu Bar", address: null },
    ]);
  });
});

