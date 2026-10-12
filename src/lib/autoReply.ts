import type { DbClient } from "./dbClient";

export const AUTO_REPLY_SETTINGS_CONFIG_KEY = "autoReply.settings.v1";
export const AUTO_REPLY_STATS_CONFIG_KEY = "autoReply.stats.v1";

/** Temps moyen estimé pour rédiger et publier une réponse manuelle à un avis Google. */
export const MANUAL_REPLY_MINUTES = 5;

export type ReviewRating = 1 | 2 | 3 | 4 | 5;
export type AutoReplyMode = "auto" | "approval";
export type AutoReplyTone = "friendly" | "professional";
export type AutoReplyLength = "short" | "medium" | "long";

export type AutoReplySettings = {
  enabled: boolean;
  rules: Record<ReviewRating, AutoReplyMode>;
  tone: AutoReplyTone;
  useEmojis: boolean;
  length: AutoReplyLength;
};

export type AutoReplyStats = {
  postedCount: number;
};

export const RATINGS: ReviewRating[] = [5, 4, 3, 2, 1];

export const LENGTH_MAX_CHARS: Record<AutoReplyLength, number> = {
  short: 300,
  medium: 600,
  long: 1000,
};

export const DEFAULT_AUTO_REPLY_SETTINGS: AutoReplySettings = {
  enabled: false,
  rules: { 5: "auto", 4: "auto", 3: "approval", 2: "approval", 1: "approval" },
  tone: "friendly",
  useEmojis: true,
  length: "medium",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** Valide un payload stocké champ par champ ; tout champ absent ou invalide reprend sa valeur par défaut. */
export function normalizeAutoReplySettings(value: unknown): AutoReplySettings {
  const raw = isRecord(value) ? value : {};
  const rawRules = isRecord(raw.rules) ? raw.rules : {};
  const rules = { ...DEFAULT_AUTO_REPLY_SETTINGS.rules };
  for (const rating of RATINGS) {
    const mode = rawRules[String(rating)];
    if (mode === "auto" || mode === "approval") rules[rating] = mode;
  }
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_AUTO_REPLY_SETTINGS.enabled,
    rules,
    tone: raw.tone === "friendly" || raw.tone === "professional" ? raw.tone : DEFAULT_AUTO_REPLY_SETTINGS.tone,
    useEmojis: typeof raw.useEmojis === "boolean" ? raw.useEmojis : DEFAULT_AUTO_REPLY_SETTINGS.useEmojis,
    length: raw.length === "short" || raw.length === "medium" || raw.length === "long" ? raw.length : DEFAULT_AUTO_REPLY_SETTINGS.length,
  };
}

/** Heures gagnées par rapport à une réponse manuelle, arrondies à la demi-heure inférieure. */
export function hoursSaved(postedCount: number): number {
  const hours = (Math.max(0, postedCount) * MANUAL_REPLY_MINUTES) / 60;
  return Math.floor(hours * 2) / 2;
}

type ConfigRow = { version: number | null; data: unknown };

async function loadLatestConfig(client: DbClient, orgId: string, key: string): Promise<ConfigRow | null> {
  const { data, error } = await client
    .from("configs")
    .select("version, data")
    .eq("org_id", orgId)
    .eq("key", key)
    .order("version", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<ConfigRow>();
  if (error || !data) return null;
  const payload = typeof data.data === "string" ? safeParse(data.data) : data.data;
  return { version: data.version, data: payload };
}

function safeParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export async function loadAutoReplySettings(client: DbClient, orgId: string): Promise<AutoReplySettings> {
  const row = await loadLatestConfig(client, orgId, AUTO_REPLY_SETTINGS_CONFIG_KEY);
  return normalizeAutoReplySettings(row?.data);
}

export async function saveAutoReplySettings(
  client: DbClient,
  params: { orgId: string; gameId: string | null; settings: AutoReplySettings },
): Promise<boolean> {
  const latest = await loadLatestConfig(client, params.orgId, AUTO_REPLY_SETTINGS_CONFIG_KEY);
  const { error } = await client.from("configs").insert({
    org_id: params.orgId,
    game_id: params.gameId,
    key: AUTO_REPLY_SETTINGS_CONFIG_KEY,
    version: (latest?.version ?? 0) + 1,
    data: normalizeAutoReplySettings(params.settings),
  });
  return !error;
}

/** Compteur alimenté par le service de publication des réponses (lecture seule côté app). */
export async function loadAutoReplyStats(client: DbClient, orgId: string): Promise<AutoReplyStats> {
  const row = await loadLatestConfig(client, orgId, AUTO_REPLY_STATS_CONFIG_KEY);
  const raw = isRecord(row?.data) ? row!.data : {};
  const count = Number(raw.postedCount);
  return { postedCount: Number.isFinite(count) && count > 0 ? Math.floor(count) : 0 };
}
