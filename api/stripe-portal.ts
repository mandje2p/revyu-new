import { createAuthenticatedSupabaseClient, readBearerToken, type ApiRequest, type ApiResponse } from "./_shared/phoneVerification.js";
import {
  createStripePortalSession,
  loadBillingSubscriptionForOrg,
  resolveOrgIdForUser,
} from "./_shared/stripeBilling.js";

type PortalRequestBody = {
  returnPath?: string | null;
};

function parsePortalBody(body: unknown): { ok: true; value: PortalRequestBody } | { ok: false; error: string } {
  if (body == null) return { ok: true, value: {} };
  if (typeof body === "string") {
    try {
      return parsePortalBody(JSON.parse(body));
    } catch {
      return { ok: false, error: "Corps JSON invalide." };
    }
  }
  if (typeof body !== "object") {
    return { ok: false, error: "Corps JSON invalide." };
  }

  const rawBody = body as PortalRequestBody;
  if (rawBody.returnPath != null && typeof rawBody.returnPath !== "string") {
    return { ok: false, error: "Le chemin de retour est invalide." };
  }

  return {
    ok: true,
    value: {
      returnPath: rawBody.returnPath ?? null,
    },
  };
}

/**
 * Point d'entrée Vercel pour ouvrir le portail client Stripe.
 *
 * @param {ApiRequest} req Requête HTTP Vercel/Node.
 * @param {ApiResponse} res Réponse HTTP Vercel/Node.
 * @returns {Promise<void>} Réponse JSON contenant l'URL Stripe Billing Portal.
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

  const parsedBody = parsePortalBody(req.body);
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

    const billing = await loadBillingSubscriptionForOrg(supabase, orgId).catch(() => null);
    if (!billing?.stripe_customer_id) {
      res.status(409).json({ error: "Aucun client Stripe synchronisé pour ce compte." });
      return;
    }

    const portal = await createStripePortalSession({
      customerId: billing.stripe_customer_id,
      headers: req.headers,
      returnPath: parsedBody.value.returnPath ?? "/settings",
    });

    res.status(200).json({
      ok: true,
      orgId,
      url: portal.url,
      portalSessionId: portal.id,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de créer la session du portail client Stripe.";
    const status = /Missing STRIPE_|Missing APP_URL|Stripe/i.test(message) ? 500 : 502;
    res.status(status).json({ error: message });
  }
}
