// API de Nina Fidélité, servie par le serveur de Nina sous /api/fidelite. Le tableau de bord
// s'authentifie avec la session Nina (jeton gardé par l'app Nina dans ce navigateur).

import { BASE_PATH } from "@/lib/base-path";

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

/**
 * Pas connecté à Nina : page de connexion. Le scanner a la sienne (/fidelite/connexion), qui ramène au
 * scanner ; celle de Nina finit toujours sur le tableau de bord de Nina.
 */
export function toNinaLogin() {
  const path = window.location.pathname;
  if (path.startsWith(`${BASE_PATH}/scanner`)) {
    window.location.assign(`${BASE_PATH}/connexion?retour=${encodeURIComponent(path.slice(BASE_PATH.length))}`);
    return;
  }
  window.location.assign("/login");
}

/** Connexion avec le compte Nina (même route que la page de connexion de Nina). */
export async function ninaLogin(email: string, password: string): Promise<{ token: string } | { error: string }> {
  try {
    const res = await fetch(`${API_ORIGIN}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const body = (await res.json().catch(() => ({}))) as { token?: string };
    if (res.ok && body.token) return { token: body.token };
    if (res.status === 400 || res.status === 401) return { error: "E-mail ou mot de passe incorrect." };
    return { error: "La connexion n’a pas abouti. Réessayez dans un instant." };
  } catch {
    return { error: "Serveur injoignable — vérifiez votre connexion." };
  }
}

/** Garde la session comme le fait l'app Nina (même clé), pour le scanner et le tableau de bord. */
export function storeNinaToken(value: string) {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, value);
  } catch {
    // Stockage bloqué (navigation privée) : la connexion ne tiendra que le temps de la page.
  }
}
