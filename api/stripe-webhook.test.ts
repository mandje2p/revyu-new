import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./_shared/stripeBilling", () => ({
  syncStripeWebhookEvent: vi.fn(),
}));

import handler, { handleStripeWebhookEvent } from "./stripe-webhook";
import { readRawRequestBody, verifyStripeWebhookSignature } from "./_shared/stripeWebhook";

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

type StreamRequest = {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  rawBody?: unknown;
  [Symbol.asyncIterator]?: () => AsyncIterableIterator<string | Buffer>;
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

function createSignature(payload: string, secret: string, timestamp = Math.floor(Date.now() / 1000)): string {
  const signature = crypto.createHmac("sha256", secret).update(`${timestamp}.${payload}`, "utf8").digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

function createAsyncIterableRequest(
  payload: string,
  overrides?: Partial<StreamRequest>,
): StreamRequest & Required<Pick<StreamRequest, typeof Symbol.asyncIterator>> {
  return {
    method: "POST",
    headers: {},
    ...overrides,
    async *[Symbol.asyncIterator]() {
      yield Buffer.from(payload, "utf8");
    },
  };
}

describe("stripe webhook helpers", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  it("lit le corps brut depuis un flux Vercel/Node (cas nominal)", async () => {
    const rawBody = await readRawRequestBody(
      createAsyncIterableRequest('{"id":"evt_1","type":"checkout.session.completed","data":{"object":{"id":"cs_1"}}}'),
    );

    expect(rawBody).toBe('{"id":"evt_1","type":"checkout.session.completed","data":{"object":{"id":"cs_1"}}}');
  });

  it("échoue quand le flux brut remonte une erreur (cas d'erreur)", async () => {
    const request = {
      method: "POST",
      headers: {},
      on(event: "data" | "end" | "error", listener: (...args: unknown[]) => void) {
        if (event === "error") {
          listener(new Error("stream failure"));
        }
      },
    };

    await expect(readRawRequestBody(request)).rejects.toThrow("stream failure");
  });

  it("valide une signature Stripe correcte et parse l'événement (cas nominal)", () => {
    const nowMs = Date.parse("2026-06-25T12:00:00.000Z");
    const timestamp = Math.floor(nowMs / 1000);
    const payload = '{"id":"evt_1","type":"invoice.payment_succeeded","livemode":false,"data":{"object":{"id":"in_1"}}}';
    const signature = createSignature(payload, "whsec_test", timestamp);

    const event = verifyStripeWebhookSignature(payload, signature, "whsec_test", {
      nowMs,
      toleranceSeconds: 300,
    });

    expect(event).toEqual(
      expect.objectContaining({
        id: "evt_1",
        type: "invoice.payment_succeeded",
      }),
    );
  });

  it("rejette une signature Stripe invalide (cas d'erreur)", () => {
    const payload = '{"id":"evt_1","type":"invoice.payment_failed","data":{"object":{"id":"in_1"}}}';

    expect(() => verifyStripeWebhookSignature(payload, "t=1719316800,v1=invalid", "whsec_test")).toThrow(
      /Invalid Stripe signature header|timestamp is outside the tolerance window|Invalid Stripe signature/,
    );
  });

  it("reconnaît les événements billing supportés (cas nominal)", () => {
    const result = handleStripeWebhookEvent({
      id: "evt_1",
      type: "customer.subscription.updated",
      data: {
        object: {
          id: "sub_1",
        },
      },
    });

    expect(result).toEqual({ handled: true, objectId: "sub_1" });
  });

  it("marque les événements inconnus comme non gérés (cas d'erreur)", () => {
    const result = handleStripeWebhookEvent({
      id: "evt_2",
      type: "payout.reconciliation_completed",
      data: {
        object: {
          id: "po_1",
        },
      },
    });

    expect(result).toEqual({ handled: false, objectId: "po_1" });
  });
});

describe("stripe-webhook API", () => {
  beforeEach(async () => {
    vi.unstubAllEnvs();
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test");
    vi.stubEnv("STRIPE_WEBHOOK_TOLERANCE_SECONDS", "300");
    const { syncStripeWebhookEvent } = await import("./_shared/stripeBilling");
    vi.mocked(syncStripeWebhookEvent).mockResolvedValue({ synced: true, orgId: "org_123" });
  });

  it("accepte un webhook Stripe signé via un flux brut compatible Vercel (cas nominal)", async () => {
    const payload =
      '{"id":"evt_1","type":"checkout.session.completed","livemode":false,"data":{"object":{"id":"cs_test_1"}}}';
    const request = createAsyncIterableRequest(payload, {
      headers: {
        "stripe-signature": createSignature(payload, "whsec_test"),
      },
    });

    const res = createMockResponse();
    await handler(request, res);

    expect(res.statusCode).toBe(200);
    expect(res.jsonBody).toEqual({
      received: true,
      handled: true,
      synced: true,
      type: "checkout.session.completed",
      objectId: "cs_test_1",
      orgId: "org_123",
      livemode: false,
    });
  });

  it("retourne 400 quand la signature Stripe est absente (cas d'erreur)", async () => {
    const res = createMockResponse();
    await handler(
      {
        method: "POST",
        headers: {},
        rawBody: '{"id":"evt_1","type":"checkout.session.completed","data":{"object":{"id":"cs_1"}}}',
      },
      res,
    );

    expect(res.statusCode).toBe(400);
    expect(res.jsonBody).toEqual({ error: "Missing Stripe-Signature header." });
  });

  it("retourne 500 si le secret Stripe n'est pas configuré (cas d'erreur)", async () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");
    const payload = '{"id":"evt_1","type":"checkout.session.completed","data":{"object":{"id":"cs_1"}}}';
    const res = createMockResponse();

    await handler(
      {
        method: "POST",
        headers: {
          "stripe-signature": createSignature(payload, "whsec_test"),
        },
        rawBody: payload,
      },
      res,
    );

    expect(res.statusCode).toBe(500);
    expect(res.jsonBody).toEqual({ error: "Missing STRIPE_WEBHOOK_SECRET." });
  });
});
