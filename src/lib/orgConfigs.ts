import type { SupabaseClient } from "@supabase/supabase-js";
import type { LoyaltyActionSource } from "./actionsEnabled";

export const GOOGLE_PLACE_ID_CONFIG_KEY = "revyu.google.place_id.v1";
export const ORG_CONFIGS_CONFIG_KEY = "orgConfigs";

type JsonObject = Record<string, unknown>;

type ConfigRow = {
  id: string;
  version: number;
  data: JsonObject | null;
  created_at?: string;
};

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function isRecord(value: unknown): value is JsonObject {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export type OrgBusinessConfigs = {
  name: string | null;
  address: string | null;
  phone: string | null;
  defaultLanguage: "en" | "fr" | "es" | null;
  placeId: string | null;
  reviewUrl: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  tiktokUrl: string | null;
  tripadvisorUrl: string | null;
};

const SUPPORTED_LANGUAGES: Array<OrgBusinessConfigs["defaultLanguage"]> = ["en", "fr", "es"];

function safeLanguage(value: unknown): OrgBusinessConfigs["defaultLanguage"] {
  if (typeof value !== "string") return null;
  return (SUPPORTED_LANGUAGES as string[]).includes(value) ? (value as OrgBusinessConfigs["defaultLanguage"]) : null;
}

function normalizeOrgBusinessConfigs(value: unknown): OrgBusinessConfigs {
  const payload = isRecord(value) ? value : {};
  return {
    name: safeTrim(payload.name),
    address: safeTrim(payload.address),
    phone: safeTrim(payload.phone),
    defaultLanguage: safeLanguage(payload.defaultLanguage),
    placeId: safeTrim(payload.placeId),
    reviewUrl: safeTrim(payload.reviewUrl),
    instagramUrl: safeTrim(payload.instagramUrl),
    facebookUrl: safeTrim(payload.facebookUrl),
    tiktokUrl: safeTrim(payload.tiktokUrl),
    tripadvisorUrl: safeTrim(payload.tripadvisorUrl),
  };
}

const ACTION_TARGET_PLACEHOLDERS: Record<LoyaltyActionSource, string> = {
  google: "https://www.google.com/maps/search/?api=1&query=Mon%20entreprise",
  instagram: "https://instagram.com/votre-compte",
  tiktok: "https://tiktok.com/@votre-compte",
  facebook: "https://facebook.com/votre-page",
  tripadvisor: "https://tripadvisor.com",
};

/**
 * Construit l'URL Google "laisser un avis" à partir d'un Place ID.
 *
 * @param {string | null | undefined} placeId Google Place ID de l'établissement.
 * @returns {string | null} URL Google Review exploitable, ou `null` si le Place ID est absent.
 * @example
 * buildGoogleReviewUrl("ChIJ123");
 */
export function buildGoogleReviewUrl(placeId: string | null | undefined): string | null {
  const normalizedPlaceId = safeTrim(placeId);
  if (!normalizedPlaceId) return null;
  return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(normalizedPlaceId)}`;
}

/**
 * Construit l'URL publique de la fiche Google Maps d'un établissement à partir d'un Place ID.
 *
 * @param {string | null | undefined} placeId Google Place ID de l'établissement.
 * @returns {string | null} URL Google Maps exploitable, ou `null` si le Place ID est absent.
 * @example
 * buildGooglePlacePageUrl("ChIJ123");
 */
export function buildGooglePlacePageUrl(placeId: string | null | undefined): string | null {
  const normalizedPlaceId = safeTrim(placeId);
  if (!normalizedPlaceId) return null;
  return `https://www.google.com/maps/search/?api=1&query=Google&query_place_id=${encodeURIComponent(normalizedPlaceId)}`;
}

/**
 * Retourne la cible par défaut d'une action fidélité à partir des infos Business.
 *
 * Priorité :
 * - Google : page Google Maps construite depuis `placeId`, sinon placeholder.
 * - Réseaux sociaux / Tripadvisor : URL configurée dans Business, sinon placeholder.
 *
 * @param {LoyaltyActionSource} source Plateforme concernée.
 * @param {OrgBusinessConfigs | null} configs Configuration Business courante.
 * @returns {string} URL par défaut à réutiliser dans l'UI "Actions".
 * @example
 * getDefaultActionTarget("instagram", configs);
 */
export function getDefaultActionTarget(source: LoyaltyActionSource, configs: OrgBusinessConfigs | null): string {
  if (source === "google") {
    return buildGooglePlacePageUrl(configs?.placeId) ?? ACTION_TARGET_PLACEHOLDERS.google;
  }

  const businessTargets: Partial<Record<LoyaltyActionSource, string | null>> = {
    instagram: configs?.instagramUrl ?? null,
    tiktok: configs?.tiktokUrl ?? null,
    facebook: configs?.facebookUrl ?? null,
    tripadvisor: configs?.tripadvisorUrl ?? null,
  };

  return businessTargets[source] ?? ACTION_TARGET_PLACEHOLDERS[source];
}

/**
 * Détermine si une organisation a déjà configuré ses informations "Business".
 *
 * @param {OrgBusinessConfigs | null} configs Configs chargées via {@link loadOrgBusinessConfigsForOrg}.
 * @returns {boolean} `true` si les champs clés sont renseignés.
 * @example
 * const configured = isBusinessInfoConfigured(configs);
 */
export function isBusinessInfoConfigured(configs: OrgBusinessConfigs | null): boolean {
  if (!configs) return false;
  return Boolean(configs.name && configs.address && configs.phone && configs.defaultLanguage);
}

/**
 * Charge les informations d'entreprise (Business) configurées pour une organisation.
 *
 * Stockage : `public.configs` (clé {@link ORG_CONFIGS_CONFIG_KEY}) sous forme de JSON:
 * `{ name, address, phone, defaultLanguage, placeId }`.
 *
 * @param {SupabaseClient} client Client Supabase authentifié.
 * @param {string} orgId Identifiant d'organisation (tenant).
 * @returns {Promise<OrgBusinessConfigs | null>} Configs, ou `null` si aucune entrée n'existe.
 * @example
 * const configs = await loadOrgBusinessConfigsForOrg(supabase, "org-123");
 */
export async function loadOrgBusinessConfigsForOrg(
  client: SupabaseClient,
  orgId: string,
): Promise<OrgBusinessConfigs | null> {
  const { data, error } = await client
    .from("configs")
    .select("id, version, data, created_at")
    .eq("org_id", orgId)
    .eq("key", ORG_CONFIGS_CONFIG_KEY)
    .order("version", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<ConfigRow>();

  if (error || !data) return null;
  return normalizeOrgBusinessConfigs(data.data);
}

export type SaveOrgBusinessConfigsResult = {
  ok: boolean;
  error: string | null;
};

export async function saveOrgBusinessConfigsForOrgDetailed(
  client: SupabaseClient,
  params: { orgId: string; gameId: string; configs: Partial<OrgBusinessConfigs> },
): Promise<SaveOrgBusinessConfigsResult> {
  const current = await loadOrgBusinessConfigsForOrg(client, params.orgId);
  const merged: OrgBusinessConfigs = {
    name: safeTrim(params.configs.name ?? current?.name),
    address: safeTrim(params.configs.address ?? current?.address),
    phone: safeTrim(params.configs.phone ?? current?.phone),
    defaultLanguage: safeLanguage(params.configs.defaultLanguage ?? current?.defaultLanguage),
    placeId: safeTrim(params.configs.placeId ?? current?.placeId),
    reviewUrl: safeTrim(params.configs.reviewUrl ?? current?.reviewUrl),
    instagramUrl: safeTrim(params.configs.instagramUrl ?? current?.instagramUrl),
    facebookUrl: safeTrim(params.configs.facebookUrl ?? current?.facebookUrl),
    tiktokUrl: safeTrim(params.configs.tiktokUrl ?? current?.tiktokUrl),
    tripadvisorUrl: safeTrim(params.configs.tripadvisorUrl ?? current?.tripadvisorUrl),
  };

  const latestResponse = await client
    .from("configs")
    .select("id, version, created_at")
    .eq("org_id", params.orgId)
    .eq("key", ORG_CONFIGS_CONFIG_KEY)
    .order("version", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<Pick<ConfigRow, "id" | "version" | "created_at">>();

  const nextVersion = (latestResponse.error ? 0 : latestResponse.data?.version ?? 0) + 1;

  const { error } = await client.from("configs").insert({
    org_id: params.orgId,
    game_id: params.gameId,
    key: ORG_CONFIGS_CONFIG_KEY,
    version: nextVersion,
    data: merged,
  });

  return {
    ok: !error,
    error: error ? String((error as { message?: unknown }).message ?? "unknown") : null,
  };
}

/**
 * Sauvegarde (versionne) les informations d'entreprise d'une organisation.
 *
 * La table `configs` est historisée via `version` : on écrit une nouvelle ligne à chaque modification.
 *
 * @param {SupabaseClient} client Client Supabase authentifié.
 * @param {{ orgId: string; gameId: string; configs: Partial<OrgBusinessConfigs> }} params Paramètres de sauvegarde.
 * @returns {Promise<boolean>} `true` si la sauvegarde a réussi, sinon `false`.
 * @example
 * await saveOrgBusinessConfigsForOrg(supabase, { orgId: "org-123", gameId: "game-456", configs: { name: "Revyu" } });
 */
export async function saveOrgBusinessConfigsForOrg(
  client: SupabaseClient,
  params: { orgId: string; gameId: string; configs: Partial<OrgBusinessConfigs> },
): Promise<boolean> {
  const result = await saveOrgBusinessConfigsForOrgDetailed(client, params);
  return result.ok;
}

/**
 * Charge le Google Place ID configuré pour une organisation.
 *
 * La valeur est stockée dans `public.configs` sous une entrée "key/value"
 * (clé {@link GOOGLE_PLACE_ID_CONFIG_KEY}) afin de rester multi-tenant.
 *
 * @param {SupabaseClient} client Client Supabase authentifié.
 * @param {string} orgId Identifiant d'organisation (tenant).
 * @returns {Promise<string | null>} Place ID configuré, ou `null` si absent.
 * @example
 * const placeId = await loadGooglePlaceIdForOrg(supabase, "org-123");
 */
export async function loadGooglePlaceIdForOrg(client: SupabaseClient, orgId: string): Promise<string | null> {
  const orgConfigs = await loadOrgBusinessConfigsForOrg(client, orgId);
  if (orgConfigs?.placeId) return orgConfigs.placeId;

  const { data, error } = await client
    .from("configs")
    .select("id, version, data, created_at")
    .eq("org_id", orgId)
    .eq("key", GOOGLE_PLACE_ID_CONFIG_KEY)
    .order("version", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<ConfigRow>();

  if (error || !data) return null;

  const payload = isRecord(data.data) ? data.data : {};
  return safeTrim(payload.placeId);
}

/**
 * Sauvegarde (versionne) le Google Place ID d'une organisation.
 *
 * La table `configs` est historisée via `version` : on écrit une nouvelle ligne à chaque modification.
 * Si `placeId` est vide, la config est quand même écrite avec `{ placeId: null }` afin de permettre
 * une "suppression" logique.
 *
 * @param {SupabaseClient} client Client Supabase authentifié.
 * @param {{ orgId: string; gameId: string; placeId: string | null }} params Paramètres de sauvegarde.
 * @param {string} params.orgId Org id (tenant).
 * @param {string} params.gameId Un game id du tenant (requis par le schéma `configs.game_id NOT NULL`).
 * @param {string | null} params.placeId Place ID à stocker.
 * @returns {Promise<boolean>} `true` si la sauvegarde a réussi, sinon `false`.
 * @example
 * await saveGooglePlaceIdForOrg(supabase, { orgId: "org-123", gameId: "game-456", placeId: "ChIJ..." });
 */
export async function saveGooglePlaceIdForOrg(
  client: SupabaseClient,
  params: { orgId: string; gameId: string; placeId: string | null },
): Promise<boolean> {
  const normalized = safeTrim(params.placeId);

  // Best effort : garde la clé "orgConfigs" synchronisée (nouveau format).
  await saveOrgBusinessConfigsForOrg(client, { orgId: params.orgId, gameId: params.gameId, configs: { placeId: normalized } });

  const latestResponse = await client
    .from("configs")
    .select("id, version, created_at")
    .eq("org_id", params.orgId)
    .eq("key", GOOGLE_PLACE_ID_CONFIG_KEY)
    .order("version", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<Pick<ConfigRow, "id" | "version" | "created_at">>();

  const nextVersion = (latestResponse.error ? 0 : latestResponse.data?.version ?? 0) + 1;

  const { error } = await client.from("configs").insert({
    org_id: params.orgId,
    game_id: params.gameId,
    key: GOOGLE_PLACE_ID_CONFIG_KEY,
    version: nextVersion,
    data: { placeId: normalized },
  });

  return !error;
}
