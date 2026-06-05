import { createClient, type SupportedStorage } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const AUTH_STORAGE_MODE_KEY = "revyu_auth_storage_mode";

type AuthStorageMode = "local" | "session";

const nullStorage: Storage = {
  get length() {
    return 0;
  },
  clear: () => {},
  getItem: () => null,
  key: () => null,
  removeItem: () => {},
  setItem: () => {},
};

/**
 * Retourne le mode de persistance souhaité pour l'auth Supabase (localStorage vs sessionStorage).
 *
 * Le mode est stocké dans `localStorage` via la clé {@link AUTH_STORAGE_MODE_KEY}. La valeur `"session"`
 * force l'utilisation de `sessionStorage`; toute autre valeur (ou absence de valeur) active le mode `"local"`.
 *
 * @returns {"local" | "session"} Le mode d'auth actif ("local" par défaut).
 * @throws {never} Ne lève pas d'erreur ; retombe sur "local" si la valeur est absente/invalide.
 * @example
 * const mode = getAuthStorageMode(); // "local" | "session"
 */
function getAuthStorageMode(): AuthStorageMode {
  try {
    return localStorage.getItem(AUTH_STORAGE_MODE_KEY) === "session" ? "session" : "local";
  } catch {
    return "local";
  }
}

/**
 * Définit le mode de stockage utilisé par Supabase Auth pour persister la session.
 *
 * Le mode est persisté dans `localStorage` (clé {@link AUTH_STORAGE_MODE_KEY}) afin d'être relu au prochain
 * chargement et de piloter dynamiquement le storage utilisé par Supabase Auth.
 *
 * @param {"local" | "session"} mode Mode de persistance : "local" (persistant) ou "session" (onglet courant).
 * @returns {void}
 * @throws {never} Ne lève pas d'erreur ; ignore silencieusement les échecs d'accès à `localStorage`.
 * @example
 * setAuthStorageMode("session"); // session non persistée au redémarrage du navigateur
 */
export function setAuthStorageMode(mode: AuthStorageMode): void {
  try {
    if (mode === "session") {
      localStorage.setItem(AUTH_STORAGE_MODE_KEY, "session");
      return;
    }
    localStorage.removeItem(AUTH_STORAGE_MODE_KEY);
  } catch {}
}

function safeGetItem(storage: Storage, key: string): string | null | undefined {
  try {
    return storage.getItem(key);
  } catch {
    return undefined;
  }
}

function safeSetItem(storage: Storage, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveItem(storage: Storage, key: string): boolean {
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function isPkceStorageKey(key: string): boolean {
  return (
    key.includes("code-verifier") ||
    key.includes("code_verifier") ||
    key.includes("oauth_state") ||
    key.includes("oauth-state")
  );
}

function getPkceCookieName(key: string): string {
  return `revyu_pkce_${key.replace(/[^A-Za-z0-9_-]/g, "_")}`;
}

function getCookie(name: string): string | null {
  try {
    const needle = `${name}=`;
    const parts = document.cookie.split("; ");
    for (const part of parts) {
      if (!part.startsWith(needle)) continue;
      return decodeURIComponent(part.slice(needle.length));
    }
    return null;
  } catch {
    return null;
  }
}

function setCookie(name: string, value: string): void {
  try {
    const secure = (() => {
      try {
        return window.location.protocol === "https:";
      } catch {
        return false;
      }
    })();
    document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; SameSite=Lax${secure ? "; Secure" : ""}`;
  } catch {}
}

function deleteCookie(name: string): void {
  try {
    const secure = (() => {
      try {
        return window.location.protocol === "https:";
      } catch {
        return false;
      }
    })();
    document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax${secure ? "; Secure" : ""}`;
  } catch {}
}

function getPkceCookieValue(key: string): string | null {
  return getCookie(getPkceCookieName(key));
}

function setPkceCookieValue(key: string, value: string): void {
  setCookie(getPkceCookieName(key), value);
}

function deletePkceCookieValue(key: string): void {
  deleteCookie(getPkceCookieName(key));
}

function getSafeLocalStorage(): Storage {
  try {
    return localStorage;
  } catch {
    return nullStorage;
  }
}

/**
 * Retourne le stockage Web actuellement actif selon le mode d'auth (local vs session).
 *
 * Comportement best-effort :
 * - si le mode est `"session"`, tente `sessionStorage` ;
 * - sinon tente `localStorage`, puis `sessionStorage` en fallback ;
 * - si aucun storage Web n'est accessible, retourne un storage en mémoire (no-op).
 *
 * @returns {Storage} Le stockage Web à utiliser pour Supabase Auth.
 * @throws {never} Ne lève pas d'erreur ; retombe sur un storage no-op si l'accès est bloqué.
 * @example
 * const storage = getActiveWebStorage();
 * storage.setItem("key", "value");
 */
function getActiveWebStorage(): Storage {
  if (getAuthStorageMode() === "session") {
    try {
      return sessionStorage;
    } catch {}
  }
  try {
    return localStorage;
  } catch {
    try {
      return sessionStorage;
    } catch {
      return nullStorage;
    }
  }
}

/**
 * Supprime les tokens Supabase Auth potentiellement présents dans `localStorage` et `sessionStorage`.
 *
 * Utile quand on change de mode de persistance (remember me) : cela évite de garder des tokens
 * dans un autre storage que celui actuellement configuré.
 *
 * @returns {void}
 * @throws {never} Ne lève pas d'erreur ; ignore les erreurs d'accès aux storages.
 * @example
 * setAuthStorageMode("session");
 * purgeSupabaseAuthTokens();
 */
export function purgeSupabaseAuthTokens(): void {
  const shouldRemove = (key: string) => key.startsWith("sb-") && key.endsWith("-auth-token");
  const storages: Storage[] = [];
  try {
    storages.push(localStorage);
  } catch {}
  try {
    storages.push(sessionStorage);
  } catch {}
  for (const storage of storages) {
    const keys: string[] = [];
    let length = 0;
    try {
      length = storage.length;
    } catch {
      continue;
    }
    for (let i = 0; i < length; i += 1) {
      try {
        const key = storage.key(i);
        if (key) keys.push(key);
      } catch {
        break;
      }
    }
    for (const key of keys) {
      if (shouldRemove(key)) {
        try {
          storage.removeItem(key);
        } catch {}
      }
    }
  }
}

const dynamicStorage: SupportedStorage = {
  /**
   * Lit une valeur depuis le storage actif (local/session) avec un fallback cookie limité au PKCE.
   *
   * Le fallback cookie ne s'applique qu'aux clés liées au flux PKCE (ex. `code_verifier`, `oauth_state`)
   * et uniquement lorsque l'accès au Web Storage échoue (mode privé strict, bloqueur, sandbox, etc.).
   * Il ne sert pas à persister des tokens de session Supabase.
   *
   * @param {string} key Clé lue par Supabase Auth.
   * @returns {string | null} Valeur associée, ou `null` si absente/inaccessible.
   * @throws {never} Ne lève pas d'erreur ; retourne `null` en cas d'échec.
   * @example
   * // Utilisé indirectement par Supabase Auth
   * const value = dynamicStorage.getItem("supabase.auth.token");
   */
  getItem: (key) => {
    const local = getSafeLocalStorage();
    const activeStorage = getActiveWebStorage();
    let value = safeGetItem(activeStorage, key);
    if (value === undefined && activeStorage !== local) value = safeGetItem(local, key);

    if (isPkceStorageKey(key) && (value === undefined || value === null)) {
      const cookieValue = getPkceCookieValue(key);
      if (cookieValue !== null) return cookieValue;
    }

    if (value !== undefined) return value;
    return null;
  },
  /**
   * Écrit une valeur dans le storage actif (local/session) avec un fallback cookie limité au PKCE.
   *
   * Si l'écriture dans le Web Storage échoue et que la clé correspond au PKCE, la valeur est stockée
   * en cookie `revyu_pkce_*` (cookie de session, `SameSite=Lax`, `Path=/`, `Secure` si HTTPS).
   * Ce fallback est volontairement à portée limitée : il vise uniquement à permettre au redirect PKCE
   * de se terminer quand le storage navigateur est indisponible.
   *
   * @param {string} key Clé écrite par Supabase Auth.
   * @param {string} value Valeur à stocker.
   * @returns {void}
   * @throws {never} Ne lève pas d'erreur ; ignore les échecs d'écriture.
   * @example
   * // Utilisé indirectement par Supabase Auth
   * dynamicStorage.setItem("sb-foo-auth-token", "...");
   */
  setItem: (key, value) => {
    const local = getSafeLocalStorage();
    const activeStorage = getActiveWebStorage();
    let ok = safeSetItem(activeStorage, key, value);
    if (!ok && activeStorage !== local) ok = safeSetItem(local, key, value);
    if (isPkceStorageKey(key) && !ok) {
      setPkceCookieValue(key, value);
    }
  },
  /**
   * Supprime une valeur du storage actif (local/session) et du fallback cookie PKCE le cas échéant.
   *
   * La suppression du cookie ne s'applique qu'aux clés PKCE (ex. `code_verifier`, `oauth_state`).
   *
   * @param {string} key Clé à supprimer.
   * @returns {void}
   * @throws {never} Ne lève pas d'erreur ; ignore les échecs de suppression.
   * @example
   * // Utilisé indirectement par Supabase Auth
   * dynamicStorage.removeItem("supabase.auth.code_verifier");
   */
  removeItem: (key) => {
    const local = getSafeLocalStorage();
    const activeStorage = getActiveWebStorage();
    if (!safeRemoveItem(activeStorage, key) && activeStorage !== local) {
      safeRemoveItem(local, key);
    }
    if (isPkceStorageKey(key)) deletePkceCookieValue(key);
  },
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
 * Le storage est sélectionné dynamiquement en fonction du mode (clé {@link AUTH_STORAGE_MODE_KEY} dans
 * `localStorage`). Les accès aux storages navigateur sont encapsulés avec des `try/catch` et retombent
 * sur un fallback afin d'éviter de casser l'application quand `localStorage`/`sessionStorage` sont bloqués.
 *
 * Fallback cookie (portée limitée) : si le Web Storage est indisponible, les valeurs strictement
 * nécessaires au flux PKCE (ex. `code_verifier`, `oauth_state`) peuvent être stockées en cookie de session
 * (`revyu_pkce_*`) pour permettre de finaliser un redirect OAuth. Les tokens de session Supabase ne sont
 * pas censés être persistés via ce mécanisme.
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
