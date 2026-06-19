export type PlayLinkParams = {
  origin: string;
  gameId?: string | null;
};

export const PUBLIC_SB_URL_STORAGE_KEY = "revyu.public.supabase.url";
export const PUBLIC_SB_ANON_KEY_STORAGE_KEY = "revyu.public.supabase.anonKey";

export type PublicSupabaseRuntimeConfig = {
  sbUrl?: string | null;
  sbAnonKey?: string | null;
};

const PUBLIC_GAME_ID_PATTERN = /^[A-Za-z0-9_-]{1,120}$/;

/**
 * Normalise un `gameId` public provenant de l'URL ou du storage.
 *
 * La validation reste volontairement légère : on accepte les identifiants courts
 * attendus côté app/tests (`game-123`) ainsi que les UUIDs, tout en rejetant les
 * caractères exotiques inutiles en entrée publique.
 *
 * @param {unknown} value Valeur brute à normaliser.
 * @returns {string | null} Identifiant nettoyé si valide, sinon `null`.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * normalizePublicGameId(" game-123 ");
 */
export function normalizePublicGameId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return PUBLIC_GAME_ID_PATTERN.test(trimmed) ? trimmed : null;
}

/**
 * Construit une URL absolue courte vers la route `/play`.
 *
 * Les secrets n'appartiennent pas à l'URL publique : seul `gameId` est exposé
 * pour garder un lien partageable et lisible.
 *
 * @param {PlayLinkParams} params Paramètres de construction du lien.
 * @param {string} params.origin Origine absolue de l'application publique.
 * @param {string | null | undefined} [params.gameId] Identifiant public du jeu à injecter dans l'URL si valide.
 * @returns {string} URL absolue vers `/play`.
 * @throws {Error} Si `origin` est vide.
 * @example
 * buildPlayLink({
 *   origin: "https://app.example.com",
 *   gameId: "550e8400-e29b-41d4-a716-446655440000",
 * });
 */
export function buildPlayLink(params: PlayLinkParams): string {
  const origin = String(params.origin ?? "").trim();
  if (!origin) throw new Error("origin is required");

  const url = new URL("/play", origin);
  const qs = url.searchParams;
  const gameId = normalizePublicGameId(params.gameId);
  if (gameId) qs.set("gameId", gameId);

  return url.toString();
}

/**
 * Persiste en local la configuration publique Supabase utilisée par `/play`
 * puis par `public/fortune-wheel.html`.
 *
 * @param {Storage} storage Web Storage cible.
 * @param {PublicSupabaseRuntimeConfig} config Valeurs runtime publiques à exposer au jeu.
 * @param {string | null | undefined} [config.sbUrl] URL publique Supabase à mettre à disposition du jeu.
 * @param {string | null | undefined} [config.sbAnonKey] Clé anonyme publique Supabase à mettre à disposition du jeu.
 * @returns {void}
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * seedPublicSupabaseRuntime(localStorage, { sbUrl: "https://xyz.supabase.co", sbAnonKey: "anon-key" });
 */
export function seedPublicSupabaseRuntime(storage: Storage, config: PublicSupabaseRuntimeConfig): void {
  try {
    const sbUrl = typeof config.sbUrl === "string" ? config.sbUrl.trim() : "";
    const sbAnonKey = typeof config.sbAnonKey === "string" ? config.sbAnonKey.trim() : "";

    if (sbUrl) storage.setItem(PUBLIC_SB_URL_STORAGE_KEY, sbUrl);
    else storage.removeItem(PUBLIC_SB_URL_STORAGE_KEY);

    if (sbAnonKey) storage.setItem(PUBLIC_SB_ANON_KEY_STORAGE_KEY, sbAnonKey);
    else storage.removeItem(PUBLIC_SB_ANON_KEY_STORAGE_KEY);
  } catch {
    // ignore
  }
}

/**
 * Tente de retrouver le `gameId` pertinent pour la génération d'un lien/QR :
 * - priorise `localStorage["revyu.games.selectedId"]`
 * - fallback : 1er jeu trouvé dans `localStorage["revyu.games.v1"]`
 *
 * @param {Storage} storage Web Storage (ex: `localStorage`).
 * @returns {string | null} L'UUID du jeu, ou `null` si introuvable.
 * @throws {never} Ne lève pas d'erreur (best-effort).
 * @example
 * const gameId = getGameIdFromStorage(localStorage);
 */
export function getGameIdFromStorage(storage: Storage): string | null {
  try {
    const selectedId = normalizePublicGameId(storage.getItem("revyu.games.selectedId"));
    if (selectedId) return selectedId;

    const gamesRaw = storage.getItem("revyu.games.v1");
    if (!gamesRaw) return null;
    const parsed = JSON.parse(gamesRaw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;

    const first = parsed.find((g) => g && typeof g === "object" && typeof (g as any).id === "string");
    return first ? normalizePublicGameId((first as any).id) : null;
  } catch {
    return null;
  }
}

/**
 * Construit un lien `/play` en utilisant :
 * - `window.location.origin` (si disponible)
 * - le `gameId` extrait du storage
 * @returns {string} URL absolue (ou `"/play"` si `window` n'est pas disponible).
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const link = resolvePlayLink();
 */
export function resolvePlayLink(): string {
  try {
    if (typeof window === "undefined") return "/play";

    const gameId = getGameIdFromStorage(localStorage);
    return buildPlayLink({ origin: window.location.origin, gameId });
  } catch {
    return "/play";
  }
}
