// Portage MySQL du module Stripe de l'ancienne API Vercel.
import { randomUUID } from "crypto";
import { query, queryOne } from "../../../lib/db.js";
import type { StripeWebhookEvent } from "./stripeWebhook.js";

type User = { id: string; email?: string | null; user_metadata?: Record<string, unknown> };

export function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

const BILLING_COLUMNS = [
  "org_id", "stripe_customer_id", "stripe_subscription_id", "stripe_checkout_session_id", "stripe_price_id",
  "stripe_product_id", "plan_name", "subscription_status", "amount_cents", "currency", "billing_interval",
  "cancel_at_period_end", "current_period_start", "current_period_end", "next_billing_at", "checkout_completed_at",
  "latest_invoice_id", "latest_invoice_status", "last_webhook_event_id", "last_webhook_event_type", "last_webhook_received_at",
];

function mapRow(row: Record<string, unknown> | null): BillingSubscriptionRow | null {
  if (!row) return null;
  const out: Record<string, unknown> = { ...row };
  for (const [key, value] of Object.entries(out)) {
    if (value instanceof Date) out[key] = value.toISOString();
  }
  out.cancel_at_period_end = Boolean(Number(out.cancel_at_period_end ?? 0));
  return out as BillingSubscriptionRow;
}

async function selectBillingBy(column: string, value: string): Promise<BillingSubscriptionRow | null> {
  const row = (await queryOne(`SELECT ${BILLING_COLUMNS.join(", ")} FROM org_billing_subscriptions WHERE \`${column}\` = ? LIMIT 1`, [value])) as
    | Record<string, unknown>
    | null;
  return mapRow(row);
}

function toDb(value: unknown): unknown {
  if (value === undefined) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) return new Date(value);
  return value;
}

async function upsertBillingRow(payload: Partial<BillingSubscriptionRow>): Promise<void> {
  const cols = Object.keys(payload).filter((c) => BILLING_COLUMNS.includes(c));
  await query(
    `INSERT INTO org_billing_subscriptions (id, ${cols.join(", ")}) VALUES (?, ${cols.map(() => "?").join(", ")})
     ON DUPLICATE KEY UPDATE ${cols.filter((c) => c !== "org_id").map((c) => `${c} = VALUES(${c})`).join(", ")}`,
    [randomUUID(), ...cols.map((c) => toDb((payload as Record<string, unknown>)[c]))],
  );
}

export type BillingSubscriptionRow = {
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
  current_period_start: string | null;
  current_period_end: string | null;
  next_billing_at: string | null;
  checkout_completed_at: string | null;
  latest_invoice_id: string | null;
  latest_invoice_status: string | null;
  last_webhook_event_id: string | null;
  last_webhook_event_type: string | null;
  last_webhook_received_at: string | null;
};

type StripeCheckoutSessionResponse = {
  id: string;
  url?: string | null;
};

type StripeBillingPortalResponse = {
  id: string;
  url?: string | null;
};

type StripeBillingConfig = {
  secretKey: string | null;
  /** Price IDs Stripe optionnels par plan payant (sinon prix créé à la volée dans Checkout). */
  priceIds: Partial<Record<PaidPlanCode, string>>;
  appOrigin: string | null;
  allowedOrigins: string[];
};

export type BillingPlanCode = "trial" | "starter_monthly" | "starter_yearly" | "pro_monthly" | "pro_yearly";
type PaidPlanCode = Exclude<BillingPlanCode, "trial">;

/** Anciens codes encore envoyés par d'anciens onglets ou liens : convertis vers Starter. */
const LEGACY_PLAN_CODES: Record<string, BillingPlanCode> = { monthly_intro: "starter_monthly", yearly: "starter_yearly" };

/**
 * Grille tarifaire (AED, TTC). `unitAmount` en fils (1 AED = 100 fils) comme l'attend Stripe.
 * Starter : 399 AED / mois ou 3 990 AED / an — Pro : 499 AED / mois ou 4 990 AED / an.
 */
export const PLAN_CATALOG: Record<PaidPlanCode, { label: string; planName: string; unitAmount: number; interval: "month" | "year"; envKey: string }> = {
  starter_monthly: { label: "Starter mensuel", planName: "Starter", unitAmount: 39900, interval: "month", envKey: "STRIPE_PRICE_ID_STARTER_MONTHLY" },
  starter_yearly: { label: "Starter annuel", planName: "Starter", unitAmount: 399000, interval: "year", envKey: "STRIPE_PRICE_ID_STARTER_YEARLY" },
  pro_monthly: { label: "Pro mensuel", planName: "Pro", unitAmount: 49900, interval: "month", envKey: "STRIPE_PRICE_ID_PRO_MONTHLY" },
  pro_yearly: { label: "Pro annuel", planName: "Pro", unitAmount: 499000, interval: "year", envKey: "STRIPE_PRICE_ID_PRO_YEARLY" },
};
const PLAN_CURRENCY = "aed";

/** Normalise un code de plan reçu du front (nouveaux codes ou anciens alias). */
export function normalizePlanCode(value: unknown): BillingPlanCode | null {
  if (typeof value !== "string") return null;
  if (value === "trial" || value in PLAN_CATALOG) return value as BillingPlanCode;
  return LEGACY_PLAN_CODES[value] ?? null;
}

function toObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function readString(value: unknown): string | null {
  return safeTrim(value);
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readBoolean(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function readUnixTimestampAsIso(value: unknown): string | null {
  const timestamp = readNumber(value);
  return timestamp == null ? null : new Date(timestamp * 1000).toISOString();
}

function readDefaultAppOrigin(): string | null {
  const appOrigin = sanitizeAppOrigin(process.env.APP_URL) ?? sanitizeAppOrigin(process.env.FRONTEND_URL);
  if (appOrigin) return appOrigin;

  const vercelUrl = safeTrim(process.env.VERCEL_URL);
  if (!vercelUrl) return null;
  return sanitizeAppOrigin(`https://${vercelUrl}`);
}

function normalizeInternalReturnPath(candidate: unknown, fallbackPath = "/settings"): string {
  if (typeof candidate !== "string") return fallbackPath;
  if (!candidate.startsWith("/")) return fallbackPath;
  if (candidate.startsWith("//")) return fallbackPath;
  if (candidate.includes("://")) return fallbackPath;
  if (candidate.includes("\\") || candidate.includes("\n") || candidate.includes("\r")) return fallbackPath;
  return candidate;
}

function getObjectMetadata(value: Record<string, unknown>): Record<string, unknown> {
  return toObject(value.metadata) ?? {};
}

function readMetadataOrgId(value: Record<string, unknown>): string | null {
  const metadata = getObjectMetadata(value);
  return readString(metadata.org_id) ?? readString(metadata.orgId);
}

function readSubscriptionPrice(value: Record<string, unknown>): Record<string, unknown> | null {
  const items = toObject(value.items);
  const data = Array.isArray(items?.data) ? items.data : [];
  const firstItem = toObject(data[0]);
  return toObject(firstItem?.price);
}

function readInvoicePrice(value: Record<string, unknown>): Record<string, unknown> | null {
  const lines = toObject(value.lines);
  const data = Array.isArray(lines?.data) ? lines.data : [];
  const firstLine = toObject(data[0]);
  return toObject(firstLine?.price);
}

function readInvoicePeriodEnd(value: Record<string, unknown>): string | null {
  const lines = toObject(value.lines);
  const data = Array.isArray(lines?.data) ? lines.data : [];
  const firstLine = toObject(data[0]);
  const period = toObject(firstLine?.period);
  return readUnixTimestampAsIso(period?.end);
}

function mergeTrackingFields(event: StripeWebhookEvent): Pick<
  BillingSubscriptionRow,
  "last_webhook_event_id" | "last_webhook_event_type" | "last_webhook_received_at"
> {
  return {
    last_webhook_event_id: event.id,
    last_webhook_event_type: event.type,
    last_webhook_received_at: event.created ? new Date(event.created * 1000).toISOString() : new Date().toISOString(),
  };
}

/**
 * Charge la configuration billing Stripe depuis les variables d'environnement supportées.
 *
 * @returns {StripeBillingConfig} Configuration normalisée prête pour les helpers Checkout/Portal, avec support des alias Vercel `STRIPE_PRICE_MONTHLY` et `STRIPE_PRICE_YEARLY`.
 * @throws {never} Ne lève pas d'erreur ; la validation fine est réalisée plus tard.
 * @example
 * const config = readStripeBillingConfig();
 */
function readStripeBillingConfig(): StripeBillingConfig {
  return {
    secretKey: safeTrim(process.env.STRIPE_SECRET_KEY),
    priceIds: Object.fromEntries(
      (Object.keys(PLAN_CATALOG) as PaidPlanCode[])
        .map((code) => [code, safeTrim(process.env[PLAN_CATALOG[code].envKey])])
        .filter(([, id]) => Boolean(id)),
    ) as Partial<Record<PaidPlanCode, string>>,
    appOrigin: readDefaultAppOrigin(),
    allowedOrigins: parseConfiguredAppOrigins(process.env.APP_ORIGINS),
  };
}

/**
 * Ajoute la ligne d'abonnement du plan dans les paramètres Checkout : price ID configuré
 * (`STRIPE_PRICE_ID_STARTER_MONTHLY`…) s'il existe, sinon prix AED créé à la volée (`price_data`).
 */
function appendPlanLineItem(params: URLSearchParams, config: StripeBillingConfig, plan: PaidPlanCode): void {
  const priceId = config.priceIds[plan];
  if (priceId) {
    params.set("line_items[0][price]", priceId);
  } else {
    const entry = PLAN_CATALOG[plan];
    params.set("line_items[0][price_data][currency]", PLAN_CURRENCY);
    params.set("line_items[0][price_data][unit_amount]", String(entry.unitAmount));
    params.set("line_items[0][price_data][recurring][interval]", entry.interval);
    params.set("line_items[0][price_data][product_data][name]", `Nina ${entry.planName}`);
  }
  params.set("line_items[0][quantity]", "1");
}

function appendQueryParam(path: string, key: string, value: string): string {
  return `${path}${path.includes("?") ? "&" : "?"}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

function getPlanLabel(plan: BillingPlanCode): string {
  return plan === "trial" ? "Essai gratuit 7 jours" : PLAN_CATALOG[plan].label;
}

async function stripeApiRequest<T>(path: string, body: URLSearchParams): Promise<T> {
  const config = readStripeBillingConfig();
  if (!config.secretKey) {
    throw new Error("Missing STRIPE_SECRET_KEY.");
  }

  const response = await fetch(`https://api.stripe.com/v1${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  const responseText = await response.text();
  let payload: Record<string, unknown> | null = null;

  try {
    payload = responseText ? (JSON.parse(responseText) as Record<string, unknown>) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errorPayload = toObject(payload?.error);
    const message = readString(errorPayload?.message) ?? readString(payload?.message) ?? "Stripe request failed.";
    throw new Error(message);
  }

  return (payload ?? {}) as T;
}

async function stripeApiGet<T>(path: string): Promise<T> {
  const config = readStripeBillingConfig();
  if (!config.secretKey) throw new Error("Missing STRIPE_SECRET_KEY.");
  const response = await fetch(`https://api.stripe.com/v1${path}`, {
    headers: { Authorization: `Bearer ${config.secretKey}` },
  });
  const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok) {
    const message = readString(toObject(payload?.error)?.message) ?? "Stripe request failed.";
    throw new Error(message);
  }
  return (payload ?? {}) as T;
}

/**
 * Nettoie et valide une origine d'application HTTP(S).
 *
 * @param {unknown} value Valeur brute à normaliser.
 * @returns {string | null} Origine valide sans slash final, sinon `null`.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * sanitizeAppOrigin("https://app.revyu.fr/");
 */
export function sanitizeAppOrigin(value: unknown): string | null {
  const trimmed = safeTrim(value);
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/**
 * Parse une liste d'origines d'application et supprime les doublons.
 *
 * @param {unknown} value Chaîne source issue de l'environnement.
 * @returns {string[]} Origines valides prêtes pour une allowlist.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * parseConfiguredAppOrigins("https://app.revyu.fr, https://preview.revyu.fr");
 */
export function parseConfiguredAppOrigins(value: unknown): string[] {
  if (typeof value !== "string") return [];

  return value
    .split(/[\s,]+/)
    .map((entry) => sanitizeAppOrigin(entry))
    .filter((entry): entry is string => Boolean(entry))
    .filter((entry, index, list) => list.indexOf(entry) === index);
}

/**
 * Détermine l'origine autorisée à utiliser pour les redirections Stripe.
 *
 * @param {Record<string, string | string[] | undefined>} headers Headers HTTP entrants.
 * @param {string | null} fallbackOrigin Origine de secours configurée côté serveur.
 * @param {string[]} [allowedOrigins=[]] Allowlist optionnelle d'origines acceptées.
 * @returns {string | null} Origine validée, sinon `null`.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * resolveAppOriginFromHeaders({ origin: "https://app.revyu.fr" }, "https://app.revyu.fr", ["https://app.revyu.fr"]);
 */
export function resolveAppOriginFromHeaders(
  headers: Record<string, string | string[] | undefined>,
  fallbackOrigin: string | null,
  allowedOrigins: string[] = [],
): string | null {
  const normalizedAllowedOrigins = allowedOrigins
    .map((origin) => sanitizeAppOrigin(origin))
    .filter((origin): origin is string => Boolean(origin));

  const pickOrigin = (value: string | null): string | null => {
    if (!value) return null;
    if (normalizedAllowedOrigins.length === 0) return value;
    return normalizedAllowedOrigins.includes(value) ? value : null;
  };

  const rawOrigin = Array.isArray(headers.origin) ? headers.origin[0] : headers.origin;
  const allowedOrigin = pickOrigin(sanitizeAppOrigin(rawOrigin));
  if (allowedOrigin) return allowedOrigin;

  const host =
    readString(Array.isArray(headers["x-forwarded-host"]) ? headers["x-forwarded-host"][0] : headers["x-forwarded-host"]) ??
    readString(Array.isArray(headers.host) ? headers.host[0] : headers.host);
  const proto =
    readString(Array.isArray(headers["x-forwarded-proto"]) ? headers["x-forwarded-proto"][0] : headers["x-forwarded-proto"]) ??
    (host?.startsWith("localhost") || host?.startsWith("127.0.0.1") ? "http" : "https");

  if (host) {
    const reconstructed = pickOrigin(sanitizeAppOrigin(`${proto}://${host}`));
    if (reconstructed) return reconstructed;
  }

  return pickOrigin(sanitizeAppOrigin(fallbackOrigin));
}

/**
 * Résout l'organisation par défaut du compte connecté (MySQL).
 *
 * @param {User} user Utilisateur connecté.
 * @returns {Promise<string | null>} Identifiant d'organisation disponible pour la facturation.
 * @throws {never} Retourne `null` si la résolution échoue.
 * @example
 * const orgId = await resolveOrgIdForUser(user);
 */
export async function resolveOrgIdForUser(user: User): Promise<string | null> {
  const row = (await queryOne("SELECT org_id FROM memberships WHERE user_id = ? ORDER BY created_at ASC LIMIT 1", [user.id])) as
    | { org_id: string }
    | null;
  return row?.org_id ?? null;
}

export async function loadBillingSubscriptionForOrg(orgId: string): Promise<BillingSubscriptionRow | null> {
  return selectBillingBy("org_id", orgId);
}

/**
 * Crée une session Stripe Checkout pour l'organisation courante.
 *
 * @param {{ user: User; orgId: string; headers: Record<string, string | string[] | undefined>; customerId?: string | null; returnPath?: string | null; cancelPath?: string | null; plan?: BillingPlanCode }} input Paramètres métier de la session.
 * @returns {Promise<{ id: string; url: string }>} Identifiant et URL de redirection Stripe.
 * @throws {Error} Si la configuration Stripe ou l'origine applicative sont absentes.
 * @example
 * const checkout = await createStripeCheckoutSession({ user, orgId, headers: req.headers });
 */
export async function createStripeCheckoutSession(input: {
  user: User;
  orgId: string;
  headers: Record<string, string | string[] | undefined>;
  customerId?: string | null;
  returnPath?: string | null;
  cancelPath?: string | null;
  plan?: BillingPlanCode;
}): Promise<{ id: string; url: string }> {
  const config = readStripeBillingConfig();
  const appOrigin = resolveAppOriginFromHeaders(input.headers, config.appOrigin, config.allowedOrigins);
  if (!appOrigin) {
    throw new Error("Missing APP_URL/FRONTEND_URL or request origin.");
  }

  const plan: BillingPlanCode = normalizePlanCode(input.plan) ?? "trial";
  // L'essai passé par Stripe utilise le plan Starter mensuel avec 7 jours offerts.
  const billedPlan: PaidPlanCode = plan === "trial" ? "starter_monthly" : plan;
  const planName = PLAN_CATALOG[billedPlan].planName;
  const returnPath = normalizeInternalReturnPath(input.returnPath ?? "/settings");
  const cancelPath = normalizeInternalReturnPath(input.cancelPath ?? input.returnPath ?? "/settings");
  const params = new URLSearchParams();
  params.set("mode", "subscription");
  // {CHECKOUT_SESSION_ID} est remplacé par Stripe (non encodé) : le front relit la session au retour.
  params.set("success_url", `${appOrigin}${appendQueryParam(returnPath, "billing", "success")}&session_id={CHECKOUT_SESSION_ID}`);
  params.set("cancel_url", `${appOrigin}${appendQueryParam(cancelPath, "billing", "cancelled")}`);
  appendPlanLineItem(params, config, billedPlan);
  params.set("client_reference_id", input.orgId);
  params.set("metadata[org_id]", input.orgId);
  params.set("metadata[user_id]", input.user.id);
  params.set("metadata[plan_code]", plan);
  params.set("metadata[plan_name]", planName);
  params.set("metadata[plan_label]", getPlanLabel(plan));
  params.set("subscription_data[metadata][org_id]", input.orgId);
  params.set("subscription_data[metadata][user_id]", input.user.id);
  params.set("subscription_data[metadata][plan_code]", plan);
  params.set("subscription_data[metadata][plan_name]", planName);

  if (input.user.email) {
    params.set("metadata[user_email]", input.user.email);
    params.set("subscription_data[metadata][user_email]", input.user.email);
  }

  const normalizedCustomerId = readString(input.customerId);
  if (normalizedCustomerId) {
    params.set("customer", normalizedCustomerId);
  } else if (input.user.email) {
    params.set("customer_email", input.user.email);
  }

  if (plan === "trial") {
    // Essai 7 jours: Stripe crée une souscription Starter avec trial_period_days=7
    // Après 7j, Stripe facturera automatiquement le montant Starter (399 AED/mois)
    // Configuration requise: Dashboard Stripe → Products → Starter Monthly → Billing
    params.set("subscription_data[trial_period_days]", "7");
  }

  const session = await stripeApiRequest<StripeCheckoutSessionResponse>("/checkout/sessions", params);
  const checkoutUrl = readString(session.url);
  if (!checkoutUrl) {
    throw new Error("Stripe checkout session missing URL.");
  }

  return {
    id: session.id,
    url: checkoutUrl,
  };
}

/**
 * Crée une session de portail client Stripe pour l'organisation courante.
 *
 * @param {{ customerId: string; headers: Record<string, string | string[] | undefined>; returnPath?: string | null }} input Paramètres métier de la session de portail.
 * @returns {Promise<{ id: string; url: string }>} Identifiant et URL du portail Stripe.
 * @throws {Error} Si la configuration Stripe ou l'origine applicative sont absentes.
 * @example
 * const portal = await createStripePortalSession({ customerId: "cus_123", headers: req.headers });
 */
export async function createStripePortalSession(input: {
  customerId: string;
  headers: Record<string, string | string[] | undefined>;
  returnPath?: string | null;
}): Promise<{ id: string; url: string }> {
  const config = readStripeBillingConfig();
  const appOrigin = resolveAppOriginFromHeaders(input.headers, config.appOrigin, config.allowedOrigins);
  if (!appOrigin) {
    throw new Error("Missing APP_URL/FRONTEND_URL or request origin.");
  }

  const params = new URLSearchParams();
  params.set("customer", input.customerId);
  params.set(
    "return_url",
    `${appOrigin}${appendQueryParam(normalizeInternalReturnPath(input.returnPath ?? "/settings"), "billing", "portal")}`,
  );

  const session = await stripeApiRequest<StripeBillingPortalResponse>("/billing_portal/sessions", params);
  const portalUrl = readString(session.url);
  if (!portalUrl) {
    throw new Error("Stripe billing portal session missing URL.");
  }

  return {
    id: session.id,
    url: portalUrl,
  };
}

async function findBillingSubscriptionByStripeRefs(refs: {
  customerId?: string | null;
  subscriptionId?: string | null;
}): Promise<BillingSubscriptionRow | null> {
  const subscriptionId = readString(refs.subscriptionId);
  if (subscriptionId) {
    const row = await selectBillingBy("stripe_subscription_id", subscriptionId);
    if (row) return row;
  }
  const customerId = readString(refs.customerId);
  if (customerId) {
    const row = await selectBillingBy("stripe_customer_id", customerId);
    if (row) return row;
  }
  return null;
}

function buildCheckoutPayload(
  event: StripeWebhookEvent,
  object: Record<string, unknown>,
  orgId: string,
  existing: BillingSubscriptionRow | null,
): Partial<BillingSubscriptionRow> {
  const paymentStatus = readString(object.payment_status);

  return {
    org_id: orgId,
    stripe_customer_id: readString(object.customer) ?? existing?.stripe_customer_id ?? null,
    stripe_subscription_id: readString(object.subscription) ?? existing?.stripe_subscription_id ?? null,
    stripe_checkout_session_id: readString(object.id) ?? existing?.stripe_checkout_session_id ?? null,
    plan_name: readString(getObjectMetadata(object).plan_name) ?? existing?.plan_name ?? "Starter",
    // `object.status` est le statut de la session Checkout ("complete"), pas celui de l'abonnement.
    subscription_status:
      event.type === "checkout.session.async_payment_failed"
        ? "incomplete"
        : existing?.subscription_status && existing.subscription_status !== "complete"
          ? existing.subscription_status
          : paymentStatus === "paid"
            ? "active"
            : "incomplete",
    amount_cents: existing?.amount_cents ?? readNumber(object.amount_total) ?? null,
    currency: readString(object.currency) ?? existing?.currency ?? null,
    latest_invoice_id: readString(object.invoice) ?? existing?.latest_invoice_id ?? null,
    latest_invoice_status: paymentStatus ?? existing?.latest_invoice_status ?? null,
    checkout_completed_at:
      event.type === "checkout.session.completed"
        ? mergeTrackingFields(event).last_webhook_received_at
        : existing?.checkout_completed_at ?? null,
    ...mergeTrackingFields(event),
  };
}

function buildSubscriptionPayload(
  event: StripeWebhookEvent,
  object: Record<string, unknown>,
  orgId: string,
  existing: BillingSubscriptionRow | null,
): Partial<BillingSubscriptionRow> {
  const price = readSubscriptionPrice(object);
  const recurring = toObject(price?.recurring);
  const interval = readString(recurring?.interval) ?? existing?.billing_interval ?? null;
  const nextPlanName = derivePlanNameFromInterval(interval) ?? derivePlanNameFromInterval(existing?.billing_interval ?? null);
  const item = toObject((Array.isArray(toObject(object.items)?.data) ? (toObject(object.items)!.data as unknown[]) : [])[0]);
  const periodStart = readUnixTimestampAsIso(object.current_period_start) ?? readUnixTimestampAsIso(item?.current_period_start);
  const periodEnd =
    readUnixTimestampAsIso(object.current_period_end) ?? readUnixTimestampAsIso(item?.current_period_end) ?? readUnixTimestampAsIso(object.trial_end);

  return {
    org_id: orgId,
    stripe_customer_id: readString(object.customer) ?? existing?.stripe_customer_id ?? null,
    stripe_subscription_id: readString(object.id) ?? existing?.stripe_subscription_id ?? null,
    stripe_price_id: readString(price?.id) ?? existing?.stripe_price_id ?? null,
    stripe_product_id: readString(price?.product) ?? existing?.stripe_product_id ?? null,
    plan_name:
      readString(price?.nickname) ?? readString(getObjectMetadata(object).plan_name) ?? nextPlanName ?? existing?.plan_name ?? "Starter",
    subscription_status:
      readString(object.status) ?? (event.type === "customer.subscription.deleted" ? "canceled" : existing?.subscription_status ?? "inactive"),
    amount_cents: readNumber(price?.unit_amount) ?? existing?.amount_cents ?? null,
    currency: readString(price?.currency) ?? existing?.currency ?? null,
    billing_interval: interval,
    cancel_at_period_end: readBoolean(object.cancel_at_period_end) ?? existing?.cancel_at_period_end ?? false,
    current_period_start: periodStart ?? existing?.current_period_start ?? null,
    current_period_end: periodEnd ?? existing?.current_period_end ?? null,
    next_billing_at: periodEnd ?? existing?.next_billing_at ?? null,
    latest_invoice_id: readString(object.latest_invoice) ?? existing?.latest_invoice_id ?? null,
    checkout_completed_at: existing?.checkout_completed_at ?? mergeTrackingFields(event).last_webhook_received_at,
    ...mergeTrackingFields(event),
  };
}

function buildInvoicePayload(
  event: StripeWebhookEvent,
  object: Record<string, unknown>,
  orgId: string,
  existing: BillingSubscriptionRow | null,
): Partial<BillingSubscriptionRow> {
  const price = readInvoicePrice(object);
  const recurring = toObject(price?.recurring);
  const interval = readString(recurring?.interval) ?? existing?.billing_interval ?? null;
  const nextPlanName = derivePlanNameFromInterval(interval) ?? derivePlanNameFromInterval(existing?.billing_interval ?? null);
  const invoiceStatus = readString(object.status) ?? (event.type === "invoice.payment_succeeded" ? "paid" : "open");
  const periodStart = readInvoicePeriodStart(object);
  const periodEnd = readInvoicePeriodEnd(object) ?? readUnixTimestampAsIso(object.period_end);

  return {
    org_id: orgId,
    stripe_customer_id: readString(object.customer) ?? existing?.stripe_customer_id ?? null,
    stripe_subscription_id: readString(object.subscription) ?? existing?.stripe_subscription_id ?? null,
    stripe_price_id: readString(price?.id) ?? existing?.stripe_price_id ?? null,
    stripe_product_id: readString(price?.product) ?? existing?.stripe_product_id ?? null,
    plan_name:
      readString(price?.nickname) ?? readString(getObjectMetadata(object).plan_name) ?? nextPlanName ?? existing?.plan_name ?? "Starter",
    subscription_status:
      event.type === "invoice.payment_failed"
        ? "past_due"
        : existing?.subscription_status ?? "active",
    amount_cents:
      readNumber(price?.unit_amount) ?? readNumber(object.amount_paid) ?? readNumber(object.amount_due) ?? existing?.amount_cents ?? null,
    currency: readString(object.currency) ?? readString(price?.currency) ?? existing?.currency ?? null,
    billing_interval: interval,
    cancel_at_period_end: existing?.cancel_at_period_end ?? false,
    current_period_start: periodStart ?? existing?.current_period_start ?? null,
    current_period_end: periodEnd ?? existing?.current_period_end ?? null,
    next_billing_at: periodEnd ?? readInvoiceNextBillingAt(object) ?? existing?.next_billing_at ?? null,
    latest_invoice_id: readString(object.id) ?? existing?.latest_invoice_id ?? null,
    latest_invoice_status: invoiceStatus,
    checkout_completed_at: existing?.checkout_completed_at ?? mergeTrackingFields(event).last_webhook_received_at,
    ...mergeTrackingFields(event),
  };
}

/**
 * Déduit un nom de plan français à partir de l'intervalle de facturation Stripe.
 * Note: maintenant obsolète, utiliser les métadonnées Stripe plan_name directement.
 *
 * @param {string | null} interval Valeur brute de `price.recurring.interval` ou `billing_interval`.
 * @returns {string | null} Libellé interne (`"Starter mensuel"`, `"Starter annuel"`, etc.) ou `null` si indéterminé.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * derivePlanNameFromInterval("year"); // "Starter annuel"
 */
function derivePlanNameFromInterval(interval: string | null): string | null {
  const normalized = (interval ?? "").trim().toLowerCase();
  if (normalized === "year" || normalized === "annuel") return "Starter annuel";
  if (normalized === "month" || normalized === "mensuel") return "Starter mensuel";
  return null;
}

function readInvoicePeriodStart(value: Record<string, unknown>): string | null {
  const lines = toObject(value.lines);
  const data = Array.isArray(lines?.data) ? lines.data : [];
  const firstLine = toObject(data[0]);
  const period = toObject(firstLine?.period);
  return readUnixTimestampAsIso(period?.start);
}

function readInvoiceNextBillingAt(value: Record<string, unknown>): string | null {
  const subscriptionDetails = toObject(value.parent_subscription_details);
  if (subscriptionDetails) {
    const nextBilling = readUnixTimestampAsIso(subscriptionDetails.next_billing_at);
    if (nextBilling) return nextBilling;
  }

  const lines = toObject(value.lines);
  const data = Array.isArray(lines?.data) ? lines.data : [];
  const firstLine = toObject(data[0]);
  const period = toObject(firstLine?.period);
  return readUnixTimestampAsIso(period?.end);
}

function isStaleWebhookEvent(event: StripeWebhookEvent, existing: BillingSubscriptionRow | null): boolean {
  if (!existing?.last_webhook_received_at || !event.created) {
    return false;
  }

  const lastReceivedAt = Date.parse(existing.last_webhook_received_at);
  if (!Number.isFinite(lastReceivedAt)) {
    return false;
  }

  return event.created * 1000 < lastReceivedAt;
}

/**
 * Synchronise l'état de facturation Stripe vers MySQL à partir du webhook signé.
 *
 * @param {StripeWebhookEvent} event Événement Stripe déjà authentifié.
 * @returns {Promise<{ synced: boolean; orgId: string | null }>} Résultat de synchronisation utilisé pour l'observabilité.
 * @throws {Error} Si la configuration service role manque ou si l'upsert échoue.
 * @example
 * const result = await syncStripeWebhookEvent(event);
 */
export async function syncStripeWebhookEvent(event: StripeWebhookEvent): Promise<{ synced: boolean; orgId: string | null }> {
  const object = toObject(event.data.object);
  if (!object) {
    return { synced: false, orgId: null };
  }

  const refs = {
    customerId: readString(object.customer),
    subscriptionId: event.type.startsWith("customer.subscription") ? readString(object.id) : readString(object.subscription),
  };
  let existing = await findBillingSubscriptionByStripeRefs(refs);
  const orgId = readMetadataOrgId(object) ?? readString(object.client_reference_id) ?? existing?.org_id ?? null;

  if (!orgId) {
    return { synced: false, orgId: null };
  }

  if (!existing) {
    existing = await loadBillingSubscriptionForOrg(orgId).catch(() => null);
  }

  if (isStaleWebhookEvent(event, existing)) {
    return { synced: false, orgId };
  }

  let payload: Partial<BillingSubscriptionRow> | null = null;
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_failed") {
    payload = buildCheckoutPayload(event, object, orgId, existing);
  } else if (event.type.startsWith("customer.subscription")) {
    payload = buildSubscriptionPayload(event, object, orgId, existing);
  } else if (event.type === "invoice.payment_succeeded" || event.type === "invoice.payment_failed") {
    payload = buildInvoicePayload(event, object, orgId, existing);
  }

  if (!payload) {
    return { synced: false, orgId };
  }

  await upsertBillingRow(payload);

  const subscriptionId = readString(payload.stripe_subscription_id);
  if (event.type === "checkout.session.completed" && subscriptionId) {
    await refreshSubscriptionFromStripe(orgId, subscriptionId).catch((error) =>
      console.error("stripe: refresh after checkout failed", error),
    );
  }

  return { synced: true, orgId };
}

/** Relit l'abonnement directement chez Stripe et met la ligne MySQL à jour (rattrape les webhooks manqués). */
export async function refreshSubscriptionFromStripe(orgId: string, subscriptionId: string): Promise<void> {
  const subscription = await stripeApiGet<Record<string, unknown>>(`/subscriptions/${encodeURIComponent(subscriptionId)}`);
  const existing = await loadBillingSubscriptionForOrg(orgId).catch(() => null);
  const event = { id: `refresh_${Date.now()}`, type: "customer.subscription.updated", created: Math.floor(Date.now() / 1000), data: { object: subscription } } as StripeWebhookEvent;
  await upsertBillingRow(buildSubscriptionPayload(event, subscription, orgId, existing));
}

/**
 * Relit une session Checkout chez Stripe au retour du paiement et synchronise l'abonnement en base,
 * sans attendre le webhook (qui peut arriver en retard ou être mal configuré).
 * La session doit appartenir à l'organisation de l'utilisateur et être terminée.
 */
export async function syncCheckoutSessionFromStripe(sessionId: string, orgId: string): Promise<{ synced: boolean }> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) throw new Error("Session Stripe invalide.");
  const session = await stripeApiGet<Record<string, unknown>>(`/checkout/sessions/${encodeURIComponent(sessionId)}`);
  const sessionOrgId = readMetadataOrgId(session) ?? readString(session.client_reference_id);
  if (sessionOrgId !== orgId) throw new Error("Cette session Stripe n'appartient pas à ce compte.");
  if (readString(session.status) !== "complete") return { synced: false };
  const event = {
    id: `return_${sessionId}`,
    type: "checkout.session.completed",
    created: Math.floor(Date.now() / 1000),
    data: { object: session },
  } as StripeWebhookEvent;
  const result = await syncStripeWebhookEvent(event);
  return { synced: result.synced };
}

/**
 * Sans identifiant de session (retour d'un ancien lien) : retrouve chez Stripe l'abonnement le plus
 * récent créé pour cette organisation (metadata org_id) et le synchronise.
 */
export async function syncLatestSubscriptionForOrg(orgId: string): Promise<{ synced: boolean }> {
  const query = encodeURIComponent(`metadata['org_id']:'${orgId.replace(/'/g, "")}'`);
  const result = await stripeApiGet<{ data?: Array<Record<string, unknown>> }>(`/subscriptions/search?query=${query}&limit=10`);
  const latest = (result.data ?? [])
    .filter((subscription) => readString(subscription.id))
    .sort((a, b) => Number(b.created ?? 0) - Number(a.created ?? 0))[0];
  if (!latest) return { synced: false };
  await refreshSubscriptionFromStripe(orgId, readString(latest.id)!);
  return { synced: true };
}

export type PaidInvoice = {
  id: string;
  number: string | null;
  paidAt: string | null;
  amountCents: number;
  currency: string;
  description: string | null;
  hostedUrl: string | null;
  pdfUrl: string | null;
};

/** Factures payées d'un client Stripe, de la plus récente à la plus ancienne (100 au plus). */
export async function listPaidInvoices(customerId: string): Promise<PaidInvoice[]> {
  const result = await stripeApiGet<{ data?: Array<Record<string, unknown>> }>(
    `/invoices?customer=${encodeURIComponent(customerId)}&status=paid&limit=100`,
  );
  return (result.data ?? [])
    .map((invoice) => {
      const transitions = toObject(invoice.status_transitions);
      const lines = toObject(invoice.lines);
      const firstLine = toObject(Array.isArray(lines?.data) ? (lines!.data as unknown[])[0] : null);
      return {
        id: readString(invoice.id) ?? "",
        number: readString(invoice.number),
        paidAt: readUnixTimestampAsIso(transitions?.paid_at) ?? readUnixTimestampAsIso(invoice.created),
        amountCents: readNumber(invoice.amount_paid) ?? 0,
        currency: readString(invoice.currency) ?? "aed",
        description: readString(firstLine?.description) ?? readString(invoice.description),
        hostedUrl: readString(invoice.hosted_invoice_url),
        pdfUrl: readString(invoice.invoice_pdf),
      };
    })
    .filter((invoice) => invoice.id)
    .sort((a, b) => (b.paidAt ?? "").localeCompare(a.paidAt ?? ""));
}
