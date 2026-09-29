import crypto from "node:crypto";

export type StripeWebhookEvent = {
  id: string;
  type: string;
  api_version?: string | null;
  created?: number;
  livemode?: boolean;
  data: {
    object: Record<string, unknown>;
  };
};

export type StripeWebhookRequest = {
  body?: unknown;
  rawBody?: unknown;
  headers: Record<string, string | string[] | undefined>;
  on?: (event: "data" | "end" | "error", listener: (...args: unknown[]) => void) => void;
  [Symbol.asyncIterator]?: () => AsyncIterableIterator<string | Buffer>;
};

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function toUtf8String(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (Buffer.isBuffer(value)) return value.toString("utf8");
  return null;
}

function readSingleHeaderValue(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) {
    return safeTrim(value[0]);
  }

  return safeTrim(value);
}

function parseStripeSignatureHeader(signatureHeader: string): { timestamp: number; signatures: string[] } {
  const parts = signatureHeader
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  const timestampPart = parts.find((entry) => entry.startsWith("t="));
  const signatures = parts
    .filter((entry) => entry.startsWith("v1="))
    .map((entry) => entry.slice(3))
    .filter(Boolean);

  const timestampValue = Number.parseInt(timestampPart?.slice(2) ?? "", 10);
  if (!Number.isInteger(timestampValue) || signatures.length === 0) {
    throw new Error("Invalid Stripe signature header.");
  }

  return { timestamp: timestampValue, signatures };
}

function constantTimeEquals(expected: string, actual: string): boolean {
  const expectedBuffer = Buffer.from(expected, "hex");
  const actualBuffer = Buffer.from(actual, "hex");

  if (expectedBuffer.length === 0 || expectedBuffer.length !== actualBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

function parseStripeWebhookPayload(rawBody: string): StripeWebhookEvent {
  let parsedBody: unknown;

  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    throw new Error("Invalid Stripe payload.");
  }

  if (
    !parsedBody ||
    typeof parsedBody !== "object" ||
    typeof (parsedBody as StripeWebhookEvent).id !== "string" ||
    typeof (parsedBody as StripeWebhookEvent).type !== "string" ||
    !("data" in parsedBody) ||
    !(parsedBody as StripeWebhookEvent).data ||
    typeof (parsedBody as StripeWebhookEvent).data !== "object" ||
    !(parsedBody as StripeWebhookEvent).data.object ||
    typeof (parsedBody as StripeWebhookEvent).data.object !== "object"
  ) {
    throw new Error("Invalid Stripe payload.");
  }

  return parsedBody as StripeWebhookEvent;
}

/**
 * Lit le corps brut d'une requête Vercel/Node sans perdre le format utilisé pour la signature Stripe.
 *
 * @param {StripeWebhookRequest} req Requête HTTP contenant `rawBody`, `body` ou un flux lisible.
 * @returns {Promise<string>} Corps UTF-8 exact utilisé pour la vérification HMAC.
 * @throws {Error} Si le flux de requête échoue pendant la lecture.
 * @example
 * const rawBody = await readRawRequestBody(req);
 */
export async function readRawRequestBody(req: StripeWebhookRequest): Promise<string> {
  const directBody = toUtf8String(req.rawBody) ?? toUtf8String(req.body);
  if (directBody != null) {
    return directBody;
  }

  const asyncIteratorFactory = req[Symbol.asyncIterator];
  if (typeof asyncIteratorFactory === "function") {
    const chunks: Buffer[] = [];
    for await (const chunk of asyncIteratorFactory.call(req)) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks).toString("utf8");
  }

  if (!req.on) {
    return req.body == null ? "" : JSON.stringify(req.body);
  }

  return await new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];

    req.on?.("data", (chunk: unknown) => {
      if (typeof chunk === "string") {
        chunks.push(Buffer.from(chunk));
        return;
      }

      if (Buffer.isBuffer(chunk)) {
        chunks.push(chunk);
      }
    });

    req.on?.("end", () => {
      resolve(Buffer.concat(chunks).toString("utf8"));
    });

    req.on?.("error", (error: unknown) => {
      reject(error instanceof Error ? error : new Error("Unable to read Stripe request body."));
    });
  });
}

/**
 * Vérifie la signature Stripe et retourne l'événement JSON validé.
 *
 * @param {string} rawBody Corps brut de la requête Stripe.
 * @param {string | string[] | undefined} signatureHeader Valeur du header `Stripe-Signature`.
 * @param {string} webhookSecret Secret de signature Stripe configuré sur Vercel.
 * @param {{ toleranceSeconds?: number; nowMs?: number }} [options] Options de tolérance temporelle pour les tests et la sécurité.
 * @returns {StripeWebhookEvent} Événement Stripe authentifié et parsé.
 * @throws {Error} Si le header, le timestamp, le secret ou la signature sont invalides.
 * @example
 * const event = verifyStripeWebhookSignature(rawBody, req.headers["stripe-signature"], process.env.STRIPE_WEBHOOK_SECRET ?? "");
 */
export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | string[] | undefined,
  webhookSecret: string,
  options?: { toleranceSeconds?: number; nowMs?: number },
): StripeWebhookEvent {
  const normalizedSecret = safeTrim(webhookSecret);
  if (!normalizedSecret) {
    throw new Error("Missing STRIPE_WEBHOOK_SECRET.");
  }

  const normalizedHeader = readSingleHeaderValue(signatureHeader);
  if (!normalizedHeader) {
    throw new Error("Missing Stripe-Signature header.");
  }

  const { timestamp, signatures } = parseStripeSignatureHeader(normalizedHeader);
  const toleranceSeconds = options?.toleranceSeconds ?? 300;
  const nowSeconds = Math.floor((options?.nowMs ?? Date.now()) / 1000);

  if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) {
    throw new Error("Stripe signature timestamp is outside the tolerance window.");
  }

  const signedPayload = `${timestamp}.${rawBody}`;
  const expectedSignature = crypto.createHmac("sha256", normalizedSecret).update(signedPayload, "utf8").digest("hex");
  const hasMatchingSignature = signatures.some((candidate) => constantTimeEquals(expectedSignature, candidate));

  if (!hasMatchingSignature) {
    throw new Error("Invalid Stripe signature.");
  }

  return parseStripeWebhookPayload(rawBody);
}
