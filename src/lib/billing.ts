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

export type BillingPlanCode = "trial" | "starter_monthly" | "starter_yearly" | "pro_monthly" | "pro_yearly";

/** Formule commerciale : essai gratuit, Starter ou Pro. */
export type BillingPlanTierKey = "trial" | "starter" | "pro";
export type BillingCycle = "month" | "year";

export type BillingPlanOption = {
  code: BillingPlanCode;
  tier: BillingPlanTierKey;
  /** Nom court de la formule (« Starter », « Pro », « Essai gratuit »). */
  tierLabel: string;
  label: string;
  shortLabel: string;
  description: string;
  priceLabel: string;
  /** Prix TTC en AED pour la période (0 pour l'essai). */
  priceAed: number;
  interval: BillingCycle;
  badge: string;
  /** Points forts affichés sur les cartes de plans. */
  features: string[];
};

type BillingActionResponse = {
  ok?: boolean;
  url?: string;
  error?: string;
};

const BILLING_PLAN_CODES = new Set<BillingPlanCode>(["trial", "starter_monthly", "starter_yearly", "pro_monthly", "pro_yearly"]);

/** Anciens codes (avant Starter / Pro) : encore acceptés dans les liens et le stockage, convertis vers Starter. */
const LEGACY_PLAN_CODES: Record<string, BillingPlanCode> = {
  monthly_intro: "starter_monthly",
  monthly: "starter_monthly",
  yearly: "starter_yearly",
  annual: "starter_yearly",
};

const STARTER_FEATURES = [
  "Accès à la plateforme et QR code",
  "Gestion de la roue interactive",
  "Collecte d'avis Google illimitée",
  "Tableau de bord et statistiques",
  "Réponses automatiques aux avis limitées à 50 par mois",
];
const PRO_FEATURES = [
  "Plan Starter complet",
  "Réponses automatiques aux avis illimitées",
  "Support prioritaire via WhatsApp",
  "Kit physique offert : 30 supports inclus pour tout abonnement annuel",
];

/** Formate un montant en AED à la française (« 3 990 AED »). */
export function formatAed(amount: number): string {
  const decimals = Number.isInteger(amount) ? 0 : 2;
  return `${new Intl.NumberFormat("fr-FR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(amount)} AED`;
}

export const BILLING_PLAN_STORAGE_KEY = "revyu.billing.selectedPlan.v1";

export const BILLING_PLAN_OPTIONS: BillingPlanOption[] = [
  {
    code: "trial",
    tier: "trial",
    tierLabel: "Essai gratuit",
    label: "Essai gratuit 7 jours",
    shortLabel: "Essai 7 jours",
    description: "7 jours offerts, sans carte bancaire. Aucune bascule automatique.",
    priceLabel: "7 jours offerts, sans carte bancaire",
    priceAed: 0,
    interval: "month",
    badge: "Sans engagement",
    features: ["Toutes les fonctionnalités pendant 7 jours", "Sans carte bancaire", "Aucune bascule automatique"],
  },
  {
    code: "starter_monthly",
    tier: "starter",
    tierLabel: "Starter",
    label: "Starter mensuel",
    shortLabel: "Starter · mois",
    description: "L'essentiel pour collecter des avis et fidéliser, sans engagement.",
    priceLabel: `${formatAed(399)} par mois`,
    priceAed: 399,
    interval: "month",
    badge: "Sans engagement",
    features: STARTER_FEATURES,
  },
  {
    code: "starter_yearly",
    tier: "starter",
    tierLabel: "Starter",
    label: "Starter annuel",
    shortLabel: "Starter · an",
    description: "L'essentiel pour collecter des avis et fidéliser, 2 mois offerts.",
    priceLabel: `${formatAed(3990)} par an`,
    priceAed: 3990,
    interval: "year",
    badge: "2 mois offerts",
    features: STARTER_FEATURES,
  },
  {
    code: "pro_monthly",
    tier: "pro",
    tierLabel: "Pro",
    label: "Pro mensuel",
    shortLabel: "Pro · mois",
    description: "Réponses aux avis illimitées et support prioritaire.",
    priceLabel: `${formatAed(499)} par mois`,
    priceAed: 499,
    interval: "month",
    badge: "Recommandé",
    features: PRO_FEATURES,
  },
  {
    code: "pro_yearly",
    tier: "pro",
    tierLabel: "Pro",
    label: "Pro annuel",
    shortLabel: "Pro · an",
    description: "Réponses illimitées, support prioritaire et kit de 30 supports offert.",
    priceLabel: `${formatAed(4990)} par an`,
    priceAed: 4990,
    interval: "year",
    badge: "Recommandé",
    features: PRO_FEATURES,
  },
];

/** Code du plan pour une formule et une cadence (l'essai n'a pas de cadence). */
export function planCodeFor(tier: BillingPlanTierKey, cycle: BillingCycle): BillingPlanCode {
  if (tier === "trial") return "trial";
  return `${tier}_${cycle === "year" ? "yearly" : "monthly"}` as BillingPlanCode;
}

export function getBillingPlanOption(code: BillingPlanCode): BillingPlanOption {
  return BILLING_PLAN_OPTIONS.find((plan) => plan.code === code) ?? BILLING_PLAN_OPTIONS[0];
}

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

export type BillingPlanTier = "trial" | "starter" | "pro";

export type BillingPlanBadge = {
  tier: BillingPlanTier;
  label: string;
  /** Couleur Tailwind prête à coller sur la pastille. */
  className: string;
};

const BILLING_TIER_BADGES: Record<BillingPlanTier, BillingPlanBadge> = {
  trial: { tier: "trial", label: "Essai", className: "bg-nina-gold text-nina-bordeaux-ink" },
  starter: { tier: "starter", label: "Starter", className: "bg-nina-sand text-nina-bordeaux" },
  pro: { tier: "pro", label: "Pro", className: "bg-nina-bordeaux text-nina-card" },
};

/**
 * Formule d'un compte (Essai / Starter / Pro) à partir du statut et du nom du plan synchronisés.
 * Les anciens abonnements (« Premium », Silver, Gold…) sont affichés comme Starter.
 *
 * @returns {BillingPlanBadge | null} Badge prêt pour l'UI ou `null` sans abonnement exploitable.
 */
export function getPlanBadge(
  snapshot: Pick<BillingSnapshot, "subscriptionStatus" | "billingInterval"> & { planName?: string | null } | null,
): BillingPlanBadge | null {
  if (!snapshot) return null;
  const status = snapshot.subscriptionStatus?.trim() ?? "";
  if (status === "trialing") return BILLING_TIER_BADGES.trial;
  if (status === "active") {
    return /\bpro\b/i.test(snapshot.planName ?? "") ? BILLING_TIER_BADGES.pro : BILLING_TIER_BADGES.starter;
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
  // Abonnement annuel : seuls les plans annuels (pas de rétrogradation) ; mensuel : tous les plans payants.
  if (billingInterval === "year") return BILLING_PLAN_OPTIONS.filter((plan) => plan.interval === "year" && plan.tier !== "trial");
  if (billingInterval === "month") return BILLING_PLAN_OPTIONS.filter((plan) => plan.tier !== "trial");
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
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (BILLING_PLAN_CODES.has(normalized as BillingPlanCode)) return normalized as BillingPlanCode;
  return LEGACY_PLAN_CODES[normalized] ?? null;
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
  if (billingInterval === "year") return persistedPlan?.endsWith("_yearly") ? persistedPlan : "starter_yearly";
  if (billingInterval === "month") return persistedPlan ?? "starter_monthly";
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
