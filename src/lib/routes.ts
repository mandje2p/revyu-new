/**
 * Chemin public principal affichant les écrans d'authentification.
 */
export const AUTH_ENTRY_PATH = "/";

/**
 * Chemin privé principal du tableau de bord admin.
 */
export const DASHBOARD_PATH = "/dashboard";

/**
 * Chemin privé réservé au cockpit super-admin.
 */
export const SUPER_ADMIN_PATH = "/super-admin";
export const SUPER_ADMIN_USERS_PATH = "/super-admin/users";
export const SUPER_ADMIN_PROSPECTION_PATH = "/super-admin/prospection";

/**
 * Alias historiques conservés pour ne pas casser les anciens liens d'auth.
 */
export const AUTH_ALIAS_PATH = "/auth";
export const AUTH_LOGIN_PATH = "/auth/login";
export const AUTH_SIGNUP_PATH = "/auth/signup";
export const AUTH_FORGOT_PASSWORD_PATH = "/auth/forgot-password";
export const AUTH_CALLBACK_PATH = "/auth/callback";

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
