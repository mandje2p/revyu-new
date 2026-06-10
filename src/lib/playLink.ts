export type PlayLinkParams = {
  origin: string;
  gameId?: string | null;
  sbUrl?: string | null;
  sbAnonKey?: string | null;
};

/**
 * Construit une URL absolue vers la route `/play` en y ajoutant les query params nécessaires
 * pour que le jeu embedded (`/public/fortune-wheel.html`) puisse appeler l'Edge Function Supabase `log-spin`
 * sans backend intermédiaire.
 *
 * Les paramètres sont ajoutés uniquement si présents :
 * - `gameId` : UUID du jeu (utilisé par l'Edge Function pour retrouver `org_id`)
 * - `sbUrl` : URL du projet Supabase (ex: `https://xxxx.supabase.co`)
 * - `sbAnonKey` : clé anon (public) du projet Supabase
 *
 * @param {PlayLinkParams} params Paramètres de construction du lien.
 * @returns {string} URL absolue vers `/play` (avec query params si disponibles).
 * @throws {Error} Si `origin` est vide.
 * @example
 * buildPlayLink({
 *   origin: "https://app.example.com",
 *   gameId: "550e8400-e29b-41d4-a716-446655440000",
 *   sbUrl: "https://xyz.supabase.co",
 *   sbAnonKey: "eyJhbGciOi...",
 * });
 */
export function buildPlayLink(params: PlayLinkParams): string {
  const origin = String(params.origin ?? "").trim();
  if (!origin) throw new Error("origin is required");

  const url = new URL("/play", origin);
  const qs = url.searchParams;

  const gameId = typeof params.gameId === "string" ? params.gameId.trim() : "";
  const sbUrl = typeof params.sbUrl === "string" ? params.sbUrl.trim() : "";
  const sbAnonKey = typeof params.sbAnonKey === "string" ? params.sbAnonKey.trim() : "";

  if (gameId) qs.set("gameId", gameId);
  if (sbUrl) qs.set("sbUrl", sbUrl);
  if (sbAnonKey) qs.set("sbAnonKey", sbAnonKey);

  return url.toString();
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
    const selectedId = storage.getItem("revyu.games.selectedId");
    if (selectedId && String(selectedId).trim()) return String(selectedId).trim();

    const gamesRaw = storage.getItem("revyu.games.v1");
    if (!gamesRaw) return null;
    const parsed = JSON.parse(gamesRaw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;

    const first = parsed.find((g) => g && typeof g === "object" && typeof (g as any).id === "string");
    return first ? String((first as any).id).trim() || null : null;
  } catch {
    return null;
  }
}

/**
 * Construit un lien `/play` en utilisant :
 * - `window.location.origin` (si disponible)
 * - le `gameId` extrait du storage
 * - les variables d'environnement Vite `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`
 *
 * @returns {string} URL absolue (ou `"/play"` si `window` n'est pas disponible).
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const link = resolvePlayLink();
 */
export function resolvePlayLink(): string {
  try {
    if (typeof window === "undefined") return "/play";

    const gameId = getGameIdFromStorage(localStorage);
    const sbUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? null;
    const sbAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? null;

    return buildPlayLink({ origin: window.location.origin, gameId, sbUrl, sbAnonKey });
  } catch {
    return "/play";
  }
}
