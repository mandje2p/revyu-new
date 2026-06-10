import type { SupabaseClient } from "@supabase/supabase-js";

const GAMES_STORAGE_KEY = "revyu.games.v1";
const SELECTED_GAME_ID_KEY = "revyu.games.selectedId";

type GameRow = {
  id: string;
};

type StoredGame = {
  id: string;
  config?: Record<string, unknown>;
};

function parseJsonArray(raw: string | null): unknown[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function readSelectedIdFromStorage(storage: Storage): string | null {
  try {
    const raw = storage.getItem(SELECTED_GAME_ID_KEY);
    const trimmed = typeof raw === "string" ? raw.trim() : "";
    return trimmed ? trimmed : null;
  } catch {
    return null;
  }
}

function readGamesFromStorage(storage: Storage): StoredGame[] {
  try {
    const parsed = parseJsonArray(storage.getItem(GAMES_STORAGE_KEY));
    if (!parsed) return [];
    return parsed.filter((g) => g && typeof g === "object" && typeof (g as any).id === "string") as StoredGame[];
  } catch {
    return [];
  }
}

function writeGamesToStorage(storage: Storage, games: StoredGame[]): void {
  try {
    storage.setItem(GAMES_STORAGE_KEY, JSON.stringify(games));
  } catch {
    // ignore
  }
}

function writeSelectedIdToStorage(storage: Storage, gameId: string): void {
  try {
    storage.setItem(SELECTED_GAME_ID_KEY, gameId);
  } catch {
    // ignore
  }
}

/**
 * Récupère (ou crée) un jeu par défaut pour une organisation.
 *
 * Stratégie :
 * - si au moins un jeu existe pour `org_id`, retourne son `id` (le plus ancien) ;
 * - sinon insère un jeu et retourne l'UUID créé.
 *
 * @param {SupabaseClient} client Client Supabase initialisé (avec session).
 * @param {string} orgId UUID de l'organisation.
 * @returns {Promise<string | null>} UUID du jeu, ou `null` si l'opération échoue (best-effort).
 * @example
 * const gameId = await ensureDefaultGameForOrg(supabase, orgId);
 */
export async function ensureDefaultGameForOrg(client: SupabaseClient, orgId: string): Promise<string | null> {
  try {
    const { data, error } = await client
      .from("games")
      .select("id")
      .eq("org_id", orgId)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle<GameRow>();

    if (!error && data?.id) return data.id;
    if (error) return null;

    const inserted = await client
      .from("games")
      .insert({ org_id: orgId, name: "Mon jeu" })
      .select("id")
      .single<GameRow>();

    if (inserted.error) return null;
    return inserted.data?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Sème `localStorage` pour que l'app dispose toujours d'un jeu sélectionné cohérent avec l'UUID DB.
 *
 * La fonction est best-effort et n'écrase pas une sélection existante valide.
 *
 * @param {Storage} storage Web Storage (typiquement `window.localStorage`).
 * @param {string} gameId UUID du jeu provenant de la DB.
 * @returns {void}
 * @example
 * seedGamesStorage(localStorage, "550e8400-e29b-41d4-a716-446655440000");
 */
export function seedGamesStorage(storage: Storage, gameId: string): void {
  const trimmed = String(gameId ?? "").trim();
  if (!trimmed) return;

  const selectedId = readSelectedIdFromStorage(storage);
  const games = readGamesFromStorage(storage);

  const hasSelectedInGames = selectedId ? games.some((g) => String(g.id) === selectedId) : false;
  if (selectedId && hasSelectedInGames) return;

  const nextSelectedId = trimmed;
  const nextGames = games.some((g) => String(g.id) === trimmed)
    ? games
    : [...games, { id: trimmed, config: {} as Record<string, unknown> }];

  writeGamesToStorage(storage, nextGames);
  writeSelectedIdToStorage(storage, nextSelectedId);
}

