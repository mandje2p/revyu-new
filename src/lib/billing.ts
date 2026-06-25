import type { SupabaseClient, User } from "@supabase/supabase-js";

import { ensureDefaultOrgForUser } from "./org";

export type BillingRow = {
  org_id: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  stripe_price_id: string | null;
  stripe_product_id: string | null;
  plan_name: string | null;
  subscription_status: string;
  amount_cents: number | null;
  currency: string | null;
  billing_interval: string | null;
  cancel_at_period_end: boolean;
  current_period_end: string | null;
  next_billing_at: string | null;
  latest_invoice_status: string | null;
  last_webhook_received_at: string | null;
};

export type BillingSnapshot = {
  orgId: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  planName: string;
  subscriptionStatus: string;
  amountCents: number | null;
  currency: string | null;
  billingInterval: string | null;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  nextBillingAt: string | null;
  latestInvoiceStatus: string | null;
  lastWebhookReceivedAt: string | null;
};

export type BillingPlanCode = "monthly" | "yearly";

export type BillingPlanOption = {
  code: BillingPlanCode;
  label: string;
  shortLabel: string;
  description: string;
  priceLabel: string;
  interval: "month" | "year";
  badge: string;
};

type BillingActionResponse = {
  ok?: boolean;
  url?: string;
  error?: string;
};

const BILLING_PLAN_CODES = new Set<BillingPlanCode>(["monthly", "yearly"]);

export const BILLING_PLAN_STORAGE_KEY = "revyu.billing.selectedPlan.v1";

export const BILLING_PLAN_OPTIONS: BillingPlanOption[] = [
  {
    code: "monthly",
    label: "Premium mensuel",
    shortLabel: "Mensuel",
    description: "Activation rapide avec paiement chaque mois.",
    priceLabel: "Facturation mensuelle",
    interval: "month",
    badge: "Flexible",
  },
  {
    code: "yearly",
    label: "Premium annuel",
    shortLabel: "Annuel",
    description: "Engagement annuel pour stabiliser le budget premium.",
    priceLabel: "Facturation annuelle",
    interval: "year",
    badge: "12 mois",
  },
] as const;

export const DEFAULT_BILLING_SNAPSHOT: BillingSnapshot = {
  orgId: null,
  stripeCustomerId: null,
  stripeSubscriptionId: null,
  planName: "Premium",
  subscriptionStatus: "inactive",
  amountCents: null,
  currency: "eur",
  billingInterval: "month",
  cancelAtPeriodEnd: false,
  currentPeriodEnd: null,
  nextBillingAt: null,
  latestInvoiceStatus: null,
  lastWebhookReceivedAt: null,
};

function mapBillingRowToSnapshot(row: BillingRow | null, orgId: string | null): BillingSnapshot {
  if (!row) {
    return {
      ...DEFAULT_BILLING_SNAPSHOT,
      orgId,
    };
  }

  return {
    orgId,
    stripeCustomerId: row.stripe_customer_id,
    stripeSubscriptionId: row.stripe_subscription_id,
    planName: row.plan_name?.trim() ? row.plan_name.trim() : DEFAULT_BILLING_SNAPSHOT.planName,
    subscriptionStatus: row.subscription_status?.trim() ? row.subscription_status.trim() : DEFAULT_BILLING_SNAPSHOT.subscriptionStatus,
    amountCents: typeof row.amount_cents === "number" ? row.amount_cents : null,
    currency: row.currency?.trim() ? row.currency.trim() : DEFAULT_BILLING_SNAPSHOT.currency,
    billingInterval: row.billing_interval?.trim() ? row.billing_interval.trim() : DEFAULT_BILLING_SNAPSHOT.billingInterval,
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    currentPeriodEnd: row.current_period_end?.trim() ? row.current_period_end.trim() : null,
    nextBillingAt: row.next_billing_at?.trim() ? row.next_billing_at.trim() : row.current_period_end?.trim() ? row.current_period_end.trim() : null,
    latestInvoiceStatus: row.latest_invoice_status?.trim() ? row.latest_invoice_status.trim() : null,
    lastWebhookReceivedAt: row.last_webhook_received_at?.trim() ? row.last_webhook_received_at.trim() : null,
  };
}

async function parseBillingActionError(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as BillingActionResponse;
    if (typeof payload.error === "string" && payload.error.trim()) {
      return payload.error.trim();
    }
  } catch {}

  return "Une erreur est survenue pendant la gestion de la facturation.";
}

async function postBillingAction(
  path: string,
  accessToken: string,
  payload: { returnPath?: string; plan?: BillingPlanCode },
): Promise<{ url: string }> {
  const response = await fetch(path, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseBillingActionError(response));
  }

  const data = (await response.json()) as BillingActionResponse;
  if (typeof data.url !== "string" || !data.url.trim()) {
    throw new Error("La redirection Stripe est invalide.");
  }

  return { url: data.url };
}

/**
 * Traduit un statut Stripe en libellé UI français.
 *
 * @param {string} status Statut brut Stripe ou interne.
 * @returns {string} Libellé prêt pour l'interface.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getBillingStatusLabel("active");
 */
export function getBillingStatusLabel(status: string): string {
  switch (status) {
    case "active":
      return "Abonnement actif";
    case "trialing":
      return "Période d'essai";
    case "past_due":
      return "Paiement à régulariser";
    case "incomplete":
      return "Paiement en attente";
    case "canceled":
      return "Abonnement résilié";
    case "unpaid":
      return "Facture impayée";
    case "inactive":
      return "Aucun abonnement actif";
    default:
      return "Statut Stripe à vérifier";
  }
}

/**
 * Retourne la variante visuelle adaptée au statut billing courant.
 *
 * @param {string} status Statut brut Stripe ou interne.
 * @returns {"success" | "warning" | "danger" | "neutral"} Tonalité UI à appliquer.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getBillingStatusTone("active");
 */
export function getBillingStatusTone(status: string): "success" | "warning" | "danger" | "neutral" {
  switch (status) {
    case "active":
    case "trialing":
      return "success";
    case "past_due":
    case "incomplete":
    case "unpaid":
      return "warning";
    case "canceled":
      return "danger";
    default:
      return "neutral";
  }
}

/**
 * Indique si le statut courant autorise l'accès au portail client.
 *
 * @param {string} status Statut d'abonnement courant.
 * @returns {boolean} `true` si le compte dispose d'un abonnement gérable.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * isManagedBillingStatus("active");
 */
export function isManagedBillingStatus(status: string): boolean {
  return ["active", "trialing", "past_due", "incomplete", "unpaid", "canceled"].includes(status);
}

/**
 * Formate un montant Stripe en devise lisible pour l'UI.
 *
 * @param {number | null} amountCents Montant brut en centimes.
 * @param {string | null} currency Devise ISO-4217.
 * @returns {string} Montant formaté ou libellé de fallback.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * formatBillingAmount(4999, "eur");
 */
export function formatBillingAmount(amountCents: number | null, currency: string | null): string {
  if (typeof amountCents !== "number" || !Number.isFinite(amountCents)) {
    return "En attente de synchronisation";
  }

  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: currency?.trim()?.toUpperCase() || "EUR",
  }).format(amountCents / 100);
}

/**
 * Formate une date ISO de facturation pour l'interface française.
 *
 * @param {string | null} isoDate Date ISO issue de Supabase/Stripe.
 * @returns {string} Date formatée ou libellé de fallback.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * formatBillingDateLabel("2026-07-15T00:00:00.000Z");
 */
export function formatBillingDateLabel(isoDate: string | null): string {
  if (!isoDate) {
    return "En attente";
  }

  const parsedDate = new Date(isoDate);
  if (Number.isNaN(parsedDate.getTime())) {
    return "En attente";
  }

  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsedDate);
}

/**
 * Retourne un libellé français décrivant la cadence de facturation.
 *
 * @param {string | null} interval Intervalle Stripe brut.
 * @returns {string} Libellé utilisateur court.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getBillingIntervalLabel("month");
 */
export function getBillingIntervalLabel(interval: string | null): string {
  switch (interval) {
    case "day":
      return "par jour";
    case "week":
      return "par semaine";
    case "year":
      return "par an";
    case "month":
      return "par mois";
    default:
      return "cadence à confirmer";
  }
}

/**
 * Retourne les plans front disponibles pour le choix utilisateur.
 *
 * @returns {BillingPlanOption[]} Catalogue billing affichable dans l'UI.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const plans = getBillingPlanOptions();
 */
export function getBillingPlanOptions(): BillingPlanOption[] {
  return BILLING_PLAN_OPTIONS;
}

/**
 * Normalise un code de plan brut en préférence billing exploitable.
 *
 * @param {unknown} value Valeur candidate issue du storage, d'un formulaire ou d'une API.
 * @returns {BillingPlanCode | null} Code valide ou `null` si la valeur est inconnue.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * parseBillingPlanCode("yearly");
 */
export function parseBillingPlanCode(value: unknown): BillingPlanCode | null {
  return typeof value === "string" && BILLING_PLAN_CODES.has(value as BillingPlanCode) ? (value as BillingPlanCode) : null;
}

/**
 * Déduit la préférence billing initiale depuis le snapshot Stripe et/ou le storage local.
 *
 * @param {string | null} billingInterval Intervalle réellement synchronisé depuis Stripe.
 * @param {BillingPlanCode | null} persistedPlan Préférence locale déjà mémorisée.
 * @returns {BillingPlanCode} Plan front à présélectionner.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * resolveBillingPlanPreference("year", null);
 */
export function resolveBillingPlanPreference(
  billingInterval: string | null,
  persistedPlan: BillingPlanCode | null,
): BillingPlanCode {
  if (billingInterval === "year") return "yearly";
  if (billingInterval === "month") return "monthly";
  return persistedPlan ?? "monthly";
}

/**
 * Lit la préférence billing mémorisée côté navigateur.
 *
 * @param {Storage} storage Storage navigateur à consulter.
 * @returns {BillingPlanCode | null} Préférence valide ou `null` si absente/corrompue.
 * @throws {never} Ne lève pas d'erreur ; ignore le storage indisponible.
 * @example
 * const plan = readBillingPlanPreference(window.localStorage);
 */
export function readBillingPlanPreference(storage: Storage): BillingPlanCode | null {
  try {
    return parseBillingPlanCode(storage.getItem(BILLING_PLAN_STORAGE_KEY));
  } catch {
    return null;
  }
}

/**
 * Persiste la préférence billing courante côté navigateur.
 *
 * @param {Storage} storage Storage navigateur à écrire.
 * @param {BillingPlanCode} plan Code du plan sélectionné.
 * @returns {void}
 * @throws {never} Ne lève pas d'erreur ; ignore les échecs de storage.
 * @example
 * writeBillingPlanPreference(window.localStorage, "monthly");
 */
export function writeBillingPlanPreference(storage: Storage, plan: BillingPlanCode): void {
  try {
    storage.setItem(BILLING_PLAN_STORAGE_KEY, plan);
  } catch {
    // ignore storage write failures
  }
}

/**
 * Charge le snapshot de facturation courant depuis Supabase pour l'organisation du compte.
 *
 * @param {SupabaseClient} client Client Supabase front authentifié.
 * @param {User} user Utilisateur connecté.
 * @returns {Promise<BillingSnapshot>} Snapshot billing normalisé pour l'UI.
 * @throws {Error} Si l'organisation ou la lecture Supabase échoue.
 * @example
 * const billing = await loadBillingSnapshot(supabase, user);
 */
export async function loadBillingSnapshot(client: SupabaseClient, user: User): Promise<BillingSnapshot> {
  const orgId = await ensureDefaultOrgForUser(client, user);
  if (!orgId) {
    throw new Error("Impossible de résoudre l'organisation du compte.");
  }

  const { data, error } = await client
    .from("org_billing_subscriptions")
    .select(
      "org_id, stripe_customer_id, stripe_subscription_id, stripe_price_id, stripe_product_id, plan_name, subscription_status, amount_cents, currency, billing_interval, cancel_at_period_end, current_period_end, next_billing_at, latest_invoice_status, last_webhook_received_at",
    )
    .eq("org_id", orgId)
    .maybeSingle<BillingRow>();

  if (error) {
    throw error;
  }

  return mapBillingRowToSnapshot(data ?? null, orgId);
}

/**
 * Demande au backend la création d'une session Stripe Checkout.
 *
 * @param {string} accessToken JWT de session Supabase du compte courant.
 * @param {{ returnPath?: string; plan?: BillingPlanCode }} [payload] Paramètres de redirection front et plan ciblé.
 * @returns {Promise<{ url: string }>} URL externe Stripe à ouvrir immédiatement.
 * @throws {Error} Si l'API backend ou le réseau échoue.
 * @example
 * const checkout = await createCheckoutSession(session.access_token);
 */
export async function createCheckoutSession(
  accessToken: string,
  payload: { returnPath?: string; plan?: BillingPlanCode } = {},
): Promise<{ url: string }> {
  return postBillingAction("/api/stripe-checkout", accessToken, payload);
}

/**
 * Demande au backend la création d'une session de portail client Stripe.
 *
 * @param {string} accessToken JWT de session Supabase du compte courant.
 * @param {{ returnPath?: string }} [payload] Paramètres de redirection front.
 * @returns {Promise<{ url: string }>} URL externe Stripe à ouvrir immédiatement.
 * @throws {Error} Si l'API backend ou le réseau échoue.
 * @example
 * const portal = await createCustomerPortalSession(session.access_token);
 */
export async function createCustomerPortalSession(
  accessToken: string,
  payload: { returnPath?: string } = {},
): Promise<{ url: string }> {
  return postBillingAction("/api/stripe-portal", accessToken, payload);
}
