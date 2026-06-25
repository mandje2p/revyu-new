import {
  readRawRequestBody,
  verifyStripeWebhookSignature,
  type StripeWebhookEvent,
  type StripeWebhookRequest,
} from "./_shared/stripeWebhook.js";
import { syncStripeWebhookEvent } from "./_shared/stripeBilling.js";

type ApiResponse = {
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponse;
  json(body: unknown): void;
  end(body?: string): void;
};

const HANDLED_STRIPE_EVENT_TYPES = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_failed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.payment_succeeded",
  "invoice.payment_failed",
]);

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function readStripeWebhookConfig(): { webhookSecret: string | null; toleranceSeconds: number } {
  const toleranceValue = Number.parseInt(safeTrim(process.env.STRIPE_WEBHOOK_TOLERANCE_SECONDS) ?? "300", 10);

  return {
    webhookSecret: safeTrim(process.env.STRIPE_WEBHOOK_SECRET),
    toleranceSeconds: Number.isFinite(toleranceValue) ? toleranceValue : 300,
  };
}

function extractStripeObjectId(event: StripeWebhookEvent): string | null {
  const objectId = event.data.object.id;
  return typeof objectId === "string" && objectId.trim() ? objectId : null;
}

/**
 * Détermine si l'événement Stripe reçu fait partie du flux billing supporté par l'API.
 *
 * @param {StripeWebhookEvent} event Événement Stripe déjà authentifié.
 * @returns {{ handled: boolean; objectId: string | null }} Indique si le type est reconnu et expose l'identifiant Stripe lié.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const result = handleStripeWebhookEvent(event);
 */
export function handleStripeWebhookEvent(event: StripeWebhookEvent): { handled: boolean; objectId: string | null } {
  return {
    handled: HANDLED_STRIPE_EVENT_TYPES.has(event.type),
    objectId: extractStripeObjectId(event),
  };
}

/**
 * Point d'entrée Vercel pour recevoir et authentifier les webhooks Stripe.
 *
 * @param {StripeWebhookRequest} req Requête HTTP Vercel/Node contenant le corps brut signé par Stripe.
 * @param {ApiResponse} res Réponse HTTP Vercel/Node.
 * @returns {Promise<void>} Réponse JSON d'accusé de réception Stripe.
 * @throws {Error} Les erreurs inattendues sont transformées en réponse HTTP 500.
 * @example
 * await handler(req, res);
 */
export default async function handler(req: StripeWebhookRequest & { method?: string }, res: ApiResponse): Promise<void> {
  res.setHeader("Allow", "POST, OPTIONS");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method === "OPTIONS") {
    res.status(204);
    res.end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const { webhookSecret, toleranceSeconds } = readStripeWebhookConfig();
  if (!webhookSecret) {
    res.status(500).json({ error: "Missing STRIPE_WEBHOOK_SECRET." });
    return;
  }

  try {
    const rawBody = await readRawRequestBody(req);
    if (!rawBody) {
      res.status(400).json({ error: "Empty Stripe payload." });
      return;
    }

    const event = verifyStripeWebhookSignature(rawBody, req.headers["stripe-signature"], webhookSecret, {
      toleranceSeconds,
    });
    const result = handleStripeWebhookEvent(event);
    const syncResult = result.handled ? await syncStripeWebhookEvent(event) : { synced: false, orgId: null };

    res.status(200).json({
      received: true,
      handled: result.handled,
      synced: syncResult.synced,
      type: event.type,
      objectId: result.objectId,
      orgId: syncResult.orgId,
      livemode: event.livemode ?? false,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to validate Stripe webhook.";
    const status = /Stripe|payload|signature|header/i.test(message) ? 400 : 500;
    res.status(status).json({ error: message });
  }
}
