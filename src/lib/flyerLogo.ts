import type { DbClient } from "./dbClient";

/**
 * Logo imprimé sur les flyers et plaques : distinct du logo du jeu (centre de la roue),
 * stocké dans les configs de l'établissement sous sa propre clé.
 */
export const FLYER_LOGO_CONFIG_KEY = "flyerLogo";
export const FLYER_LOGO_MAX_BYTES = 5 * 1024 * 1024;
export const FLYER_LOGO_ACCEPT = "image/png,image/jpeg,image/webp,image/svg+xml";

type ConfigRow = { version: number | null; data: unknown };

async function loadLatest(client: DbClient, orgId: string): Promise<ConfigRow | null> {
  const { data, error } = await client
    .from("configs")
    .select("version, data")
    .eq("org_id", orgId)
    .eq("key", FLYER_LOGO_CONFIG_KEY)
    .order("version", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<ConfigRow>();
  if (error || !data) return null;
  let payload = data.data;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      payload = null;
    }
  }
  return { version: data.version, data: payload };
}

export async function loadFlyerLogo(client: DbClient, orgId: string): Promise<string | null> {
  const row = await loadLatest(client, orgId);
  const value = (row?.data as { logoDataUrl?: unknown } | null)?.logoDataUrl;
  return typeof value === "string" && value.startsWith("data:image/") ? value : null;
}

export async function saveFlyerLogo(client: DbClient, orgId: string, logoDataUrl: string | null): Promise<boolean> {
  const latest = await loadLatest(client, orgId);
  const { error } = await client.from("configs").insert({
    org_id: orgId,
    game_id: null,
    key: FLYER_LOGO_CONFIG_KEY,
    version: (latest?.version ?? 0) + 1,
    data: { logoDataUrl },
  });
  return !error;
}
