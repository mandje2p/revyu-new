// API de Nina Fidélité, servie par le serveur de Nina sous /api/fidelite. Le tableau de bord
// s'authentifie avec la session Nina (jeton gardé par l'app Nina dans ce navigateur).

const API_ORIGIN: string = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? "" : "http://localhost:3001");
const AUTH_TOKEN_KEY = "authToken";

/** Adresse d'une route de l'API : apiUrl("/data") → /api/fidelite/data. */
export const apiUrl = (path: string) => `${API_ORIGIN}/api/fidelite${path}`;

/** Adresse absolue d'une route publique (lien Apple Wallet partagé hors de l'app). */
export const publicApiUrl = (path: string) => (API_ORIGIN || (typeof window === "undefined" ? "" : window.location.origin)) + `/api/fidelite${path}`;

function token(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

/** Appel authentifié (tableau de bord) : ajoute le jeton de la session Nina. */
export function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const t = token();
  if (t) headers.set("Authorization", `Bearer ${t}`);
  return fetch(apiUrl(path), { ...init, headers, cache: "no-store" });
}

/** Pas connecté à Nina : retour à la page de connexion de Nina. */
export function toNinaLogin() {
  window.location.assign("/login");
}
