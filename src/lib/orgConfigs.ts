import type { SupabaseClient } from "@supabase/supabase-js";

export const GOOGLE_PLACE_ID_CONFIG_KEY = "revyu.google.place_id.v1";
export const ORG_CONFIGS_CONFIG_KEY = "orgConfigs";

type JsonObject = Record<string, unknown>;

type ConfigRow = {
  id: string;
  version: number;
  data: JsonObject | null;
  created_at?: string;
};

// #region debug-point D:reporter
const reportOrgConfigsDebug = (hypothesisId: string, msg: string, data: Record<string, unknown>) =>
  fetch("http://127.0.0.1:7777/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId: "business-save-refresh",
      runId: "pre-fix",
      hypothesisId,
      location: "src/lib/orgConfigs.ts",
      msg: `[DEBUG] ${msg}`,
      data,
      ts: Date.now(),
    }),
  }).catch(() => null);
// #endregion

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
  };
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

  // #region debug-point B:load-query
  await reportOrgConfigsDebug("B", "loadOrgBusinessConfigsForOrg query finished", {
    orgId,
    hasData: Boolean(data),
    version: data?.version ?? null,
    error: error ? String((error as { message?: unknown }).message ?? "unknown") : null,
  });
  // #endregion

  if (error || !data) return null;
  return normalizeOrgBusinessConfigs(data.data);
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
  const current = await loadOrgBusinessConfigsForOrg(client, params.orgId);
  const merged: OrgBusinessConfigs = {
    name: safeTrim(params.configs.name ?? current?.name),
    address: safeTrim(params.configs.address ?? current?.address),
    phone: safeTrim(params.configs.phone ?? current?.phone),
    defaultLanguage: safeLanguage(params.configs.defaultLanguage ?? current?.defaultLanguage),
    placeId: safeTrim(params.configs.placeId ?? current?.placeId),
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

  // #region debug-point D:insert-query
  await reportOrgConfigsDebug("D", "saveOrgBusinessConfigsForOrg insert finished", {
    orgId: params.orgId,
    gameId: params.gameId,
    nextVersion,
    merged,
    error: error ? String((error as { message?: unknown }).message ?? "unknown") : null,
  });
  // #endregion

  return !error;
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
