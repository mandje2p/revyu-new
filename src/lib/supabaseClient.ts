import { createClient, type SupportedStorage } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const AUTH_STORAGE_MODE_KEY = "revyu_auth_storage_mode";

type AuthStorageMode = "local" | "session";

/**
 * Retourne le mode de persistance souhaité pour l'auth Supabase (localStorage vs sessionStorage).
 *
 * @returns {"local" | "session"} Le mode d'auth actif ("local" par défaut).
 * @throws {never} Ne lève pas d'erreur ; retombe sur "local" si la valeur est absente/invalide.
 * @example
 * const mode = getAuthStorageMode(); // "local" | "session"
 */
function getAuthStorageMode(): AuthStorageMode {
  return sessionStorage.getItem(AUTH_STORAGE_MODE_KEY) === "session" ? "session" : "local";
}

/**
 * Définit le mode de stockage utilisé par Supabase Auth pour persister la session.
 *
 * @param {"local" | "session"} mode Mode de persistance : "local" (persistant) ou "session" (onglet courant).
 * @returns {void}
 * @throws {DOMException} Si l'accès à `sessionStorage` est bloqué (politique navigateur, mode privé, quota dépassé).
 * @example
 * setAuthStorageMode("session"); // session non persistée au redémarrage du navigateur
 */
export function setAuthStorageMode(mode: AuthStorageMode): void {
  if (mode === "session") {
    sessionStorage.setItem(AUTH_STORAGE_MODE_KEY, "session");
    return;
  }
  sessionStorage.removeItem(AUTH_STORAGE_MODE_KEY);
}

/**
 * Retourne le stockage Web actuellement actif selon le mode d'auth (local vs session).
 *
 * @returns {Storage} Le stockage Web à utiliser pour Supabase Auth.
 * @throws {DOMException} Si l'accès à `localStorage`/`sessionStorage` est bloqué.
 * @example
 * const storage = getActiveWebStorage();
 * storage.setItem("key", "value");
 */
function getActiveWebStorage(): Storage {
  return getAuthStorageMode() === "session" ? sessionStorage : localStorage;
}

/**
 * Supprime les tokens Supabase Auth potentiellement présents dans `localStorage` et `sessionStorage`.
 *
 * Utile quand on change de mode de persistance (remember me) : cela évite de garder des tokens
 * dans un autre storage que celui actuellement configuré.
 *
 * @returns {void}
 * @throws {DOMException} Si l'accès à `localStorage`/`sessionStorage` est bloqué.
 * @example
 * setAuthStorageMode("session");
 * purgeSupabaseAuthTokens();
 */
export function purgeSupabaseAuthTokens(): void {
  const shouldRemove = (key: string) => key.startsWith("sb-") && key.endsWith("-auth-token");
  for (const storage of [localStorage, sessionStorage]) {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key) keys.push(key);
    }
    for (const key of keys) {
      if (shouldRemove(key)) storage.removeItem(key);
    }
  }
}

const dynamicStorage: SupportedStorage = {
  getItem: (key) => getActiveWebStorage().getItem(key),
  setItem: (key, value) => getActiveWebStorage().setItem(key, value),
  removeItem: (key) => getActiveWebStorage().removeItem(key),
};

/**
 * Indique si l'application est correctement configurée pour utiliser Supabase (URL + anon key).
 *
 * @type {boolean}
 * @example
 * if (!isSupabaseConfigured) {
 *   // Afficher un écran de configuration / fallback
 * }
 */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

/**
 * Client Supabase configuré pour le flux PKCE avec un storage dynamique (local/session).
 *
 * Peut être `null` si les variables d'environnement `VITE_SUPABASE_URL` ou `VITE_SUPABASE_ANON_KEY`
 * ne sont pas fournies.
 *
 * @type {import("@supabase/supabase-js").SupabaseClient | null}
 * @example
 * if (supabase) {
 *   const { data } = await supabase.from("profiles").select("*").limit(1);
 * }
 */
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: { storage: dynamicStorage, persistSession: true, autoRefreshToken: true, flowType: "pkce" },
    })
  : null;
