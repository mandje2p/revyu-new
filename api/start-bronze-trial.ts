import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createAuthenticatedSupabaseClient, readBearerToken, safeTrim, type ApiRequest, type ApiResponse } from "./_shared/phoneVerification.js";
import { resolveOrgIdForUser } from "./_shared/stripeBilling.js";

const BRONZE_TRIAL_DAYS = 7;
const BRONZE_TRIAL_MS = BRONZE_TRIAL_DAYS * 24 * 60 * 60 * 1000;

const BLOCKING_STATUSES = new Set(["active", "past_due", "incomplete", "unpaid"]);

type BronzeTrialStartResponse = {
  ok?: boolean;
  orgId?: string;
  bronzeTrialEndsAt?: string;
  currentPeriodEnd?: string;
  error?: string;
};

function readSupabaseUrl(): string | null {
  return safeTrim(process.env.SUPABASE_URL) ?? safeTrim(process.env.VITE_SUPABASE_URL);
}

function readServiceRoleKey(): string | null {
  return safeTrim(process.env.SERVICE_ROLE_KEY) ?? safeTrim(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function createServiceRoleClient(): SupabaseClient {
  const supabaseUrl = readSupabaseUrl();
  const serviceRoleKey = readServiceRoleKey();
  if (!supabaseUrl) {
    throw new Error("Missing SUPABASE_URL (or VITE_SUPABASE_URL).");
  }
  if (!serviceRoleKey) {
    throw new Error("Missing SERVICE_ROLE_KEY (or SUPABASE_SERVICE_ROLE_KEY).");
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Démarre (ou remplace) l'essai gratuit Bronze de l'organisation courante — sans Stripe.
 *
 * Le Bronze n'impose aucune carte bancaire : on écrit directement la ligne
 * `org_billing_subscriptions` avec `subscription_status='trialing'`, les colonnes
 * `bronze_trial_*` et `current_period_end` positionnées à `now() + 7 jours`.
 *
 * Côté front, `resolveBillingAccessState()` reconnaît alors l'utilisateur comme
 * `isTrialActive=true` jusqu'à échéance, puis bascule en `isTrialExpired=true`
 * pour piloter le blocage des fonctionnalités premium et le popup d'invitation
 * à choisir Silver / Gold.
 *
 * @param {ApiRequest} req Requête HTTP Vercel/Node (POST uniquement).
 * @param {ApiResponse} res Réponse HTTP Vercel/Node.
 * @returns {Promise<void>} Réponse JSON `{ ok, orgId, bronzeTrialEndsAt, currentPeriodEnd }`.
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
    res.status(405).json({ error: "Method not allowed" } satisfies BronzeTrialStartResponse);
    return;
  }

  const accessToken = readBearerToken(req.headers);
  if (!accessToken) {
    res.status(401).json({ error: "Authentification requise." } satisfies BronzeTrialStartResponse);
    return;
  }

  try {
    const supabase = createAuthenticatedSupabaseClient(accessToken);
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(accessToken);

    if (userError || !user) {
      res.status(401).json({ error: "Session invalide ou expirée." } satisfies BronzeTrialStartResponse);
      return;
    }

    const orgId = await resolveOrgIdForUser(supabase, user);
    if (!orgId) {
      res.status(500).json({ error: "Impossible de résoudre l'organisation du compte." } satisfies BronzeTrialStartResponse);
      return;
    }

    const admin = createServiceRoleClient();
    const { data: existing, error: readError } = await admin
      .from("org_billing_subscriptions")
      .select("subscription_status, bronze_trial_ends_at, stripe_subscription_id")
      .eq("org_id", orgId)
      .maybeSingle<{
        subscription_status: string;
        bronze_trial_ends_at: string | null;
        stripe_subscription_id: string | null;
      }>();

    if (readError) {
      throw readError;
    }

    if (existing?.stripe_subscription_id && BLOCKING_STATUSES.has(existing.subscription_status ?? "")) {
      res.status(409).json({
        error: "Un abonnement Stripe est déjà actif sur ce compte. Choisissez Silver ou Gold depuis les Réglages.",
      } satisfies BronzeTrialStartResponse);
      return;
    }

    const nowIso = new Date().toISOString();
    const endsAtIso = new Date(Date.now() + BRONZE_TRIAL_MS).toISOString();

    const upsertPayload = {
      org_id: orgId,
      plan_name: "Bronze",
      subscription_status: "trialing",
      billing_interval: "month",
      cancel_at_period_end: false,
      amount_cents: 0,
      currency: "eur",
      current_period_start: nowIso,
      current_period_end: endsAtIso,
      next_billing_at: null,
      bronze_trial_started_at: nowIso,
      bronze_trial_ends_at: endsAtIso,
      bronze_trial_origin: "self_serve",
    };

    const { error: upsertError } = await admin
      .from("org_billing_subscriptions")
      .upsert(upsertPayload, { onConflict: "org_id" });

    if (upsertError) {
      throw upsertError;
    }

    res.status(200).json({
      ok: true,
      orgId,
      bronzeTrialEndsAt: endsAtIso,
      currentPeriodEnd: endsAtIso,
    } satisfies BronzeTrialStartResponse);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de démarrer l'essai Bronze.";
    const status = /Missing SUPABASE_URL|Missing SERVICE_ROLE/i.test(message) ? 500 : 502;
    res.status(status).json({ error: message } satisfies BronzeTrialStartResponse);
  }
}
