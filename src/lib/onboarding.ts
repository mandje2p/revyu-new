import type { DbClient, AuthUser } from "./dbClient";
import type { LoyaltyActionSource } from "./actionsEnabled";
import {
  buildGoogleReviewUrl,
  isBusinessInfoConfigured,
  loadOrgBusinessConfigsForOrg,
  saveOrgBusinessConfigsForOrgDetailed,
  type OrgBusinessConfigs,
} from "./orgConfigs";
import { ensureDefaultOrgForUser } from "./org";
import { ensureDefaultGameForOrg, seedGamesStorage } from "./gamesBootstrap";
import {
  loadSelectedGameSnapshot,
  saveActionsConfiguration,
  saveGameBasics,
  savePrizesConfiguration,
  saveWheelConfigurationSnapshot,
  type AdminGameSnapshot,
  type GameActionSettings,
  type GamePrizeSettings,
} from "./adminGame";
import { parseBillingPlanCode, BILLING_PLAN_STORAGE_KEY, isOnboardingBillingStatus, loadBillingSnapshot, type BillingPlanCode } from "./billing";

export type OnboardingBusinessDraft = {
  name: string;
  address: string;
  phone: string;
  defaultLanguage: "en" | "fr" | "es";
};

export type OnboardingGoogleDraft = {
  placeId: string;
  reviewUrl: string;
};

export type OnboardingSocialDraft = {
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  tripadvisorUrl: string;
};

export type OnboardingWheelDraft = {
  gameName: string;
  lossProbabilityPct: number;
  prizes: GamePrizeSettings[];
};

export type OnboardingDraft = {
  business: OnboardingBusinessDraft;
  google: OnboardingGoogleDraft;
  social: OnboardingSocialDraft;
  wheel: OnboardingWheelDraft;
  billingPlan: BillingPlanCode;
};

export type OnboardingContext = {
  orgId: string;
  gameId: string;
  snapshot: AdminGameSnapshot;
};

export type OnboardingBootstrap = {
  context: OnboardingContext;
  draft: OnboardingDraft;
};

export type LegacyOnboardingCompletionResult = {
  isConfigured: boolean;
  completedAt: string | null;
};

const ONBOARDING_DRAFT_STORAGE_KEY_PREFIX = "revyu.onboardingDraft.v1";

function trimValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeUrl(value: string): string {
  return trimValue(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function clampProbability(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : fallback;
}

function sanitizeDefaultLanguage(value: unknown, fallback: OnboardingBusinessDraft["defaultLanguage"]): OnboardingBusinessDraft["defaultLanguage"] {
  return value === "fr" || value === "en" || value === "es" ? value : fallback;
}

function sanitizePersistedPrize(
  prize: unknown,
  fallback: GamePrizeSettings,
  index: number,
): GamePrizeSettings {
  if (!isRecord(prize)) return { ...fallback, id: fallback.id || `onboarding-prize-${index + 1}` };

  const rawStockUnlimited = prize.stockUnlimited;
  return {
    id: trimValue(prize.id) || fallback.id || `onboarding-prize-${index + 1}`,
    name: trimValue(prize.name) || fallback.name,
    category: trimValue(prize.category) || fallback.category,
    probability: clampProbability(prize.probability, fallback.probability),
    stockInitial: trimValue(prize.stockInitial) || fallback.stockInitial,
    stockUnlimited: typeof rawStockUnlimited === "boolean" ? rawStockUnlimited : fallback.stockUnlimited,
  };
}

function mergeOnboardingDraft(baseDraft: OnboardingDraft, persistedDraft: unknown): OnboardingDraft {
  if (!isRecord(persistedDraft)) return baseDraft;

  const business = isRecord(persistedDraft.business) ? persistedDraft.business : {};
  const google = isRecord(persistedDraft.google) ? persistedDraft.google : {};
  const social = isRecord(persistedDraft.social) ? persistedDraft.social : {};
  const wheel = isRecord(persistedDraft.wheel) ? persistedDraft.wheel : {};
  const persistedPrizes = Array.isArray(wheel.prizes) ? wheel.prizes : [];
  const fallbackPrizes = baseDraft.wheel.prizes.length > 0 ? baseDraft.wheel.prizes : buildDefaultOnboardingPrizes();
  const nextPrizes =
    persistedPrizes.length > 0
      ? persistedPrizes.map((prize, index) => sanitizePersistedPrize(prize, fallbackPrizes[index] ?? fallbackPrizes[fallbackPrizes.length - 1], index))
      : baseDraft.wheel.prizes;

  return {
    business: {
      name: trimValue(business.name) || baseDraft.business.name,
      address: trimValue(business.address) || baseDraft.business.address,
      phone: trimValue(business.phone) || baseDraft.business.phone,
      defaultLanguage: sanitizeDefaultLanguage(business.defaultLanguage, baseDraft.business.defaultLanguage),
    },
    google: {
      placeId: trimValue(google.placeId) || baseDraft.google.placeId,
      reviewUrl: trimValue(google.reviewUrl) || baseDraft.google.reviewUrl,
    },
    social: {
      instagramUrl: trimValue(social.instagramUrl) || baseDraft.social.instagramUrl,
      facebookUrl: trimValue(social.facebookUrl) || baseDraft.social.facebookUrl,
      tiktokUrl: trimValue(social.tiktokUrl) || baseDraft.social.tiktokUrl,
      tripadvisorUrl: trimValue(social.tripadvisorUrl) || baseDraft.social.tripadvisorUrl,
    },
    wheel: {
      gameName: trimValue(wheel.gameName) || baseDraft.wheel.gameName,
      lossProbabilityPct: clampProbability(wheel.lossProbabilityPct, baseDraft.wheel.lossProbabilityPct),
      prizes: nextPrizes,
    },
    billingPlan: parseBillingPlanCode(persistedDraft.billingPlan) ?? baseDraft.billingPlan,
  };
}

export function getOnboardingDraftStorageKey(userId: string, context: Pick<OnboardingContext, "orgId" | "gameId">): string {
  return `${ONBOARDING_DRAFT_STORAGE_KEY_PREFIX}:${userId}:${context.orgId}:${context.gameId}`;
}

export function readPersistedOnboardingDraft(
  storage: Storage,
  userId: string,
  context: Pick<OnboardingContext, "orgId" | "gameId">,
  baseDraft: OnboardingDraft,
): OnboardingDraft {
  try {
    const rawValue = storage.getItem(getOnboardingDraftStorageKey(userId, context));
    if (!rawValue) return baseDraft;
    return mergeOnboardingDraft(baseDraft, JSON.parse(rawValue));
  } catch {
    return baseDraft;
  }
}

export function writePersistedOnboardingDraft(
  storage: Storage,
  userId: string,
  context: Pick<OnboardingContext, "orgId" | "gameId">,
  draft: OnboardingDraft,
): void {
  try {
    storage.setItem(getOnboardingDraftStorageKey(userId, context), JSON.stringify(draft));
  } catch {
    // ignore storage write failures
  }
}

export function clearPersistedOnboardingDraft(
  storage: Storage,
  userId: string,
  context: Pick<OnboardingContext, "orgId" | "gameId">,
): void {
  try {
    storage.removeItem(getOnboardingDraftStorageKey(userId, context));
  } catch {
    // ignore storage delete failures
  }
}

/**
 * Crée les gains par défaut injectés dans l'onboarding d'activation initiale.
 *
 * @returns {GamePrizeSettings[]} Gains prêts à l'emploi pour une première roue premium.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const prizes = buildDefaultOnboardingPrizes();
 */
export function buildDefaultOnboardingPrizes(): GamePrizeSettings[] {
  // Libellés courts : ils doivent tenir dans un segment de la roue.
  return [
    {
      id: "onboarding-prize-1",
      name: "Boisson",
      category: "Drink",
      probability: 40,
      stockInitial: "60",
      stockUnlimited: false,
    },
    {
      id: "onboarding-prize-2",
      name: "Dessert",
      category: "Food",
      probability: 30,
      stockInitial: "30",
      stockUnlimited: false,
    },
    {
      id: "onboarding-prize-3",
      name: "-10%",
      category: "Coupon",
      probability: 30,
      stockInitial: "-",
      stockUnlimited: true,
    },
  ];
}

/**
 * Construit le brouillon d'onboarding à partir des configs org et du snapshot courant.
 *
 * @param {OrgBusinessConfigs | null} configs Configuration Business existante.
 * @param {AdminGameSnapshot} snapshot Snapshot du jeu admin sélectionné.
 * @param {string | null | undefined} fallbackPhone Téléphone de secours issu du profil auth.
 * @param {Storage | undefined} storage Stockage navigateur pour lire la préférence de plan pré-sélectionné.
 * @returns {OnboardingDraft} Brouillon prêt à être affiché dans l'assistant multi-étapes.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const draft = buildOnboardingDraft(configs, snapshot, "+33612345678", window.localStorage);
 */
export function buildOnboardingDraft(
  configs: OrgBusinessConfigs | null,
  snapshot: AdminGameSnapshot,
  fallbackPhone?: string | null,
  storage?: Storage,
): OnboardingDraft {
  const defaultPrizes = buildDefaultOnboardingPrizes();
  const selectedPlan = storage ? parseBillingPlanCode(storage.getItem(BILLING_PLAN_STORAGE_KEY)) : null;
  const billingPlan = selectedPlan ?? "trial";

  return {
    business: {
      name: trimValue(configs?.name),
      address: trimValue(configs?.address),
      phone: trimValue(configs?.phone) || trimValue(fallbackPhone),
      defaultLanguage: configs?.defaultLanguage ?? "fr",
    },
    google: {
      placeId: trimValue(configs?.placeId),
      reviewUrl: trimValue(configs?.reviewUrl) || trimValue(buildGoogleReviewUrl(configs?.placeId)),
    },
    social: {
      instagramUrl: normalizeUrl(configs?.instagramUrl ?? ""),
      facebookUrl: normalizeUrl(configs?.facebookUrl ?? ""),
      tiktokUrl: normalizeUrl(configs?.tiktokUrl ?? ""),
      tripadvisorUrl: normalizeUrl(configs?.tripadvisorUrl ?? ""),
    },
    wheel: {
      gameName: trimValue(snapshot.name) || "Roue premium",
      lossProbabilityPct: snapshot.wheel.lossProbabilityPct,
      prizes: snapshot.prizes.length > 0 ? snapshot.prizes : defaultPrizes,
    },
    billingPlan,
  };
}

/**
 * Vérifie si l'étape "Entreprise" est complète.
 *
 * @param {OnboardingBusinessDraft} business Brouillon de l'étape business.
 * @returns {boolean} `true` si les champs indispensables sont renseignés.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const done = isBusinessStepComplete(draft.business);
 */
export function isBusinessStepComplete(business: OnboardingBusinessDraft): boolean {
  return Boolean(trimValue(business.name) && trimValue(business.address) && trimValue(business.phone) && trimValue(business.defaultLanguage));
}

/**
 * Vérifie si l'étape Google contient assez d'information pour générer un lien d'avis.
 *
 * @param {OnboardingGoogleDraft} google Brouillon Google courant.
 * @returns {boolean} `true` si un Place ID ou une URL d'avis manuelle est présent.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const done = isGoogleStepComplete({ placeId: "ChIJ123", reviewUrl: "" });
 */
export function isGoogleStepComplete(google: OnboardingGoogleDraft): boolean {
  return Boolean(trimValue(google.placeId) || trimValue(google.reviewUrl));
}

/**
 * Vérifie si l'étape réseaux sociaux comporte au moins une destination exploitable.
 *
 * @param {OnboardingSocialDraft} social Brouillon social courant.
 * @returns {boolean} `true` si au moins un réseau ou Tripadvisor est renseigné.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const done = isSocialStepComplete({ instagramUrl: "https://instagram.com/revyu", facebookUrl: "", tiktokUrl: "", tripadvisorUrl: "" });
 */
export function isSocialStepComplete(social: OnboardingSocialDraft): boolean {
  return Boolean(trimValue(social.instagramUrl) || trimValue(social.facebookUrl) || trimValue(social.tiktokUrl) || trimValue(social.tripadvisorUrl));
}

/**
 * Vérifie si l'étape roue/gains est exploitable côté jeu public.
 *
 * @param {OnboardingWheelDraft} wheel Brouillon roue courant.
 * @returns {boolean} `true` si le nom du jeu et au moins un gain valide existent.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const done = isWheelStepComplete(draft.wheel);
 */
export function isWheelStepComplete(wheel: OnboardingWheelDraft): boolean {
  if (!trimValue(wheel.gameName)) return false;
  if (!Array.isArray(wheel.prizes) || wheel.prizes.length === 0) return false;

  return wheel.prizes.every((prize) => {
    if (!trimValue(prize.name)) return false;
    if (!Number.isFinite(prize.probability) || prize.probability <= 0) return false;
    if (prize.stockUnlimited) return true;
    return /^[0-9]+$/.test(trimValue(prize.stockInitial));
  });
}

/**
 * Retourne l'index de la première étape incomplète.
 *
 * @param {OnboardingDraft} draft Brouillon complet de l'onboarding.
 * @returns {number} Index de 0 à 4, ou 4 si toutes les étapes de saisie sont remplies.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const index = getFirstIncompleteStepIndex(draft);
 */
export function getFirstIncompleteStepIndex(draft: OnboardingDraft): number {
  if (!isBusinessStepComplete(draft.business)) return 0;
  if (!isGoogleStepComplete(draft.google)) return 1;
  if (!isSocialStepComplete(draft.social)) return 2;
  if (!isWheelStepComplete(draft.wheel)) return 3;
  return 4;
}

/**
 * Détecte si un compte historique possède déjà assez de configuration pour ignorer l'onboarding.
 *
 * @param {OrgBusinessConfigs | null} configs Configuration business existante de l'organisation.
 * @param {AdminGameSnapshot} snapshot Snapshot admin courant.
 * @returns {boolean} `true` si au moins deux signaux de configuration réelle sont déjà présents.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const configured = isLegacyOnboardingConfigured(configs, snapshot);
 */
export function isLegacyOnboardingConfigured(configs: OrgBusinessConfigs | null, snapshot: AdminGameSnapshot): boolean {
  const signals = [
    isBusinessInfoConfigured(configs),
    isGoogleStepComplete({
      placeId: trimValue(configs?.placeId),
      reviewUrl: trimValue(configs?.reviewUrl),
    }),
    isSocialStepComplete({
      instagramUrl: normalizeUrl(configs?.instagramUrl ?? ""),
      facebookUrl: normalizeUrl(configs?.facebookUrl ?? ""),
      tiktokUrl: normalizeUrl(configs?.tiktokUrl ?? ""),
      tripadvisorUrl: normalizeUrl(configs?.tripadvisorUrl ?? ""),
    }),
    snapshot.prizes.length > 0,
    snapshot.configVersion > 0,
  ];

  return signals.filter(Boolean).length >= 2;
}

/**
 * Déduit les actions fidélité à activer depuis les liens saisis pendant l'onboarding.
 *
 * @param {OnboardingDraft} draft Brouillon complet de l'assistant.
 * @returns {LoyaltyActionSource[]} Plateformes activables dans l'ordre de priorité souhaité.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const sources = getEnabledActionSourcesFromDraft(draft);
 */
export function getEnabledActionSourcesFromDraft(draft: OnboardingDraft): LoyaltyActionSource[] {
  const sources: LoyaltyActionSource[] = [];

  if (isGoogleStepComplete(draft.google)) {
    sources.push("google");
  }
  if (trimValue(draft.social.instagramUrl)) {
    sources.push("instagram");
  }
  if (trimValue(draft.social.facebookUrl)) {
    sources.push("facebook");
  }
  if (trimValue(draft.social.tiktokUrl)) {
    sources.push("tiktok");
  }
  if (trimValue(draft.social.tripadvisorUrl)) {
    sources.push("tripadvisor");
  }

  return [...new Set(sources)];
}

/**
 * Construit les actions par défaut du jeu à partir du brouillon saisi dans l'onboarding.
 *
 * @param {AdminGameSnapshot} snapshot Snapshot admin courant.
 * @param {OnboardingDraft} draft Brouillon complet de l'assistant.
 * @returns {GameActionSettings[]} Actions prêtes à être persistées dans `configs.data.actions`.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const rows = buildActionRowsFromDraft(snapshot, draft);
 */
export function buildActionRowsFromDraft(snapshot: AdminGameSnapshot, draft: OnboardingDraft): GameActionSettings[] {
  return getEnabledActionSourcesFromDraft(draft).map((source, index) => {
    const targetBySource: Record<LoyaltyActionSource, string> = {
      google: trimValue(draft.google.reviewUrl) || trimValue(buildGoogleReviewUrl(draft.google.placeId)),
      instagram: trimValue(draft.social.instagramUrl),
      facebook: trimValue(draft.social.facebookUrl),
      tiktok: trimValue(draft.social.tiktokUrl),
      tripadvisor: trimValue(draft.social.tripadvisorUrl),
    };

    return {
      id: snapshot.actions[index]?.id ?? `onboarding-action-${source}`,
      source,
      target: targetBySource[source],
    };
  });
}

/**
 * Résout le contexte org/jeu requis par l'onboarding et hydrate le storage local.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {AuthUser} user Utilisateur courant.
 * @param {Storage} storage Stockage navigateur de l'admin.
 * @returns {Promise<OnboardingContext | null>} Contexte résolu, ou `null` si l'org/jeu ne peut pas être préparé.
 * @throws {unknown} Propage les erreurs réseau du chargement du snapshot.
 * @example
 * const context = await resolveOnboardingContext(db, user, window.localStorage);
 */
export async function resolveOnboardingContext(
  client: DbClient,
  user: AuthUser,
  storage: Storage,
): Promise<OnboardingContext | null> {
  const orgId = await ensureDefaultOrgForUser(client, user);
  if (!orgId) return null;

  const gameId = await ensureDefaultGameForOrg(client, orgId);
  if (!gameId) return null;

  seedGamesStorage(storage, gameId, { orgId, forceSelectedId: true });
  const snapshot = await loadSelectedGameSnapshot(client, storage);
  if (!snapshot) return null;

  return {
    orgId,
    gameId,
    snapshot,
  };
}

/**
 * Charge le contexte et le brouillon complet de l'onboarding premium.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {AuthUser} user Utilisateur courant.
 * @param {Storage} storage Stockage navigateur de l'admin.
 * @param {string | null | undefined} fallbackPhone Téléphone de secours issu du profil auth.
 * @returns {Promise<OnboardingBootstrap | null>} Données d'initialisation prêtes à rendre.
 * @throws {unknown} Propage les erreurs réseau lors du chargement des configs ou du snapshot.
 * @example
 * const bootstrap = await loadOnboardingBootstrap(db, user, window.localStorage, "+33612345678");
 */
export async function loadOnboardingBootstrap(
  client: DbClient,
  user: AuthUser,
  storage: Storage,
  fallbackPhone?: string | null,
): Promise<OnboardingBootstrap | null> {
  const context = await resolveOnboardingContext(client, user, storage);
  if (!context) return null;

  const configs = await loadOrgBusinessConfigsForOrg(client, context.orgId);
  const draft = readPersistedOnboardingDraft(storage, user.id, context, buildOnboardingDraft(configs, context.snapshot, fallbackPhone, storage));

  return {
    context,
    draft,
  };
}

/**
 * Marque localement comme complété l'onboarding d'un compte déjà configuré, puis tente de backfiller le profil.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {AuthUser} user Utilisateur courant.
 * @param {Storage} storage Stockage navigateur de l'admin.
 * @returns {Promise<LegacyOnboardingCompletionResult>} Statut de configuration détecté et timestamp de complétion.
 * @throws {never} Ne lève pas d'erreur ; retourne simplement `isConfigured: false` si le diagnostic échoue.
 * @example
 * const result = await resolveLegacyOnboardingCompletion(db, user, window.localStorage);
 */
export async function resolveLegacyOnboardingCompletion(
  client: DbClient,
  user: AuthUser,
  storage: Storage,
): Promise<LegacyOnboardingCompletionResult> {
  try {
    const context = await resolveOnboardingContext(client, user, storage);
    if (!context) {
      return { isConfigured: false, completedAt: null };
    }

    const configs = await loadOrgBusinessConfigsForOrg(client, context.orgId);
    if (!isLegacyOnboardingConfigured(configs, context.snapshot)) {
      return { isConfigured: false, completedAt: null };
    }
    // Sans abonnement confirmé, l'utilisateur est en cours d'onboarding : il doit encore choisir un plan.
    const billing = await loadBillingSnapshot(client, user).catch(() => null);
    if (!billing || !isOnboardingBillingStatus(billing)) {
      return { isConfigured: false, completedAt: null };
    }

    const completedAt = new Date().toISOString();
    await client.from("profiles").update({ onboarding_completed_at: completedAt }).eq("id", user.id);

    return {
      isConfigured: true,
      completedAt,
    };
  } catch {
    return { isConfigured: false, completedAt: null };
  }
}

/**
 * Sauvegarde l'étape entreprise dans les configs d'organisation.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {OnboardingContext} context Contexte courant org/jeu.
 * @param {OnboardingBusinessDraft} business Valeurs business à persister.
 * @returns {Promise<void>}
 * @throws {Error} Si la persistance échoue.
 * @example
 * await persistBusinessStep(db, context, draft.business);
 */
export async function persistBusinessStep(
  client: DbClient,
  context: OnboardingContext,
  business: OnboardingBusinessDraft,
): Promise<void> {
  const result = await saveOrgBusinessConfigsForOrgDetailed(client, {
    orgId: context.orgId,
    gameId: context.gameId,
    configs: {
      name: business.name,
      address: business.address,
      phone: business.phone,
      defaultLanguage: business.defaultLanguage,
    },
  });

  if (!result.ok) {
    throw new Error(result.error ?? "Impossible de sauvegarder l'étape entreprise.");
  }
}

/**
 * Sauvegarde l'étape Google dans les configs d'organisation.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {OnboardingContext} context Contexte courant org/jeu.
 * @param {OnboardingGoogleDraft} google Valeurs Google à persister.
 * @returns {Promise<void>}
 * @throws {Error} Si la persistance échoue.
 * @example
 * await persistGoogleStep(db, context, draft.google);
 */
export async function persistGoogleStep(
  client: DbClient,
  context: OnboardingContext,
  google: OnboardingGoogleDraft,
): Promise<void> {
  const result = await saveOrgBusinessConfigsForOrgDetailed(client, {
    orgId: context.orgId,
    gameId: context.gameId,
    configs: {
      placeId: trimValue(google.placeId) || null,
      reviewUrl: trimValue(google.reviewUrl) || buildGoogleReviewUrl(google.placeId),
    },
  });

  if (!result.ok) {
    throw new Error(result.error ?? "Impossible de sauvegarder l'étape Google.");
  }
}

/**
 * Sauvegarde l'étape réseaux sociaux dans les configs d'organisation.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {OnboardingContext} context Contexte courant org/jeu.
 * @param {OnboardingSocialDraft} social Valeurs sociales à persister.
 * @returns {Promise<void>}
 * @throws {Error} Si la persistance échoue.
 * @example
 * await persistSocialStep(db, context, draft.social);
 */
export async function persistSocialStep(
  client: DbClient,
  context: OnboardingContext,
  social: OnboardingSocialDraft,
): Promise<void> {
  const result = await saveOrgBusinessConfigsForOrgDetailed(client, {
    orgId: context.orgId,
    gameId: context.gameId,
    configs: {
      instagramUrl: trimValue(social.instagramUrl) || null,
      facebookUrl: trimValue(social.facebookUrl) || null,
      tiktokUrl: trimValue(social.tiktokUrl) || null,
      tripadvisorUrl: trimValue(social.tripadvisorUrl) || null,
    },
  });

  if (!result.ok) {
    throw new Error(result.error ?? "Impossible de sauvegarder l'étape réseaux sociaux.");
  }
}

/**
 * Sauvegarde l'étape roue/gains et retourne le snapshot rafraîchi.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {Storage} storage Stockage navigateur de l'admin.
 * @param {OnboardingContext} context Contexte courant org/jeu.
 * @param {OnboardingWheelDraft} wheel Valeurs roue/gains à persister.
 * @returns {Promise<AdminGameSnapshot>} Snapshot rafraîchi après sauvegarde.
 * @throws {Error} Si la mise à jour du jeu ou des gains échoue.
 * @example
 * const nextSnapshot = await persistWheelStep(db, localStorage, context, draft.wheel);
 */
export async function persistWheelStep(
  client: DbClient,
  storage: Storage,
  context: OnboardingContext,
  wheel: OnboardingWheelDraft,
): Promise<AdminGameSnapshot> {
  const wheelPayload = wheel.prizes.map((prize) => ({
    id: prize.id,
    name: prize.name,
    category: prize.category,
    probability: prize.probability,
    stockInitial: prize.stockInitial,
    stockUnlimited: prize.stockUnlimited,
  }));

  const rpc = await client.rpc("save_onboarding_wheel_step", {
    p_game_id: context.gameId,
    p_name: wheel.gameName,
    p_prizes: wheelPayload,
  });

  let gameSnapshot: AdminGameSnapshot | null = null;

  if (rpc.error) {
    gameSnapshot = await saveGameBasics(client, storage, context.snapshot, {
      name: wheel.gameName,
      isActive: true,
    });

    if (!gameSnapshot) {
      const fallbackMessage =
        rpc.error.code === "42883"
          ? "La sauvegarde de la roue n'est pas encore disponible."
          : "Impossible de sauvegarder la roue.";
      throw new Error(rpc.error.message ? `${fallbackMessage} ${rpc.error.message}` : fallbackMessage);
    }
  } else {
    gameSnapshot = await loadSelectedGameSnapshot(client, storage);
    if (!gameSnapshot) {
      throw new Error("Impossible de recharger la roue après sauvegarde.");
    }
  }

  const prizeSnapshot =
    rpc.error
      ? await savePrizesConfiguration(client, storage, gameSnapshot, wheel.prizes, {
          lossProbabilityPct: wheel.lossProbabilityPct,
        })
      : await saveWheelConfigurationSnapshot(client, storage, gameSnapshot, wheel.prizes, {
          lossProbabilityPct: wheel.lossProbabilityPct,
        });

  if (!prizeSnapshot) {
    throw new Error("Impossible de sauvegarder les gains.");
  }

  return prizeSnapshot;
}

/**
 * Finalise l'onboarding en activant les actions et en marquant le profil comme complété.
 *
 * @param {DbClient} client Client de données authentifié.
 * @param {Storage} storage Stockage navigateur de l'admin.
 * @param {OnboardingContext} context Contexte courant org/jeu.
 * @param {OnboardingDraft} draft Brouillon complet validé.
 * @param {string} userId Identifiant du profil à marquer comme complété.
 * @returns {Promise<AdminGameSnapshot>} Snapshot rafraîchi après activation des actions.
 * @throws {Error} Si les actions ou le profil ne peuvent pas être persistés.
 * @example
 * await finalizeOnboarding(db, localStorage, context, draft, "user-1");
 */
export async function finalizeOnboarding(
  client: DbClient,
  storage: Storage,
  context: OnboardingContext,
  draft: OnboardingDraft,
  userId: string,
): Promise<AdminGameSnapshot> {
  const actions = buildActionRowsFromDraft(context.snapshot, draft);
  const enabledSources = getEnabledActionSourcesFromDraft(draft);
  const nextSnapshot = await saveActionsConfiguration(client, storage, context.snapshot, actions, enabledSources);

  if (!nextSnapshot) {
    throw new Error("Impossible d'activer les actions premium.");
  }

  const { error } = await client
    .from("profiles")
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq("id", userId);

  if (error) {
    throw new Error(typeof error === "object" && error !== null && "message" in error ? String((error as { message?: unknown }).message ?? "") : "Impossible de finaliser l'onboarding.");
  }

  return nextSnapshot;
}
