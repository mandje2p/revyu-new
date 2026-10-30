import type { LoyaltyScreenPaths } from "loyalty-kit/spa";
import { getStoredToken } from "./apiClient";

/** API de la Fidélité (loyalty-kit), servie sur le même domaine que l'app (proxy Vite en local). */
export const LOYALTY_API = "/api/loyalty";

/** Une page par section de l'onglet Fidélité : le menu de Nina remplace les onglets du kit. */
export const LOYALTY_SECTION_PATHS = {
  tableau: "/fidelite/tableau",
  membres: "/fidelite/membres",
  programme: "/fidelite/programme",
  carte: "/fidelite/carte",
  formulaire: "/fidelite/inscription",
} as const;
export const LOYALTY_TILL_PATH = "/fidelite/caisse";

export const loyaltyPaths: LoyaltyScreenPaths = {
  tab: (tab, params = {}) => {
    const q = new URLSearchParams(params).toString();
    return `${LOYALTY_SECTION_PATHS[tab]}${q ? `?${q}` : ""}`;
  },
  till: LOYALTY_TILL_PATH,
};

export type LoyaltySession =
  | { status: "ready"; role: "owner" | "staff"; slug: string; cardPrefix: string }
  | { status: "blocked"; role: "owner" | "staff" }
  | { status: "error"; message: string };

let pending: { token: string; job: Promise<LoyaltySession> } | null = null;

/**
 * Ouvre la session de la Fidélité : les écrans du kit n'envoient que des cookies, le serveur recopie donc
 * le jeton Nina dans un cookie réservé à /api/loyalty. Une seule fois par jeton (connexion, prise en main).
 */
export function openLoyaltySession(): Promise<LoyaltySession> {
  const token = getStoredToken() ?? "";
  if (pending?.token === token) return pending.job;
  const job = fetch("/api/loyalty-session", { method: "POST", credentials: "same-origin", headers: { Authorization: `Bearer ${token}` } })
    .then(async (res): Promise<LoyaltySession> => {
      const body = (await res.json().catch(() => ({}))) as { blocked?: boolean; role?: "owner" | "staff"; slug?: string; cardPrefix?: string; error?: string };
      if (!res.ok) return { status: "error", message: body.error ?? "Fidélité indisponible" };
      if (body.blocked) return { status: "blocked", role: body.role ?? "staff" };
      return { status: "ready", role: body.role ?? "staff", slug: body.slug ?? "", cardPrefix: body.cardPrefix ?? "" };
    })
    .catch((): LoyaltySession => ({ status: "error", message: "Fidélité indisponible, vérifiez votre connexion." }));
  pending = { token, job };
  // Un refus (essai expiré, erreur) ne reste pas en cache : après un paiement, la page suivante réessaie.
  void job.then((s) => {
    if (s.status !== "ready" && pending?.job === job) pending = null;
  });
  return job;
}

/** Ferme la session de la Fidélité (déconnexion de Nina). */
export function closeLoyaltySession(): void {
  pending = null;
  void fetch("/api/loyalty-session", { method: "DELETE", credentials: "same-origin" }).catch(() => undefined);
}
