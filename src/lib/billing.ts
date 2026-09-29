import type { DbClient, AuthUser } from "./dbClient";

import { ensureDefaultOrgForUser } from "./org";
import { API_BASE_URL } from "./apiClient";

export type BillingRow = {
  org_id: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  stripe_checkout_session_id: string | null;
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
  checkout_completed_at: string | null;
  latest_invoice_status: string | null;
  last_webhook_received_at: string | null;
};

export type BillingSnapshot = {
  orgId: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  checkoutSessionId: string | null;
  planName: string;
  subscriptionStatus: string;
  amountCents: number | null;
  currency: string | null;
  billingInterval: string | null;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  nextBillingAt: string | null;
  checkoutCompletedAt: string | null;
  latestInvoiceStatus: string | null;
  lastWebhookReceivedAt: string | null;
};

export type BillingAccessState = {
  /** L'utilisateur a un abonnement actif (payant). */
  isActiveSubscription: boolean;
  /** L'utilisateur est dans sa période d'essai gratuite et elle n'est pas encore expirée. */
  isTrialActive: boolean;
  /** La période d'essai Stripe `trialing` est arrivée à échéance et aucun paiement n'a démarré. */
  isTrialExpired: boolean;
  /** Le SAAS doit afficher les pages en lecture seule (aperçus bloqués, CTA portail Stripe). */
  isReadOnlyAccess: boolean;
  /** Date de fin d'essai calculée (ISO) quand l'utilisateur est en essai. */
  trialEndAt: string | null;
  /** Date courante utilisée pour les calculs d'expiration. */
  nowIso: string;
};

export type BillingPlanCode = "trial" | "monthly_intro" | "yearly";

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

const BILLING_PLAN_CODES = new Set<BillingPlanCode>(["trial", "monthly_intro", "yearly"]);

export const BILLING_PLAN_STORAGE_KEY = "revyu.billing.selectedPlan.v1";

export const BILLING_PLAN_OPTIONS: BillingPlanOption[] = [
  {
    code: "trial",
    label: "Essai gratuit 7 jours",
    shortLabel: "Essai 7 jours",
    description: "7 jours offerts, sans carte bancaire. Aucune bascule automatique.",
    priceLabel: "7 jours offerts, sans carte bancaire",
    interval: "month",
    badge: "Sans engagement",
  },
  {
    code: "monthly_intro",
    label: "Premium mensuel",
    shortLabel: "Mensuel -20%",
    description: "Activation immédiate avec 20% de remise sur le premier mois.",
    priceLabel: "9€ par mois — 1er mois à 7€",
    interval: "month",
    badge: "Promo lancement",
  },
  {
    code: "yearly",
    label: "Premium annuel",
    shortLabel: "Annuel",
    description: "Engagement annuel pour stabiliser le budget premium.",
    priceLabel: "79€ par an (6,58€/mois)",
    interval: "year",
    badge: "12 mois",
  },
] as const;

export const DEFAULT_BILLING_SNAPSHOT: BillingSnapshot = {
  orgId: null,
  stripeCustomerId: null,
  stripeSubscriptionId: null,
  checkoutSessionId: null,
  planName: "Premium",
  subscriptionStatus: "inactive",
  amountCents: null,
  currency: "eur",
  billingInterval: "month",
  cancelAtPeriodEnd: false,
  currentPeriodEnd: null,
  nextBillingAt: null,
  checkoutCompletedAt: null,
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
    checkoutSessionId: row.stripe_checkout_session_id?.trim() ? row.stripe_checkout_session_id.trim() : null,
    planName: row.plan_name?.trim() ? row.plan_name.trim() : DEFAULT_BILLING_SNAPSHOT.planName,
    subscriptionStatus: row.subscription_status?.trim() ? row.subscription_status.trim() : DEFAULT_BILLING_SNAPSHOT.subscriptionStatus,
    amountCents: typeof row.amount_cents === "number" ? row.amount_cents : null,
    currency: row.currency?.trim() ? row.currency.trim() : DEFAULT_BILLING_SNAPSHOT.currency,
    billingInterval: row.billing_interval?.trim() ? row.billing_interval.trim() : DEFAULT_BILLING_SNAPSHOT.billingInterval,
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    currentPeriodEnd: row.current_period_end?.trim() ? row.current_period_end.trim() : null,
    nextBillingAt: row.next_billing_at?.trim() ? row.next_billing_at.trim() : row.current_period_end?.trim() ? row.current_period_end.trim() : null,
    checkoutCompletedAt: row.checkout_completed_at?.trim() ? row.checkout_completed_at.trim() : null,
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
  payload: { returnPath?: string; cancelPath?: string; plan?: BillingPlanCode },
): Promise<{ url: string }> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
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
 * Indique si le statut courant autorise la finalisation de l'onboarding premium.
 *
 * @param {string | Pick<BillingSnapshot, "subscriptionStatus" | "checkoutSessionId" | "checkoutCompletedAt">} value Statut brut ou snapshot billing courant.
 * @returns {boolean} `true` si Stripe confirme un abonnement actif/essai ou un checkout déjà finalisé côté base.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * isOnboardingBillingStatus({ subscriptionStatus: "inactive", checkoutSessionId: "cs_123", checkoutCompletedAt: "2026-06-26T09:00:00.000Z" });
 */
export function isOnboardingBillingStatus(
  value: string | Pick<BillingSnapshot, "subscriptionStatus" | "checkoutSessionId" | "checkoutCompletedAt">,
): boolean {
  const snapshot =
    typeof value === "string"
      ? {
          subscriptionStatus: value,
          checkoutSessionId: null,
          checkoutCompletedAt: null,
        }
      : value;

  return (
    snapshot.subscriptionStatus === "active" ||
    snapshot.subscriptionStatus === "trialing" ||
    Boolean(snapshot.checkoutSessionId && snapshot.checkoutCompletedAt)
  );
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

export type BillingPlanTier = "bronze" | "silver" | "gold";

export type BillingPlanBadge = {
  tier: BillingPlanTier;
  label: string;
  /** Couleur Tailwind prête à coller sur la pastille. */
  className: string;
};

/**
 * Palette Bronze / Silver / Gold appliquée au cockpit super-admin et aux badges client.
 */
const BILLING_TIER_BADGES: Record<BillingPlanTier, BillingPlanBadge> = {
  bronze: {
    tier: "bronze",
    label: "Bronze",
    className: "border-amber-300 bg-amber-100 text-amber-800",
  },
  silver: {
    tier: "silver",
    label: "Silver",
    className: "border-slate-300 bg-slate-200 text-slate-700",
  },
  gold: {
    tier: "gold",
    label: "Gold",
    className: "border-yellow-400 bg-yellow-100 text-yellow-900",
  },
};

/**
 * Détermine le tier Bronze / Silver / Gold d'un compte à partir du statut Stripe
 * et de l'intervalle de facturation.
 *
 * - Statut `trialing` (essai 7 jours) → Bronze.
 * - Statut `active` + intervalle `year` → Gold.
 * - Statut `active` + intervalle `month` (ou null) → Silver.
 * - Sans statut exploitable → null (la pastille n'est pas rendue).
 *
 * @param {Pick<BillingSnapshot, "subscriptionStatus" | "billingInterval"> | null} snapshot Snapshot billing.
 * @returns {BillingPlanBadge | null} Badge prêt pour l'UI ou `null`.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getPlanBadge({ subscriptionStatus: "active", billingInterval: "year" });
 */
export function getPlanBadge(
  snapshot: Pick<BillingSnapshot, "subscriptionStatus" | "billingInterval"> | null,
): BillingPlanBadge | null {
  if (!snapshot) return null;
  const status = snapshot.subscriptionStatus?.trim() ?? "";
  if (status === "trialing") {
    return BILLING_TIER_BADGES.bronze;
  }
  if (status === "active") {
    return snapshot.billingInterval === "year" ? BILLING_TIER_BADGES.gold : BILLING_TIER_BADGES.silver;
  }
  return null;
}

/**
 * Calcule la prochaine échéance d'abonnement en ajoutant un mois (intervalle `month`)
 * ou un an (intervalle `year`) à la date de référence.
 *
 * @param {string | null} referenceIso Date ISO de départ (`current_period_end`, `next_billing_at` ou date du jour).
 * @param {string | null} interval Intervalle Stripe (`month` ou `year`).
 * @param {Date | number} [now=Date.now()] Date courante en cas d'absence de référence.
 * @returns {string | null} Prochaine échéance ISO ou `null` si l'intervalle est absent.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * computeNextBillingDate("2026-06-26T08:57:00.000Z", "year"); // 2027-06-26...
 */
export function computeNextBillingDate(
  referenceIso: string | null,
  interval: string | null,
  now: Date | number = Date.now(),
): string | null {
  if (!interval) return null;
  const base = referenceIso ? new Date(referenceIso) : new Date(now instanceof Date ? now.getTime() : now);
  if (Number.isNaN(base.getTime())) return null;
  const next = new Date(base);
  if (interval === "year") {
    next.setFullYear(next.getFullYear() + 1);
  } else if (interval === "month") {
    next.setMonth(next.getMonth() + 1);
  } else {
    return null;
  }
  return next.toISOString();
}

/**
 * Formate une date ISO de facturation pour l'interface française.
 *
 * @param {string | null} isoDate Date ISO issue de la base MySQL/Stripe.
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
 * Restreint la liste des plans selon l'intervalle de facturation déjà souscrit.
 *
 * Règles métier :
 * - Abonnement annuel (`year`) : seul le plan annuel reste accessible (pas de rétrogradation).
 * - Abonnement mensuel (`month`) : mensuel et annuel sont proposés (pas de retour à l'essai gratuit 7 jours).
 * - Aucun intervalle détecté (essai, inactif, etc.) : les trois plans sont proposés.
 *
 * @param {string | null} billingInterval Intervalle réellement synchronisé depuis Stripe.
 * @returns {BillingPlanOption[]} Sous-ensemble des plans disponibles pour la situation courante.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getAvailableBillingPlansForInterval("year"); // => [plan annuel uniquement]
 */
export function getAvailableBillingPlansForInterval(billingInterval: string | null): BillingPlanOption[] {
  if (billingInterval === "year") {
    return BILLING_PLAN_OPTIONS.filter((plan) => plan.code === "yearly");
  }

  if (billingInterval === "month") {
    return BILLING_PLAN_OPTIONS.filter((plan) => plan.code === "monthly_intro" || plan.code === "yearly");
  }

  return BILLING_PLAN_OPTIONS;
}

function parseIsoDate(value: string | null | undefined): number | null {
  if (!value || typeof value !== "string") return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}

/**
 * Calcule l'état d'accès au SAAS à partir du snapshot billing courant.
 *
 * Règles :
 * - `active` ou `trialing` non expiré : SAAS complet (aperçus disponibles).
 * - `trialing` expiré ou statut sans paiement (inactive, incomplete, canceled...) : SAAS en lecture seule,
 *   `isTrialExpired` est vrai quand le statut est `trialing` et que `current_period_end` est passé.
 * - `past_due` / `unpaid` : l'utilisateur reste privilégié mais les aperçus sont désactivés par sécurité.
 *
 * @param {Pick<BillingSnapshot, "subscriptionStatus" | "currentPeriodEnd"> | null} snapshot Snapshot billing ou `null` pour un compte sans données.
 * @param {Date | number} [now=Date.now()] Date courante pour le calcul d'expiration.
 * @returns {BillingAccessState} Drapeaux dérivés pour piloter l'UI.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * resolveBillingAccessState({ subscriptionStatus: "trialing", currentPeriodEnd: "2026-06-20T00:00:00.000Z" }, new Date("2026-06-26"));
 */
export function resolveBillingAccessState(
  snapshot: Pick<BillingSnapshot, "subscriptionStatus" | "currentPeriodEnd"> | null,
  now: Date | number = Date.now(),
): BillingAccessState {
  const nowMs = now instanceof Date ? now.getTime() : now;
  const nowIso = new Date(nowMs).toISOString();
  const status = snapshot?.subscriptionStatus?.trim() ?? "";
  const periodEndMs = parseIsoDate(snapshot?.currentPeriodEnd ?? null);

  if (!snapshot) {
    return {
      isActiveSubscription: false,
      isTrialActive: false,
      isTrialExpired: false,
      isReadOnlyAccess: true,
      trialEndAt: null,
      nowIso,
    };
  }

  const isActiveSubscription = status === "active";
  const isTrialActive = status === "trialing" && (periodEndMs == null || periodEndMs > nowMs);
  const isTrialExpired = status === "trialing" && periodEndMs != null && periodEndMs <= nowMs;
  const isRestrictedStatus = status === "past_due" || status === "unpaid" || status === "incomplete" || status === "incomplete_expired";
  const isReadOnlyAccess = isTrialExpired || (!isActiveSubscription && !isTrialActive && status !== "") || isRestrictedStatus;

  return {
    isActiveSubscription,
    isTrialActive,
    isTrialExpired,
    isReadOnlyAccess,
    trialEndAt: periodEndMs != null ? new Date(periodEndMs).toISOString() : null,
    nowIso,
  };
}

/**
 * Indique si l'utilisateur peut lancer un aperçu live (Tester mon jeu, QR code, copie de lien).
 *
 * @param {Pick<BillingSnapshot, "subscriptionStatus" | "currentPeriodEnd"> | null} snapshot Snapshot billing ou `null`.
 * @param {Date | number} [now] Date courante pour le calcul d'expiration.
 * @returns {boolean} `true` quand les aperçus doivent rester actifs.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * isPreviewAccessible(snapshot);
 */
export function isPreviewAccessible(
  snapshot: Pick<BillingSnapshot, "subscriptionStatus" | "currentPeriodEnd"> | null,
  now?: Date | number,
): boolean {
  return !resolveBillingAccessState(snapshot, now).isReadOnlyAccess;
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
  if (billingInterval === "month") return persistedPlan === "trial" ? "trial" : persistedPlan ?? "monthly_intro";
  return persistedPlan ?? "trial";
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
 * writeBillingPlanPreference(window.localStorage, "trial");
 */
export function writeBillingPlanPreference(storage: Storage, plan: BillingPlanCode): void {
  try {
    storage.setItem(BILLING_PLAN_STORAGE_KEY, plan);
  } catch {
    // ignore storage write failures
  }
}

/**
 * Charge le snapshot de facturation courant depuis la base MySQL pour l'organisation du compte.
 *
 * @param {DbClient} client Client de données front authentifié.
 * @param {AuthUser} user Utilisateur connecté.
 * @returns {Promise<BillingSnapshot>} Snapshot billing normalisé pour l'UI.
 * @throws {Error} Si l'organisation ou la lecture la base MySQL échoue.
 * @example
 * const billing = await loadBillingSnapshot(db, user);
 */
export async function loadBillingSnapshot(client: DbClient, user: AuthUser): Promise<BillingSnapshot> {
  const orgId = await ensureDefaultOrgForUser(client, user);
  if (!orgId) {
    throw new Error("Impossible de résoudre l'organisation du compte.");
  }

  const { data, error } = await client
    .from("org_billing_subscriptions")
    .select(
      "org_id, stripe_customer_id, stripe_subscription_id, stripe_checkout_session_id, stripe_price_id, stripe_product_id, plan_name, subscription_status, amount_cents, currency, billing_interval, cancel_at_period_end, current_period_end, next_billing_at, checkout_completed_at, latest_invoice_status, last_webhook_received_at",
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
 * @param {string} accessToken JWT de session la base MySQL du compte courant.
 * @param {{ returnPath?: string; cancelPath?: string; plan?: BillingPlanCode }} [payload] Paramètres de redirection front et plan ciblé.
 * @returns {Promise<{ url: string }>} URL externe Stripe à ouvrir immédiatement.
 * @throws {Error} Si l'API backend ou le réseau échoue.
 * @example
 * const checkout = await createCheckoutSession(session.access_token);
 */
export async function createCheckoutSession(
  accessToken: string,
  payload: { returnPath?: string; cancelPath?: string; plan?: BillingPlanCode } = {},
): Promise<{ url: string }> {
  return postBillingAction("/api/stripe-checkout", accessToken, payload);
}

/**
 * Demande au backend la création d'une session de portail client Stripe.
 *
 * @param {string} accessToken JWT de session la base MySQL du compte courant.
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

/**
 * Démarre (ou réinitialise) l'essai gratuit Bronze côté serveur — sans Stripe, sans CB.
 *
 * Le backend `POST /api/start-bronze-trial` écrit la ligne `org_billing_subscriptions`
 * avec `subscription_status='trialing'`, `bronze_trial_ends_at = now() + 7 jours` et
 * `current_period_end` aligné, pour que `resolveBillingAccessState()` reconnaisse
 * l'utilisateur comme `isTrialActive` jusqu'à échéance.
 *
 * @param {string} accessToken JWT de session la base MySQL du compte courant.
 * @returns {Promise<{ orgId: string; bronzeTrialEndsAt: string; currentPeriodEnd: string }>} Identifiant d'organisation et date de fin d'essai (ISO).
 * @throws {Error} Si l'API backend échoue ou renvoie un compte déjà abonné Stripe.
 * @example
 * const { bronzeTrialEndsAt } = await startBronzeTrial(session.access_token);
 */
export async function startBronzeTrial(
  accessToken: string,
): Promise<{ orgId: string; bronzeTrialEndsAt: string; currentPeriodEnd: string }> {
  const response = await fetch(`${API_BASE_URL}/api/start-bronze-trial`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({}),
  });

  if (!response.ok) {
    throw new Error(await parseBillingActionError(response));
  }

  const data = (await response.json()) as {
    ok?: boolean;
    orgId?: string;
    bronzeTrialEndsAt?: string;
    currentPeriodEnd?: string;
    error?: string;
  };

  if (!data.orgId || !data.bronzeTrialEndsAt) {
    throw new Error("Réponse serveur invalide pour le démarrage de l'essai Bronze.");
  }

  return {
    orgId: data.orgId,
    bronzeTrialEndsAt: data.bronzeTrialEndsAt,
    currentPeriodEnd: data.currentPeriodEnd ?? data.bronzeTrialEndsAt,
  };
}
