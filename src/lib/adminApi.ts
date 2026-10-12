import { API_BASE_URL, getStoredToken, storeToken } from "./apiClient";
import { clearGamesStorage } from "./gamesBootstrap";

/** Compte client tel que renvoyé par `GET /api/admin/accounts`. */
export type AdminAccount = {
  id: string;
  email: string;
  display_name: string | null;
  full_name: string | null;
  phone: string | null;
  role: string | null;
  created_at: string | null;
  email_verified_at: string | null;
  phone_verified_at: string | null;
  onboarding_completed_at: string | null;
  last_login_at: string | null;
  org_id: string | null;
  org_name: string | null;
  business_name: string | null;
  plan_name: string | null;
  subscription_status: string | null;
  billing_interval: string | null;
  amount_cents: number | null;
  currency: string | null;
  current_period_end: string | null;
  next_billing_at: string | null;
  cancel_at_period_end: boolean;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  latest_invoice_status: string | null;
  games_count: number | null;
  players_count: number | null;
  spins_count: number | null;
  wins_count: number | null;
  redeemed_count: number | null;
  last_spin_at: string | null;
  last_reminder_at: string | null;
};

export type AdminAccountDetail = {
  account: AdminAccount;
  business: Record<string, unknown> | null;
  games: Array<{ id: string; name: string | null; is_active: boolean | number | null; created_at: string | null }>;
};

/** Clé où l'on garde la session super admin pendant une prise en main. */
const ADMIN_RETURN_TOKEN_KEY = "revyu.adminReturnToken";

async function adminRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getStoredToken() ?? ""}`,
      ...(init?.headers ?? {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof payload?.error === "string" ? payload.error : `Erreur ${response.status}`);
  }
  return payload as T;
}

export async function fetchAdminAccounts(): Promise<AdminAccount[]> {
  const { accounts } = await adminRequest<{ accounts: AdminAccount[] }>("/api/admin/accounts");
  return accounts ?? [];
}

export function fetchAdminAccount(id: string): Promise<AdminAccountDetail> {
  return adminRequest<AdminAccountDetail>(`/api/admin/accounts/${encodeURIComponent(id)}`);
}

export type CreateAdminAccountInput = {
  email: string;
  fullName?: string;
  phone?: string;
  /** Durée de la formule « Test » en jours, ou null pour un compte sans abonnement. */
  testDays: number | null;
  sendInvite: boolean;
};

export type CreateAdminAccountResult = {
  ok: true;
  userId: string;
  currentPeriodEnd: string | null;
  /** Lien pour que le client choisisse son mot de passe (valable 7 jours). */
  inviteUrl: string | null;
  inviteSent: boolean;
};

/** Crée un compte client depuis l'admin (e-mail confirmé, formule Test optionnelle, lien d'invitation). */
export function createAdminAccount(input: CreateAdminAccountInput): Promise<CreateAdminAccountResult> {
  return adminRequest("/api/admin/accounts", { method: "POST", body: JSON.stringify(input) });
}

/** Relance le client par e-mail (fin d'inscription ou lancement du jeu selon son étape). */
export function sendAccountReminder(id: string): Promise<{ ok: true; kind: "onboarding" | "payment" | "launch"; sentAt: string }> {
  return adminRequest(`/api/admin/accounts/${encodeURIComponent(id)}/reminder`, { method: "POST" });
}

/**
 * Prend la main sur un compte client : garde la session admin de côté, ouvre une session
 * de 2 h sur le compte ciblé et recharge l'application sur son tableau de bord.
 */
export async function startImpersonation(userId: string): Promise<void> {
  const adminToken = getStoredToken();
  const { token } = await adminRequest<{ token: string }>("/api/admin/impersonate", {
    method: "POST",
    body: JSON.stringify({ userId }),
  });
  if (adminToken) window.localStorage.setItem(ADMIN_RETURN_TOKEN_KEY, adminToken);
  clearGamesStorage(window.localStorage);
  storeToken(token);
  window.location.assign("/dashboard");
}

export function hasAdminReturnToken(): boolean {
  try {
    return Boolean(window.localStorage.getItem(ADMIN_RETURN_TOKEN_KEY));
  } catch {
    return false;
  }
}

/** Termine la prise en main et restaure la session super admin. */
export function stopImpersonation(): void {
  const adminToken = window.localStorage.getItem(ADMIN_RETURN_TOKEN_KEY);
  window.localStorage.removeItem(ADMIN_RETURN_TOKEN_KEY);
  clearGamesStorage(window.localStorage);
  if (adminToken) {
    storeToken(adminToken);
    window.location.assign("/super-admin");
  } else {
    window.location.assign("/login");
  }
}

/** Oublie la session admin mise de côté (appelé à la déconnexion). */
export function forgetAdminReturnToken(): void {
  try {
    window.localStorage.removeItem(ADMIN_RETURN_TOKEN_KEY);
  } catch {
    // ignore
  }
}

/* ─────────────────────────── Présentation ─────────────────────────── */

export type SubscriptionBucket = "active" | "test" | "test_expired" | "trial" | "trial_expired" | "at_risk" | "canceled" | "none";

type BucketFields = Pick<AdminAccount, "subscription_status" | "current_period_end" | "amount_cents"> & { plan_name?: string | null };

/** Classe un compte selon l'état de son abonnement Stripe. */
export function subscriptionBucket(
  account: BucketFields,
  now = Date.now(),
): SubscriptionBucket {
  const status = (account.subscription_status ?? "").trim();
  const end = account.current_period_end ? Date.parse(account.current_period_end) : NaN;
  const isPast = Number.isFinite(end) && end <= now;
  // Formule « Test » ouverte depuis l'admin (accès sans Stripe pour une durée donnée).
  if (status === "trialing" && account.plan_name === "Test") return isPast ? "test_expired" : "test";
  const trialBucket: SubscriptionBucket = isPast ? "trial_expired" : "trial";

  if (status === "trialing") return trialBucket;
  if (status === "active") return "active";
  // Anciennes lignes : statut de la session Checkout ("complete") enregistré à la place de celui de l'abonnement.
  if (status === "complete") return account.amount_cents === 0 ? trialBucket : "active";
  if (["past_due", "unpaid", "incomplete", "incomplete_expired"].includes(status)) return "at_risk";
  if (status === "canceled") return "canceled";
  return "none";
}

/** Compte en formule « Test » (accès d'essai sans Stripe, durée fixée par l'admin). */
export const isTestBucket = (bucket: SubscriptionBucket): boolean => bucket === "test" || bucket === "test_expired";

export const SUBSCRIPTION_BUCKET_LABELS: Record<SubscriptionBucket, string> = {
  active: "Abonnement actif",
  test: "Test",
  test_expired: "Test expiré",
  trial: "Essai en cours",
  trial_expired: "Essai expiré",
  at_risk: "Paiement en échec",
  canceled: "Résilié",
  none: "Sans abonnement",
};

/** Revenu mensuel récurrent estimé d'un compte (en centimes). */
export function monthlyRevenueCents(account: Pick<AdminAccount, "subscription_status" | "amount_cents" | "billing_interval">): number {
  if (account.subscription_status !== "active" || !account.amount_cents) return 0;
  return account.billing_interval === "year" ? Math.round(account.amount_cents / 12) : account.amount_cents;
}

export function formatEuros(cents: number | null | undefined, currency = "eur"): string {
  if (cents == null) return "—";
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: (currency || "eur").toUpperCase() }).format(cents / 100);
}

export function formatAdminDate(value: string | null | undefined, withTime = false): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

/** Étapes du parcours client, dans l'ordre : inscrit → onboarding → inscription complète → actif. */
export type AccountStageKey = "signup" | "onboarding" | "payment" | "complete" | "live";

export const ACCOUNT_STAGES: Array<{ key: AccountStageKey; label: string; short: string; hint: string }> = [
  { key: "signup", label: "Inscrit · e-mail à confirmer", short: "Inscrits", hint: "Compte créé, adresse e-mail pas encore confirmée." },
  { key: "onboarding", label: "Onboarding en cours", short: "Onboarding", hint: "E-mail confirmé, configuration de l'établissement pas terminée." },
  { key: "payment", label: "Abonnement non souscrit", short: "Sans abonnement", hint: "Onboarding terminé, mais aucune formule choisie ni payée." },
  { key: "complete", label: "Onboarding terminé · jeu non lancé", short: "Jeu non lancé", hint: "Onboarding terminé, aucune partie jouée pour l'instant." },
  { key: "live", label: "Actif · parties jouées", short: "Actifs", hint: "Le jeu tourne : au moins une partie jouée par un client." },
];

type StageFields = Pick<
  AdminAccount,
  "email_verified_at" | "onboarding_completed_at" | "spins_count" | "subscription_status" | "current_period_end" | "amount_cents"
> & { plan_name?: string | null };

/** Un abonnement a été souscrit (en essai, actif ou en impayé), même s'il n'est plus à jour. */
export function hasSubscription(account: BucketFields): boolean {
  return ["active", "test", "test_expired", "trial", "trial_expired", "at_risk"].includes(subscriptionBucket(account));
}

/** Étape actuelle d'un compte. */
export function accountStageKey(account: StageFields): AccountStageKey {
  if (!account.email_verified_at) return "signup";
  if (!account.onboarding_completed_at) return "onboarding";
  if (!hasSubscription(account)) return "payment";
  if (Number(account.spins_count ?? 0) > 0) return "live";
  return "complete";
}

/** Libellé de l'étape du parcours client. */
export function accountStage(account: StageFields): string {
  const key = accountStageKey(account);
  return ACCOUNT_STAGES.find((stage) => stage.key === key)!.label;
}

/* ─────────────────────────── Commandes de supports (Flyer) ─────────────────────────── */

export type AdminFlyerOrderStatus = "pending" | "shipped" | "delivered";

export type AdminFlyerOrder = {
  id: string;
  org_id: string;
  user_id: string | null;
  support: "interior" | "exterior";
  design: string;
  quantity: number;
  free_quantity: number;
  delivery_address: string;
  contact_phone: string | null;
  play_url: string | null;
  has_logo: boolean;
  status: AdminFlyerOrderStatus;
  created_at: string;
  seen_by_admin_at: string | null;
  status_updated_at: string | null;
  email: string | null;
  org_name: string | null;
  business_name: string | null;
};

export const FLYER_ORDER_STATUS_LABELS: Record<AdminFlyerOrderStatus, string> = {
  pending: "En production",
  shipped: "Expédiée",
  delivered: "Livrée",
};

/** Événement émis quand les nouvelles commandes ont été vues, pour mettre à jour la pastille du menu. */
export const FLYER_ORDERS_SEEN_EVENT = "nina:flyer-orders-seen";

export async function fetchAdminFlyerOrders(): Promise<AdminFlyerOrder[]> {
  const { orders } = await adminRequest<{ orders: AdminFlyerOrder[] }>("/api/admin/flyer-orders");
  return orders ?? [];
}

export async function fetchUnseenFlyerOrdersCount(): Promise<number> {
  const { count } = await adminRequest<{ count: number }>("/api/admin/flyer-orders/unseen-count");
  return count ?? 0;
}

export async function markFlyerOrdersSeen(): Promise<void> {
  await adminRequest("/api/admin/flyer-orders/mark-seen", { method: "POST" });
  window.dispatchEvent(new Event(FLYER_ORDERS_SEEN_EVENT));
}

export async function fetchFlyerOrderLogo(id: string): Promise<string> {
  const { logoDataUrl } = await adminRequest<{ logoDataUrl: string }>(`/api/admin/flyer-orders/${encodeURIComponent(id)}/logo`);
  return logoDataUrl;
}

export function updateFlyerOrderStatus(id: string, status: AdminFlyerOrderStatus): Promise<{ ok: true; status: AdminFlyerOrderStatus }> {
  return adminRequest(`/api/admin/flyer-orders/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ status }) });
}
