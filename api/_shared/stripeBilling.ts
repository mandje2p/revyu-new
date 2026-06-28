import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

import { safeTrim } from "./phoneVerification.js";
import type { StripeWebhookEvent } from "./stripeWebhook.js";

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
  defaultPriceId: string | null;
  monthlyPriceId: string | null;
  yearlyPriceId: string | null;
  monthlyIntroCouponId: string | null;
  appOrigin: string | null;
  allowedOrigins: string[];
};

export type BillingPlanCode = "trial" | "monthly_intro" | "yearly";

const BILLING_SELECT_COLUMNS =
  "org_id, stripe_customer_id, stripe_subscription_id, stripe_checkout_session_id, stripe_price_id, stripe_product_id, plan_name, subscription_status, amount_cents, currency, billing_interval, cancel_at_period_end, current_period_start, current_period_end, next_billing_at, checkout_completed_at, latest_invoice_id, latest_invoice_status, last_webhook_event_id, last_webhook_event_type, last_webhook_received_at";

function readServiceRoleKey(): string | null {
  return safeTrim(process.env.SERVICE_ROLE_KEY) ?? safeTrim(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

function readSupabaseUrl(): string | null {
  return safeTrim(process.env.SUPABASE_URL) ?? safeTrim(process.env.VITE_SUPABASE_URL);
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

function inferOrgNameFromUser(user: User): string {
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const candidates = [
    readString(metadata.businessName),
    readString(metadata.business_name),
    readString(metadata.full_name),
    typeof user.email === "string" ? user.email.split("@")[0] : null,
  ].filter((value): value is string => Boolean(value));

  return candidates[0] ?? "Mon organisation";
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
    defaultPriceId: safeTrim(process.env.STRIPE_PRICE_ID) ?? safeTrim(process.env.STRIPE_PRICE),
    monthlyPriceId: safeTrim(process.env.STRIPE_PRICE_ID_MONTHLY) ?? safeTrim(process.env.STRIPE_PRICE_MONTHLY),
    yearlyPriceId: safeTrim(process.env.STRIPE_PRICE_ID_YEARLY) ?? safeTrim(process.env.STRIPE_PRICE_YEARLY),
    monthlyIntroCouponId:
      safeTrim(process.env.STRIPE_COUPON_ID_MONTHLY_INTRO) ?? safeTrim(process.env.STRIPE_COUPON_ID_MONTHLY_PROMO),
    appOrigin: readDefaultAppOrigin(),
    allowedOrigins: parseConfiguredAppOrigins(process.env.APP_ORIGINS),
  };
}

/**
 * Résout le price id Stripe à utiliser selon le plan demandé.
 *
 * @param {StripeBillingConfig} config Configuration Stripe chargée depuis l'environnement.
 * @param {BillingPlanCode} plan Plan demandé par le frontend.
 * @returns {string} Price id Stripe à injecter dans Checkout après prise en compte des aliases `STRIPE_PRICE_*`.
 * @throws {Error} Si aucun price id compatible n'est configuré pour le plan ciblé.
 * @example
 * resolveStripePriceForPlan(config, "trial");
 */
function resolveStripePriceForPlan(config: StripeBillingConfig, plan: BillingPlanCode): string {
  if (plan === "yearly") {
    const yearlyPriceId = config.yearlyPriceId ?? (config.defaultPriceId && !config.monthlyPriceId ? config.defaultPriceId : null);
    if (yearlyPriceId) return yearlyPriceId;
    throw new Error("Missing STRIPE_PRICE_ID_YEARLY or STRIPE_PRICE_YEARLY.");
  }

  const monthlyPriceId = config.monthlyPriceId ?? config.defaultPriceId;
  if (monthlyPriceId) return monthlyPriceId;
  throw new Error("Missing STRIPE_PRICE_ID, STRIPE_PRICE, STRIPE_PRICE_ID_MONTHLY, or STRIPE_PRICE_MONTHLY.");
}

function appendQueryParam(path: string, key: string, value: string): string {
  return `${path}${path.includes("?") ? "&" : "?"}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

function getPlanLabel(plan: BillingPlanCode): string {
  switch (plan) {
    case "trial":
      return "Essai gratuit 7 jours";
    case "monthly_intro":
      return "Premium mensuel -20%";
    default:
      return "Premium annuel";
  }
}

async function resolveMonthlyIntroCouponId(config: StripeBillingConfig): Promise<string> {
  if (config.monthlyIntroCouponId) return config.monthlyIntroCouponId;

  const params = new URLSearchParams();
  params.set("percent_off", "20");
  params.set("duration", "once");
  params.set("name", "Revyu -20% premier mois");

  const coupon = await stripeApiRequest<{ id?: string | null }>("/coupons", params);
  const couponId = readString(coupon.id);
  if (!couponId) {
    throw new Error("Stripe coupon creation failed for monthly introduction plan.");
  }
  return couponId;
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
 * Résout l'organisation par défaut du compte connecté, en la créant si nécessaire.
 *
 * @param {SupabaseClient} client Client Supabase authentifié avec le JWT de session.
 * @param {User} user Utilisateur connecté.
 * @returns {Promise<string | null>} Identifiant d'organisation disponible pour la facturation.
 * @throws {never} Retourne `null` si la résolution échoue.
 * @example
 * const orgId = await resolveOrgIdForUser(client, user);
 */
export async function resolveOrgIdForUser(client: SupabaseClient, user: User): Promise<string | null> {
  try {
    const { data, error } = await client
      .from("memberships")
      .select("org_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle<{ org_id: string }>();

    if (!error && data?.org_id) return data.org_id;

    type CreateOrgRpcArgs = { p_name: string };
    const rpc = await client.rpc<string, CreateOrgRpcArgs>("create_org", { p_name: inferOrgNameFromUser(user) });
    if (rpc.error) return null;
    return rpc.data ?? null;
  } catch {
    return null;
  }
}

/**
 * Charge le snapshot de facturation d'une organisation.
 *
 * @param {SupabaseClient} client Client Supabase (authentifié ou service role).
 * @param {string} orgId Organisation cible.
 * @returns {Promise<BillingSubscriptionRow | null>} Snapshot billing persistant si présent.
 * @throws {unknown} Propage l'erreur Supabase hors absence de ligne.
 * @example
 * const row = await loadBillingSubscriptionForOrg(client, orgId);
 */
export async function loadBillingSubscriptionForOrg(
  client: SupabaseClient,
  orgId: string,
): Promise<BillingSubscriptionRow | null> {
  const { data, error } = await client
    .from("org_billing_subscriptions")
    .select(BILLING_SELECT_COLUMNS)
    .eq("org_id", orgId)
    .maybeSingle<BillingSubscriptionRow>();

  if (error) throw error;
  return data ?? null;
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

  const plan: BillingPlanCode =
    input.plan === "yearly" || input.plan === "trial" || input.plan === "monthly_intro" ? input.plan : "trial";
  const priceId = resolveStripePriceForPlan(config, plan);
  const returnPath = normalizeInternalReturnPath(input.returnPath ?? "/settings");
  const cancelPath = normalizeInternalReturnPath(input.cancelPath ?? input.returnPath ?? "/settings");
  const params = new URLSearchParams();
  params.set("mode", "subscription");
  params.set("success_url", `${appOrigin}${appendQueryParam(returnPath, "billing", "success")}`);
  params.set("cancel_url", `${appOrigin}${appendQueryParam(cancelPath, "billing", "cancelled")}`);
  params.set("line_items[0][price]", priceId);
  params.set("line_items[0][quantity]", "1");
  params.set("client_reference_id", input.orgId);
  params.set("metadata[org_id]", input.orgId);
  params.set("metadata[user_id]", input.user.id);
  params.set("metadata[plan_code]", plan);
  params.set("metadata[plan_name]", getPlanLabel(plan));
  params.set("subscription_data[metadata][org_id]", input.orgId);
  params.set("subscription_data[metadata][user_id]", input.user.id);
  params.set("subscription_data[metadata][plan_code]", plan);
  params.set("subscription_data[metadata][plan_name]", getPlanLabel(plan));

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
    params.set("subscription_data[trial_period_days]", "7");
  }

  if (plan === "monthly_intro") {
    const couponId = await resolveMonthlyIntroCouponId(config);
    params.set("discounts[0][coupon]", couponId);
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

function createServiceRoleSupabaseClient(): SupabaseClient {
  const supabaseUrl = readSupabaseUrl();
  const serviceRoleKey = readServiceRoleKey();

  if (!supabaseUrl) {
    throw new Error("Missing SUPABASE_URL (or VITE_SUPABASE_URL).");
  }
  if (!serviceRoleKey) {
    throw new Error("Missing SERVICE_ROLE_KEY (or SUPABASE_SERVICE_ROLE_KEY).");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function findBillingSubscriptionByStripeRefs(
  client: SupabaseClient,
  refs: { customerId?: string | null; subscriptionId?: string | null },
): Promise<BillingSubscriptionRow | null> {
  const subscriptionId = readString(refs.subscriptionId);
  if (subscriptionId) {
    const { data, error } = await client
      .from("org_billing_subscriptions")
      .select(BILLING_SELECT_COLUMNS)
      .eq("stripe_subscription_id", subscriptionId)
      .maybeSingle<BillingSubscriptionRow>();

    if (!error && data) return data;
  }

  const customerId = readString(refs.customerId);
  if (customerId) {
    const { data, error } = await client
      .from("org_billing_subscriptions")
      .select(BILLING_SELECT_COLUMNS)
      .eq("stripe_customer_id", customerId)
      .maybeSingle<BillingSubscriptionRow>();

    if (!error && data) return data;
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
    plan_name: readString(getObjectMetadata(object).plan_name) ?? existing?.plan_name ?? "Premium",
    subscription_status:
      event.type === "checkout.session.async_payment_failed"
        ? "incomplete"
        : readString(object.status) ?? (paymentStatus === "paid" ? "active" : existing?.subscription_status ?? "incomplete"),
    amount_cents: readNumber(object.amount_total) ?? existing?.amount_cents ?? null,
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

  return {
    org_id: orgId,
    stripe_customer_id: readString(object.customer) ?? existing?.stripe_customer_id ?? null,
    stripe_subscription_id: readString(object.id) ?? existing?.stripe_subscription_id ?? null,
    stripe_price_id: readString(price?.id) ?? existing?.stripe_price_id ?? null,
    stripe_product_id: readString(price?.product) ?? existing?.stripe_product_id ?? null,
    plan_name:
      readString(price?.nickname) ?? readString(getObjectMetadata(object).plan_name) ?? nextPlanName ?? existing?.plan_name ?? "Premium",
    subscription_status:
      readString(object.status) ?? (event.type === "customer.subscription.deleted" ? "canceled" : existing?.subscription_status ?? "inactive"),
    amount_cents: readNumber(price?.unit_amount) ?? existing?.amount_cents ?? null,
    currency: readString(price?.currency) ?? existing?.currency ?? null,
    billing_interval: interval,
    cancel_at_period_end: readBoolean(object.cancel_at_period_end) ?? existing?.cancel_at_period_end ?? false,
    current_period_start: readUnixTimestampAsIso(object.current_period_start) ?? existing?.current_period_start ?? null,
    current_period_end: readUnixTimestampAsIso(object.current_period_end) ?? existing?.current_period_end ?? null,
    next_billing_at: readUnixTimestampAsIso(object.current_period_end) ?? existing?.next_billing_at ?? null,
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
      readString(price?.nickname) ?? readString(getObjectMetadata(object).plan_name) ?? nextPlanName ?? existing?.plan_name ?? "Premium",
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
 *
 * @param {string | null} interval Valeur brute de `price.recurring.interval` ou `billing_interval`.
 * @returns {string | null} Libellé interne (`"Premium mensuel"`, `"Premium annuel"`, etc.) ou `null` si indéterminé.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * derivePlanNameFromInterval("year"); // "Premium annuel"
 */
function derivePlanNameFromInterval(interval: string | null): string | null {
  const normalized = (interval ?? "").trim().toLowerCase();
  if (normalized === "year" || normalized === "annuel") return "Premium annuel";
  if (normalized === "month" || normalized === "mensuel") return "Premium mensuel";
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
 * Synchronise l'état de facturation Stripe vers Supabase à partir du webhook signé.
 *
 * @param {StripeWebhookEvent} event Événement Stripe déjà authentifié.
 * @returns {Promise<{ synced: boolean; orgId: string | null }>} Résultat de synchronisation utilisé pour l'observabilité.
 * @throws {Error} Si la configuration service role manque ou si l'upsert échoue.
 * @example
 * const result = await syncStripeWebhookEvent(event);
 */
export async function syncStripeWebhookEvent(event: StripeWebhookEvent): Promise<{ synced: boolean; orgId: string | null }> {
  const client = createServiceRoleSupabaseClient();
  const object = toObject(event.data.object);
  if (!object) {
    return { synced: false, orgId: null };
  }

  const refs = {
    customerId: readString(object.customer),
    subscriptionId: event.type.startsWith("customer.subscription") ? readString(object.id) : readString(object.subscription),
  };
  let existing = await findBillingSubscriptionByStripeRefs(client, refs);
  const orgId = readMetadataOrgId(object) ?? readString(object.client_reference_id) ?? existing?.org_id ?? null;

  if (!orgId) {
    return { synced: false, orgId: null };
  }

  if (!existing) {
    existing = await loadBillingSubscriptionForOrg(client, orgId).catch(() => null);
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

  const { error } = await client.from("org_billing_subscriptions").upsert(payload, { onConflict: "org_id" });
  if (error) throw error;

  return { synced: true, orgId };
}
