import { beforeEach, describe, expect, it, vi } from "vitest";

import handler, { parseBearerToken } from "./google-business-sync";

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

describe("google-business-sync API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("parseBearerToken extrait un token Bearer (cas nominal + erreur)", () => {
    expect(parseBearerToken({ authorization: "Bearer tok_123" })).toBe("tok_123");
    expect(parseBearerToken({ Authorization: "Bearer tok_456" })).toBe("tok_456");
    expect(parseBearerToken({ authorization: "tok_123" })).toBeNull();
    expect(parseBearerToken({})).toBeNull();
  });

  it("refuse une méthode autre que POST (cas d'erreur)", async () => {
    const res = createMockResponse();
    await handler({ method: "GET", headers: {} }, res);

    expect(res.statusCode).toBe(405);
    expect(res.headers.Allow).toBe("POST");
    expect(res.jsonBody).toEqual({ error: "Method not allowed" });
  });

  it("retourne 401 si le token Google est absent (cas d'erreur)", async () => {
    const res = createMockResponse();
    await handler({ method: "POST", headers: {} }, res);

    expect(res.statusCode).toBe(401);
    expect(res.jsonBody).toEqual({ error: "Missing Google access token" });
  });

  it("récupère la note et les avis via les APIs Google (cas nominal)", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("mybusinessaccountmanagement.googleapis.com")) {
        return { ok: true, status: 200, json: vi.fn().mockResolvedValue({ accounts: [{ name: "accounts/1" }] }) };
      }
      if (url.includes("mybusinessbusinessinformation.googleapis.com")) {
        return {
          ok: true,
          status: 200,
          json: vi.fn().mockResolvedValue({
            locations: [
              {
                name: "accounts/1/locations/2",
                metadata: { averageRating: 4.6, totalReviewCount: 10 },
              },
            ],
          }),
        };
      }
      if (url.includes("mybusiness.googleapis.com")) {
        return {
          ok: true,
          status: 200,
          json: vi.fn().mockResolvedValue({
            reviews: [
              {
                reviewId: "rev-1",
                reviewer: { displayName: "Marie" },
                starRating: "FIVE",
                comment: "Top",
                createTime: "2026-06-16T10:00:00.000Z",
              },
            ],
          }),
        };
      }
      return { ok: false, status: 404, json: vi.fn().mockResolvedValue({}) };
    });

    vi.stubGlobal("fetch", fetchMock as any);

    const res = createMockResponse();
    await handler({ method: "POST", headers: { authorization: "Bearer tok_google" } }, res);

    expect(res.statusCode).toBe(200);
    expect(res.jsonBody).toEqual({
      averageRating: 4.6,
      totalReviewCount: 10,
      locationName: "accounts/1/locations/2",
      reviews: [
        {
          id: "rev-1",
          author: "Marie",
          rating: 5,
          comment: "Top",
          createdAt: "2026-06-16T10:00:00.000Z",
        },
      ],
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://mybusinessaccountmanagement.googleapis.com/v1/accounts",
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer tok_google" }),
      }),
    );
  });
});

