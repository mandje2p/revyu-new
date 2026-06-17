import type { SupabaseClient } from "@supabase/supabase-js";

export const GOOGLE_PLACE_ID_CONFIG_KEY = "revyu.google.place_id.v1";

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

