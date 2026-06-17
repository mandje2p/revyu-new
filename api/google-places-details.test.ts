import { beforeEach, describe, expect, it, vi } from "vitest";

import handler from "./google-places-details";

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

describe("google-places-details API", () => {
  const envSnapshot = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...envSnapshot };
    delete process.env.GOOGLE_PLACES_API_KEY;
    delete process.env.GOOGLE_PLACES_PLACE_ID;
  });

  it("refuse une méthode autre que POST/OPTIONS (cas d'erreur)", async () => {
    process.env.GOOGLE_PLACES_API_KEY = "key_123";
    process.env.GOOGLE_PLACES_PLACE_ID = "place_123";

    const res = createMockResponse();
    await handler({ method: "GET", headers: {} }, res);

    expect(res.statusCode).toBe(405);
    expect(res.jsonBody).toEqual({ error: "Method not allowed" });
  });

  it("retourne 500 si la clé API est absente (cas d'erreur)", async () => {
    const res = createMockResponse();
    await handler({ method: "POST", headers: {}, body: {} }, res);

    expect(res.statusCode).toBe(500);
    expect(res.jsonBody).toEqual({ error: "Missing GOOGLE_PLACES_API_KEY" });
  });

  it("retourne 400 si le placeId est absent (cas d'erreur)", async () => {
    process.env.GOOGLE_PLACES_API_KEY = "key_123";

    const res = createMockResponse();
    await handler({ method: "POST", headers: {}, body: {} }, res);

    expect(res.statusCode).toBe(400);
    expect(res.jsonBody).toEqual({ error: "Missing placeId (body.placeId or GOOGLE_PLACES_PLACE_ID)" });
  });

  it("récupère la note et les avis via Google Places Details (cas nominal)", async () => {
    process.env.GOOGLE_PLACES_API_KEY = "key_123";

    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toContain("maps.googleapis.com/maps/api/place/details/json");
      expect(url).toContain("place_id=place_123");
      expect(url).toContain("key=key_123");
      return {
        ok: true,
        status: 200,
        json: vi.fn().mockResolvedValue({
          status: "OK",
          result: {
            place_id: "place_123",
            name: "Revyu Café",
            url: "https://maps.google.com/?cid=123",
            rating: 4.6,
            user_ratings_total: 12,
            reviews: [
              {
                author_name: "Marie",
                rating: 5,
                text: "Top",
                time: 1718620000,
              },
            ],
          },
        }),
      };
    });

    vi.stubGlobal("fetch", fetchMock as any);

    const res = createMockResponse();
    await handler({ method: "POST", headers: {}, body: { placeId: "place_123" } }, res);

    expect(res.statusCode).toBe(200);
    expect(res.jsonBody).toEqual({
      averageRating: 4.6,
      totalReviewCount: 12,
      placeId: "place_123",
      placeName: "Revyu Café",
      url: "https://maps.google.com/?cid=123",
      reviews: [
        {
          id: "place_123:1718620000:Marie",
          author: "Marie",
          rating: 5,
          comment: "Top",
          createdAt: new Date(1718620000 * 1000).toISOString(),
        },
      ],
    });
  });
});

