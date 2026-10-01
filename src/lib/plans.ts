/**
 * Catalogue des formules Nina (sans dépendance) : partagé par l'onboarding, les réglages et la landing.
 * Prix TTC en AED : essai gratuit 7 jours, Starter 399 / 3 990, Pro 499 / 4 990.
 */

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

/** Anciens codes (avant Starter / Pro) : encore acceptés dans les liens et le stockage, convertis vers Starter. */
export const LEGACY_PLAN_CODES: Record<string, BillingPlanCode> = {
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
const PRO_AUTO_REPLIES = "Réponses automatiques aux avis illimitées";
const PRO_PHYSICAL_KIT = "Kit physique offert : 30 supports inclus pour tout abonnement annuel";
const PRO_FEATURES = ["Plan Starter complet", PRO_AUTO_REPLIES, "Support prioritaire via WhatsApp", PRO_PHYSICAL_KIT];

/** Avantages annoncés mais pas encore livrés : affichés avec la mention « Bientôt disponible ». */
const COMING_SOON_FEATURES = new Set([PRO_AUTO_REPLIES, PRO_PHYSICAL_KIT]);
export function isComingSoonFeature(feature: string): boolean {
  return COMING_SOON_FEATURES.has(feature);
}

/** Formate un montant en AED à la française (« 3 990 AED »). */
export function formatAed(amount: number): string {
  const decimals = Number.isInteger(amount) ? 0 : 2;
  return `${new Intl.NumberFormat("fr-FR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(amount)} AED`;
}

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
