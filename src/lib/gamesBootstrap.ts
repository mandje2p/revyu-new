import type { DbClient } from "./dbClient";
import type { PublicGameData } from "./apiClient";

const GAMES_STORAGE_KEY = "revyu.games.v1";
const SELECTED_GAME_ID_KEY = "revyu.games.selectedId";
const CURRENT_ORG_ID_STORAGE_KEY = "revyu.currentOrgId";

type GameRow = {
  id: string;
};

const DEFAULT_GAME_NAME = "Mon jeu";

type StoredGame = {
  id: string;
  orgId?: string;
  config?: Record<string, unknown>;
};

export type SeedGamesStorageOptions = {
  orgId?: string;
  forceSelectedId?: boolean;
};

/**
 * Détecte l'erreur PostgREST renvoyée quand la RPC `ensure_default_game` n'est pas encore déployée.
 *
 * @param {unknown} error Erreur la base MySQL/PostgREST candidate.
 * @returns {boolean} `true` si l'erreur correspond à une fonction RPC absente.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * if (isMissingEnsureDefaultGameRpc(error)) {
 *   // fallback legacy
 * }
 */
function isMissingEnsureDefaultGameRpc(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; message?: unknown; details?: unknown; hint?: unknown };
  const values = [candidate.message, candidate.details, candidate.hint]
    .filter((value): value is string => typeof value === "string")
    .join(" ");

  return candidate.code === "PGRST202" || values.includes("ensure_default_game");
}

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

function readCurrentOrgIdFromStorage(storage: Storage): string | null {
  try {
    const raw = storage.getItem(CURRENT_ORG_ID_STORAGE_KEY);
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
    return parsed.filter((g) => g && typeof g === "object" && typeof (g as { id?: unknown }).id === "string") as StoredGame[];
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

function writeCurrentOrgIdToStorage(storage: Storage, orgId: string | null): void {
  try {
    if (orgId) {
      storage.setItem(CURRENT_ORG_ID_STORAGE_KEY, orgId);
      return;
    }
    storage.removeItem(CURRENT_ORG_ID_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Supprime la sélection de jeu courante et les métadonnées d'organisation liées au bootstrap admin.
 *
 * @param {Storage} storage Web Storage à nettoyer.
 * @returns {void}
 * @example
 * clearGamesStorage(window.localStorage);
 */
export function clearGamesStorage(storage: Storage): void {
  try {
    storage.removeItem(GAMES_STORAGE_KEY);
    storage.removeItem(SELECTED_GAME_ID_KEY);
    storage.removeItem(CURRENT_ORG_ID_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Récupère (ou crée) un jeu par défaut pour une organisation.
 *
 * Stratégie :
 * - appelle en priorité la RPC la base MySQL `ensure_default_game(p_org_id, p_name)` ;
 * - si la migration RPC n'est pas encore déployée, fallback vers la stratégie legacy
 *   (lecture du premier jeu existant puis insertion directe).
 *
 * @param {DbClient} client Client de données initialisé (avec session).
 * @param {string} orgId UUID de l'organisation.
 * @returns {Promise<string | null>} UUID du jeu, ou `null` si l'opération échoue (best-effort).
 * @throws {never} Les erreurs la base MySQL sont absorbées et converties en `null`.
 * @example
 * const gameId = await ensureDefaultGameForOrg(db, orgId);
 */
export async function ensureDefaultGameForOrg(client: DbClient, orgId: string): Promise<string | null> {
  const trimmedOrgId = String(orgId ?? "").trim();
  if (!trimmedOrgId) return null;

  try {
    const rpc = await client.rpc<string>("ensure_default_game", {
      p_org_id: trimmedOrgId,
      p_name: DEFAULT_GAME_NAME,
    });

    if (!rpc.error) {
      const gameId = typeof rpc.data === "string" ? rpc.data.trim() : "";
      return gameId || null;
    }

    if (!isMissingEnsureDefaultGameRpc(rpc.error)) {
      return null;
    }

    const { data, error } = await client
      .from("games")
      .select("id")
      .eq("org_id", trimmedOrgId)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle<GameRow>();

    if (!error && data?.id) return data.id;
    if (error) return null;

    const inserted = await client
      .from("games")
      .insert({ org_id: trimmedOrgId, name: DEFAULT_GAME_NAME })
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
 * @param {SeedGamesStorageOptions} [options] Options de synchronisation (`orgId`, forçage de sélection).
 * @returns {void}
 * @example
 * seedGamesStorage(localStorage, "550e8400-e29b-41d4-a716-446655440000", { orgId: "org-1", forceSelectedId: true });
 */
export function seedGamesStorage(storage: Storage, gameId: string, options: SeedGamesStorageOptions = {}): void {
  const trimmed = String(gameId ?? "").trim();
  if (!trimmed) return;

  const orgId = typeof options.orgId === "string" ? options.orgId.trim() : "";
  const normalizedOrgId = orgId || null;
  const forceSelectedId = options.forceSelectedId === true;

  const currentOrgId = normalizedOrgId ? readCurrentOrgIdFromStorage(storage) : null;
  if (normalizedOrgId && currentOrgId && currentOrgId !== normalizedOrgId) {
    clearGamesStorage(storage);
  }

  const selectedId = readSelectedIdFromStorage(storage);
  const games = readGamesFromStorage(storage);

  const hasSelectedInGames = selectedId ? games.some((g) => String(g.id) === selectedId) : false;
  if (!forceSelectedId && selectedId && hasSelectedInGames) {
    if (normalizedOrgId && currentOrgId !== normalizedOrgId) {
      writeCurrentOrgIdToStorage(storage, normalizedOrgId);
    }
    return;
  }

  const existingGame = games.find((g) => String(g.id) === trimmed);
  const nextGame: StoredGame = {
    id: trimmed,
    config: existingGame?.config ?? ({} as Record<string, unknown>),
    ...(normalizedOrgId ? { orgId: normalizedOrgId } : existingGame?.orgId ? { orgId: existingGame.orgId } : {}),
  };

  const nextGames = existingGame
    ? games.map((game) => (String(game.id) === trimmed ? nextGame : game))
    : [...games, nextGame];

  writeGamesToStorage(storage, nextGames);
  writeSelectedIdToStorage(storage, trimmed);
  if (normalizedOrgId) {
    writeCurrentOrgIdToStorage(storage, normalizedOrgId);
  }
}

/**
 * Charge et stocke la configuration du jeu (prizes, actions, branding) depuis l'API ou la base MySQL
 * pour la page publique `/play`.
 *
 * @param {PublicGameData | DbClient} clientOrPayload Données publiques du jeu de l'API ou Client de données (legacy).
 * @param {Storage} storage Web Storage cible.
 * @param {string} [gameId] UUID du jeu à charger (utilisé uniquement si premier arg est DbClient).
 * @returns {Promise<void>} Complète quand la config est stockée (ou échoue silencieusement).
 * @throws {never} Ne lève pas d'erreur - erreurs absorbées.
 */
export async function seedPublicGameConfig(
  clientOrPayload: PublicGameData | DbClient,
  storage: Storage,
  gameId?: string
): Promise<void> {
  try {
    // Check if this is PublicGameData (has gameId property) or DbClient
    let payload: unknown;

    if ((clientOrPayload as Partial<PublicGameData>).gameId) {
      // This is PublicGameData from API
      payload = clientOrPayload;
    } else {
      // This is DbClient (legacy path)
      const client = clientOrPayload as DbClient;
      const trimmedGameId = String(gameId ?? "").trim();
      if (!trimmedGameId) return;

      const { data: rpcPayload, error } = await client.rpc("get_public_game_payload", {
        p_game_id: trimmedGameId,
      });

      if (error || !rpcPayload) {
        console.error("[seedPublicGameConfig] Failed to load game payload:", error?.message);
        return;
      }

      payload = rpcPayload;
    }

    if (!payload || typeof payload !== "object") return;

    const record = payload as Partial<Record<"prizes" | "actions" | "branding" | "display", unknown>>;
    const prizes = record.prizes;
    const actions = record.actions;
    const branding = record.branding as Record<string, unknown> | null;
    const display = record.display as Record<string, unknown> | null;

    if (Array.isArray(prizes) && prizes.length > 0) {
      try {
        storage.setItem("revyu.wheelPrizes.v1", JSON.stringify(prizes));
      } catch {
        // ignore storage error
      }
    }

    if (Array.isArray(actions) && actions.length > 0) {
      try {
        storage.setItem("revyu.wheelActions.v1", JSON.stringify(actions));
      } catch {
        // ignore storage error
      }
    }

    // Store branding with display info (gameTitle, gameSubtitle)
    if ((branding && typeof branding === "object") || (display && typeof display === "object")) {
      const brandingToStore = {
        ...branding,
        gameTitle: typeof display?.gameTitle === "string" ? display.gameTitle : undefined,
        gameSubtitle: typeof display?.gameSubtitle === "string" ? display.gameSubtitle : undefined,
      };
      try {
        storage.setItem("revyu.wheelBranding.v1", JSON.stringify(brandingToStore));
      } catch {
        // ignore storage error
      }
    }
  } catch (err) {
    console.error("[seedPublicGameConfig] Error:", err);
  }
}
