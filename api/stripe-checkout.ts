import { createAuthenticatedSupabaseClient, readBearerToken, type ApiRequest, type ApiResponse } from "./_shared/phoneVerification.js";
import {
  type BillingPlanCode,
  createStripeCheckoutSession,
  loadBillingSubscriptionForOrg,
  resolveOrgIdForUser,
} from "./_shared/stripeBilling.js";

type CheckoutRequestBody = {
  returnPath?: string | null;
  cancelPath?: string | null;
  plan?: BillingPlanCode | null;
};

const BILLING_PLAN_CODES = new Set<BillingPlanCode>(["trial", "monthly_intro", "yearly"]);

const BLOCKING_STATUSES = new Set(["active", "trialing", "past_due", "incomplete"]);

function parseCheckoutBody(body: unknown): { ok: true; value: CheckoutRequestBody } | { ok: false; error: string } {
  if (body == null) return { ok: true, value: {} };
  if (typeof body === "string") {
    try {
      return parseCheckoutBody(JSON.parse(body));
    } catch {
      return { ok: false, error: "Corps JSON invalide." };
    }
  }
  if (typeof body !== "object") {
    return { ok: false, error: "Corps JSON invalide." };
  }

  const rawBody = body as CheckoutRequestBody;
  if (rawBody.returnPath != null && typeof rawBody.returnPath !== "string") {
    return { ok: false, error: "Le chemin de retour est invalide." };
  }
  if (rawBody.cancelPath != null && typeof rawBody.cancelPath !== "string") {
    return { ok: false, error: "Le chemin d'annulation est invalide." };
  }
  if (rawBody.plan != null && !BILLING_PLAN_CODES.has(rawBody.plan)) {
    return { ok: false, error: "Le plan demandé est invalide." };
  }

  return {
    ok: true,
    value: {
      returnPath: rawBody.returnPath ?? null,
      cancelPath: rawBody.cancelPath ?? null,
      plan: rawBody.plan ?? null,
    },
  };
}

/**
 * Point d'entrée Vercel pour démarrer un checkout Stripe abonnement.
 *
 * @param {ApiRequest} req Requête HTTP Vercel/Node.
 * @param {ApiResponse} res Réponse HTTP Vercel/Node.
 * @returns {Promise<void>} Réponse JSON contenant l'URL Stripe Checkout.
 * @throws {Error} Les erreurs inattendues sont converties en réponse HTTP 5xx.
 * @example
 * await handler(req, res);
 */
export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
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

  const accessToken = readBearerToken(req.headers);
  if (!accessToken) {
    res.status(401).json({ error: "Authentification requise." });
    return;
  }

  const parsedBody = parseCheckoutBody(req.body);
  if (!parsedBody.ok) {
    res.status(400).json({ error: parsedBody.error });
    return;
  }

  try {
    const supabase = createAuthenticatedSupabaseClient(accessToken);
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(accessToken);

    if (userError || !user) {
      res.status(401).json({ error: "Session invalide ou expirée." });
      return;
    }

    const orgId = await resolveOrgIdForUser(supabase, user);
    if (!orgId) {
      res.status(500).json({ error: "Impossible de résoudre l'organisation du compte." });
      return;
    }

    const existingBilling = await loadBillingSubscriptionForOrg(supabase, orgId).catch(() => null);
    if (existingBilling?.stripe_customer_id && BLOCKING_STATUSES.has(existingBilling.subscription_status)) {
      res.status(409).json({ error: "Un abonnement Stripe existe déjà. Ouvrez le portail client pour le gérer." });
      return;
    }

    const session = await createStripeCheckoutSession({
      user,
      orgId,
      headers: req.headers,
      customerId: existingBilling?.stripe_customer_id ?? null,
      returnPath: parsedBody.value.returnPath ?? "/settings",
      cancelPath: parsedBody.value.cancelPath ?? null,
      plan: parsedBody.value.plan ?? "trial",
    });

    res.status(200).json({
      ok: true,
      orgId,
      url: session.url,
      checkoutSessionId: session.id,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de créer la session Stripe Checkout.";
    const status = /Missing STRIPE_|Missing APP_URL|Stripe/i.test(message) ? 500 : 502;
    res.status(status).json({ error: message });
  }
}
