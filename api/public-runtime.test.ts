import { beforeEach, describe, expect, it, vi } from "vitest";

import handler from "./public-runtime";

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

describe("public-runtime API", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  it("retourne la runtime publique Supabase pour la roue", async () => {
    vi.stubEnv("SUPABASE_URL", "https://demo.supabase.co");
    vi.stubEnv("SUPABASE_ANON_KEY", "anon-public-key");

    const res = createMockResponse();
    await handler({ method: "GET" }, res);

    expect(res.statusCode).toBe(200);
    expect(res.jsonBody).toEqual({
      ok: true,
      url: "https://demo.supabase.co",
      anonKey: "anon-public-key",
    });
    expect(res.headers["Cache-Control"]).toBe("public, max-age=300, s-maxage=300");
  });

  it("retourne 500 si la runtime publique Supabase est absente", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_ANON_KEY", "");

    const res = createMockResponse();
    await handler({ method: "GET" }, res);

    expect(res.statusCode).toBe(500);
    expect(res.jsonBody).toEqual({ error: "Missing public Supabase runtime" });
  });
});
