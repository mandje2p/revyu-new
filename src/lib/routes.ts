/**
 * Landing page publique (racine du domaine).
 */
export const LANDING_PATH = "/";
/** Pages légales publiques (contenu dans `src/landing/legal.ts`). */
export const LEGAL_PATHS = {
  mentionsLegales: "/mentions-legales",
  confidentialite: "/confidentialite",
  cgv: "/cgv",
} as const;
export type LegalPageKey = keyof typeof LEGAL_PATHS;

/**
 * Chemin public principal affichant les écrans d'authentification.
 */
export const AUTH_ENTRY_PATH = "/auth";

/**
 * Chemin privé principal du tableau de bord admin.
 */
export const DASHBOARD_PATH = "/dashboard";

/**
 * Chemin privé réservé au cockpit super-admin.
 */
export const SUPER_ADMIN_PATH = "/super-admin";
export const SUPER_ADMIN_USERS_PATH = "/super-admin/users";
/** Fiche d'un client : `/super-admin/users/:id`. */
export const superAdminAccountPath = (id: string) => `${SUPER_ADMIN_USERS_PATH}/${encodeURIComponent(id)}`;
export const SUPER_ADMIN_PROSPECTION_PATH = "/super-admin/prospection";
export const SUPER_ADMIN_FLYERS_PATH = "/super-admin/flyers";

/**
 * Alias historiques conservés pour ne pas casser les anciens liens d'auth.
 */
export const AUTH_ALIAS_PATH = "/auth";
export const AUTH_LOGIN_PATH = "/auth/login";
export const AUTH_SIGNUP_PATH = "/auth/signup";
export const AUTH_FORGOT_PASSWORD_PATH = "/auth/forgot-password";
export const AUTH_CALLBACK_PATH = "/auth/callback";
export const AUTH_RESET_PASSWORD_PATH = "/auth/reset-password";
export const VERIFY_EMAIL_PATH = "/verify-email";

/**
 * Route publique de la page de connexion variante Google-only.
 */
export const LOGIN_PATH = "/login";

/**
 * Clé `sessionStorage` consommée par l'écran d'auth pour afficher un toast
 * post-callback (ex: "E-mail confirmé, vous pouvez vous connecter").
 *
 * Valeur sérialisée : `{ tone: "success" | "info" | "error", message: string }`.
 */
export const REVUY_PENDING_TOAST_KEY = "revyu.pending_toast";

/**
 * Clé `sessionStorage` utilisée par l'OAuth Google pour mémoriser la route d'origine
 * à rejoindre après le callback la base MySQL. Lue puis supprimée par `AuthCallback`.
 */
export const REVUY_OAUTH_REDIRECT_KEY = "revyu_oauth_redirect";

/**
 * Chemins privés liés au parcours d'activation.
 */
export const VERIFY_PHONE_PATH = "/verify-phone";
export const ONBOARDING_PATH = "/onboarding";

type SanitizeInternalRedirectOptions = {
  fallbackPath?: string;
  blockedPaths?: string[];
};

/**
 * Valide une redirection interne et retourne un fallback sûr sinon.
 *
 * @param {unknown} candidate Valeur candidate à valider.
 * @param {SanitizeInternalRedirectOptions} [options] Options de validation.
 * @param {string} [options.fallbackPath="/dashboard"] Route de repli si la valeur n'est pas un chemin interne sûr.
 * @param {string[]} [options.blockedPaths=[]] Routes explicitement interdites pour éviter les boucles.
 * @returns {string} Un chemin relatif interne sûr.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const redirect = sanitizeInternalRedirectPath(location.state?.from?.pathname, {
 *   blockedPaths: ["/", "/auth"],
 * });
 */
export function sanitizeInternalRedirectPath(
  candidate: unknown,
  { fallbackPath = DASHBOARD_PATH, blockedPaths = [] }: SanitizeInternalRedirectOptions = {},
): string {
  if (typeof candidate !== "string") return fallbackPath;
  if (!candidate.startsWith("/")) return fallbackPath;
  if (candidate.startsWith("//")) return fallbackPath;
  if (candidate.includes("://")) return fallbackPath;
  if (candidate.includes("\\") || candidate.includes("\n") || candidate.includes("\r")) return fallbackPath;
  if (blockedPaths.includes(candidate)) return fallbackPath;
  return candidate;
}
