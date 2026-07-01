import type { ToastTone } from "../components/Toast";
import { REVUY_PENDING_TOAST_KEY } from "./routes";

/**
 * Payload d'un toast différé, à afficher au prochain montage de l'écran d'auth.
 *
 * Sérialisé en JSON dans `sessionStorage` (clé `REVUY_PENDING_TOAST_KEY`)
 * par `AuthCallback`, puis consommé et supprimé par `AuthLanding` au mount.
 */
export interface PendingToast {
  tone: ToastTone;
  message: string;
  /**
   * Durée d'affichage du toast en millisecondes (par défaut 4000ms).
   * Permet de surcharger pour les messages importants qui doivent rester
   * plus longtemps à l'écran (ex: confirmation d'inscription).
   */
  durationMs?: number;
}

function isValidPendingToast(value: unknown): value is PendingToast {
  if (!value || typeof value !== "object") return false;
  const candidate = value as { tone?: unknown; message?: unknown };
  if (typeof candidate.message !== "string" || candidate.message.trim() === "") return false;
  return candidate.tone === "success" || candidate.tone === "error" || candidate.tone === "info";
}

/**
 * Écrit un toast à afficher plus tard, lu et supprimé par `consumePendingToast()`.
 *
 * @param {PendingToast} toast Toast à différer.
 * @returns {void}
 * @throws {never} Ne lève pas d'erreur ; best-effort sur `sessionStorage` indisponible.
 * @example
 * setPendingToast({ tone: "success", message: "E-mail confirmé." });
 */
export function setPendingToast(toast: PendingToast): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(REVUY_PENDING_TOAST_KEY, JSON.stringify(toast));
  } catch {
    /* sessionStorage peut être bloqué (mode privé, quotas) : on ne bloque pas le flow. */
  }
}

/**
 * Lit puis supprime le toast différé courant (one-shot).
 *
 * @returns {PendingToast | null} Le toast sérialisé, ou `null` si absent / invalide.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const toast = consumePendingToast();
 * if (toast) pushToast(toast);
 */
export function consumePendingToast(): PendingToast | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(REVUY_PENDING_TOAST_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(REVUY_PENDING_TOAST_KEY);
    const parsed: unknown = JSON.parse(raw);
    return isValidPendingToast(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
