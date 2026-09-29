import type { AuthUser } from "./dbClient";

const PASSWORD_PROVIDERS = new Set(["email", "password"]);

/**
 * Indique si l'utilisateur la base MySQL courant dispose d'un mot de passe (provider email/password).
 *
 * Un compte inscrit via Google/Apple/etc. n'a pas de mot de passe par défaut : il faut lui
 * proposer un flow "Définir un mot de passe" plutôt qu'un changement de mot de passe.
 *
 * @param {AuthUser | null | undefined} user Utilisateur la base MySQL courant (peut être `null` si non connecté).
 * @returns {boolean} `true` si une identité `email` est liée au compte, sinon `false`.
 * @throws {never} Ne lève pas d'erreur ; toute identité invalide est ignorée.
 * @example
 * if (hasPasswordProvider(user)) {
 *   // afficher le formulaire "Changer de mot de passe"
 * } else {
 *   // afficher le formulaire "Définir un mot de passe" (compte Google/Apple/etc.)
 * }
 */
export function hasPasswordProvider(user: AuthUser | null | undefined): boolean {
  if (!user) return false;
  const identities = Array.isArray(user.identities) ? user.identities : [];
  for (const identity of identities) {
    if (!identity || typeof identity !== "object") continue;
    const provider = (identity as { provider?: unknown }).provider;
    if (typeof provider === "string" && PASSWORD_PROVIDERS.has(provider)) {
      return true;
    }
  }
  return false;
}

/**
 * Liste les providers (OAuth/SSO) liés au compte la base MySQL, hors provider email/password.
 *
 * @param {AuthUser | null | undefined} user Utilisateur la base MySQL courant.
 * @returns {string[]} Liste des providers OAuth/SSO distincts (`"google"`, `"apple"`, etc.).
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * listSocialProviders(user); // ["google"]
 */
export function listSocialProviders(user: AuthUser | null | undefined): string[] {
  if (!user) return [];
  const identities = Array.isArray(user.identities) ? user.identities : [];
  const socialProviders = new Set<string>();
  for (const identity of identities) {
    if (!identity || typeof identity !== "object") continue;
    const provider = (identity as { provider?: unknown }).provider;
    if (typeof provider === "string" && !PASSWORD_PROVIDERS.has(provider)) {
      socialProviders.add(provider);
    }
  }
  return Array.from(socialProviders);
}
