import express, { Router } from "express";
import { queryOne } from "../lib/db.js";
import { authMiddleware, AuthRequest } from "../middleware/auth.js";
import {
  createStripeCheckoutSession,
  normalizePlanCode,
  createStripePortalSession,
  loadBillingSubscriptionForOrg,
  resolveOrgIdForUser,
  listPaidInvoices,
  syncCheckoutSessionFromStripe,
  syncLatestSubscriptionForOrg,
  syncStripeWebhookEvent,
} from "./vendor/stripe/stripeBilling.js";
import { verifyStripeWebhookSignature } from "./vendor/stripe/stripeWebhook.js";

/**
 * Portage Express/MySQL de api/stripe-checkout.ts, api/stripe-portal.ts et api/stripe-webhook.ts.
 */

const CHECKOUT_BLOCKING_STATUSES = new Set(["active", "trialing", "past_due", "incomplete"]);
const HANDLED_STRIPE_EVENT_TYPES = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_failed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.payment_succeeded",
  "invoice.payment_failed",
]);

function optionalPath(value: unknown): string | null | undefined {
  if (value == null) return null;
  return typeof value === "string" ? value : undefined;
}

function errorStatus(message: string): number {
  return /Missing STRIPE_|Missing APP_URL|Stripe/i.test(message) ? 500 : 502;
}

async function loadUser(userId: string) {
  return (await queryOne("SELECT id, email FROM users WHERE id = ?", [userId])) as { id: string; email: string } | null;
}

const router = Router();

router.post("/stripe-checkout", authMiddleware, async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const returnPath = optionalPath(body.returnPath);
  const cancelPath = optionalPath(body.cancelPath);
  if (returnPath === undefined) return res.status(400).json({ error: "Le chemin de retour est invalide." });
  if (cancelPath === undefined) return res.status(400).json({ error: "Le chemin d'annulation est invalide." });
  const plan = body.plan == null ? "trial" : normalizePlanCode(body.plan);
  if (!plan) {
    return res.status(400).json({ error: "Le plan demandé est invalide." });
  }

  try {
    const user = await loadUser((req as AuthRequest).user!.id);
    if (!user) return res.status(401).json({ error: "Session invalide ou expirée." });

    const orgId = await resolveOrgIdForUser(user);
    if (!orgId) return res.status(500).json({ error: "Impossible de résoudre l'organisation du compte." });

    const existing = await loadBillingSubscriptionForOrg(orgId).catch(() => null);
    if (existing?.stripe_customer_id && CHECKOUT_BLOCKING_STATUSES.has(existing.subscription_status)) {
      return res.status(409).json({ error: "Un abonnement Stripe existe déjà. Ouvrez le portail client pour le gérer." });
    }

    const session = await createStripeCheckoutSession({
      user,
      orgId,
      headers: req.headers,
      customerId: existing?.stripe_customer_id ?? null,
      returnPath: returnPath ?? "/settings",
      cancelPath: cancelPath ?? null,
      plan,
    });

    res.json({ ok: true, orgId, url: session.url, checkoutSessionId: session.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de créer la session Stripe Checkout.";
    console.error("❌ stripe-checkout:", message);
    res.status(errorStatus(message)).json({ error: message });
  }
});

// Retour de Stripe Checkout : relit la session chez Stripe et met l'abonnement à jour tout de suite.
router.post("/stripe-sync", authMiddleware, async (req, res) => {
  const sessionId = typeof req.body?.sessionId === "string" ? req.body.sessionId.trim() : "";
  try {
    const user = await loadUser((req as AuthRequest).user!.id);
    if (!user) return res.status(401).json({ error: "Session invalide ou expirée." });
    const orgId = await resolveOrgIdForUser(user);
    if (!orgId) return res.status(500).json({ error: "Impossible de résoudre l'organisation du compte." });
    const result = sessionId ? await syncCheckoutSessionFromStripe(sessionId, orgId) : await syncLatestSubscriptionForOrg(orgId);
    res.json({ ok: true, orgId, synced: result.synced });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de synchroniser la session Stripe.";
    console.error("❌ stripe-sync:", message);
    res.status(/n'appartient pas|invalide/.test(message) ? 403 : 502).json({ error: message });
  }
});

// Historique des factures payées de l'établissement (onglet « Factures »).
router.get("/billing/invoices", authMiddleware, async (req, res) => {
  try {
    const user = await loadUser((req as AuthRequest).user!.id);
    if (!user) return res.status(401).json({ error: "Session invalide ou expirée." });
    const orgId = await resolveOrgIdForUser(user);
    if (!orgId) return res.status(500).json({ error: "Impossible de résoudre l'organisation du compte." });
    const billing = await loadBillingSubscriptionForOrg(orgId).catch(() => null);
    if (!billing?.stripe_customer_id) return res.json({ invoices: [] });
    res.json({ invoices: await listPaidInvoices(billing.stripe_customer_id) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de charger les factures.";
    console.error("❌ billing/invoices:", message);
    res.status(502).json({ error: "Impossible de charger les factures pour le moment." });
  }
});

router.post("/stripe-portal", authMiddleware, async (req, res) => {
  const returnPath = optionalPath((req.body ?? {}).returnPath);
  if (returnPath === undefined) return res.status(400).json({ error: "Le chemin de retour est invalide." });

  try {
    const user = await loadUser((req as AuthRequest).user!.id);
    if (!user) return res.status(401).json({ error: "Session invalide ou expirée." });

    const orgId = await resolveOrgIdForUser(user);
    if (!orgId) return res.status(500).json({ error: "Impossible de résoudre l'organisation du compte." });

    const billing = await loadBillingSubscriptionForOrg(orgId).catch(() => null);
    if (!billing?.stripe_customer_id) {
      return res.status(409).json({ error: "Aucun client Stripe synchronisé pour ce compte." });
    }

    const portal = await createStripePortalSession({
      customerId: billing.stripe_customer_id,
      headers: req.headers,
      returnPath: returnPath ?? "/settings",
    });

    res.json({ ok: true, orgId, url: portal.url, portalSessionId: portal.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de créer la session du portail client Stripe.";
    console.error("❌ stripe-portal:", message);
    res.status(errorStatus(message)).json({ error: message });
  }
});

/**
 * Webhook Stripe : doit recevoir le corps brut (signature HMAC), donc monté avant `express.json()`.
 */
export const stripeWebhookRouter = Router();

stripeWebhookRouter.post("/stripe-webhook", express.raw({ type: "*/*", limit: "2mb" }), async (req, res) => {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) return res.status(500).json({ error: "Missing STRIPE_WEBHOOK_SECRET." });

  try {
    const rawBody = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : "";
    if (!rawBody) return res.status(400).json({ error: "Empty Stripe payload." });

    const tolerance = Number.parseInt(process.env.STRIPE_WEBHOOK_TOLERANCE_SECONDS ?? "300", 10);
    const event = verifyStripeWebhookSignature(rawBody, req.headers["stripe-signature"], webhookSecret, {
      toleranceSeconds: Number.isFinite(tolerance) ? tolerance : 300,
    });
    const handled = HANDLED_STRIPE_EVENT_TYPES.has(event.type);
    const result = handled ? await syncStripeWebhookEvent(event) : { synced: false, orgId: null };
    console.log(`💳 Stripe ${event.type} → ${result.synced ? `synced (org ${result.orgId})` : "ignored"}`);

    res.json({ received: true, handled, synced: result.synced, type: event.type, orgId: result.orgId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to validate Stripe webhook.";
    console.error("❌ stripe-webhook:", message);
    res.status(/Stripe|payload|signature|header/i.test(message) ? 400 : 500).json({ error: message });
  }
});

export default router;
