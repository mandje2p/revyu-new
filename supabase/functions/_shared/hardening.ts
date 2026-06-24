import { safeTrim } from "./security.ts";

export type RpcErrorLike = {
  code?: string | null;
  message?: string | null;
} | null | undefined;

export type RpcFailureResponse = {
  status: number;
  error: string;
};

/**
 * Détermine si le front public doit demander au backend de choisir le gain.
 *
 * Le client durci n'envoie plus le résultat local de la roue ; il envoie un simple
 * signal `serverSelect` ou un bloc `spin` sans booléen `win`.
 *
 * @param {{ serverSelect?: boolean | null; win?: boolean | null } | null | undefined} spin Bloc `spin` reçu du client.
 * @returns {boolean} `true` si la sélection doit être faite côté serveur.
 * @throws {never} Retourne `false` pour un enrichissement joueur sans nouveau spin.
 * @example
 * shouldSelectWinServerSide({ serverSelect: true });
 */
export function shouldSelectWinServerSide(spin: { serverSelect?: boolean | null; win?: boolean | null } | null | undefined): boolean {
  if (!spin) return false;
  if (spin.serverSelect === true) return true;
  return typeof spin.win !== "boolean";
}

/**
 * Convertit une erreur RPC du flux `log_public_spin` en réponse HTTP publique.
 *
 * @param {RpcErrorLike} error Erreur Supabase potentielle.
 * @returns {RpcFailureResponse | null} Réponse publique mappée, ou `null` si le caller doit générer un fallback 500.
 * @throws {never} Retourne `null` si l'erreur ne correspond à aucun cas métier connu.
 * @example
 * resolveLogSpinRpcFailure({ code: "23505", message: "Cet email a déjà été utilisé." });
 */
export function resolveLogSpinRpcFailure(error: RpcErrorLike): RpcFailureResponse | null {
  const code = safeTrim(error?.code);
  const message = safeTrim(error?.message);
  if (!message) return null;
  const lowerMessage = message.toLowerCase();

  if (
    code === "23505" &&
    (lowerMessage.includes("déjà") ||
      lowerMessage.includes("players_org_email_uidx") ||
      lowerMessage.includes("players_or_email_uidx") ||
      lowerMessage.includes("players_org_email_key"))
  ) {
    return { status: 409, error: message };
  }

  if (code === "P0002" || lowerMessage === "game not found") {
    return { status: 404, error: "Game not found" };
  }

  return null;
}

/**
 * Convertit une erreur RPC du flux `redeem_win_token` en réponse HTTP publique.
 *
 * @param {RpcErrorLike} error Erreur Supabase potentielle.
 * @returns {RpcFailureResponse | null} Réponse publique mappée, ou `null` pour laisser le caller exposer un fallback 500.
 * @throws {never} Retourne `null` si l'erreur ne correspond pas à un cas public connu.
 * @example
 * resolveRedeemRpcFailure({ code: "42501", message: "Member authentication required to redeem this token" });
 */
export function resolveRedeemRpcFailure(error: RpcErrorLike): RpcFailureResponse | null {
  const code = safeTrim(error?.code);
  const message = safeTrim(error?.message);
  if (!message) return null;
  const lowerMessage = message.toLowerCase();

  if (code === "P0002" && lowerMessage === "redemption not found") {
    return { status: 404, error: "Redemption not found" };
  }

  if (code === "42501") {
    return { status: 401, error: "Member authentication required to redeem this token" };
  }

  return null;
}
