import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CustomLogin } from "../components/ui/custom-login";
import { useAuth } from "../hooks/useAuth";
import {
  AUTH_ALIAS_PATH,
  AUTH_CALLBACK_PATH,
  AUTH_ENTRY_PATH,
  AUTH_FORGOT_PASSWORD_PATH,
  AUTH_LOGIN_PATH,
  AUTH_SIGNUP_PATH,
  DASHBOARD_PATH,
  sanitizeInternalRedirectPath,
} from "../lib/routes";

/**
 * Affiche l'écran public de connexion à la racine et calcule la meilleure redirection post-auth.
 *
 * @returns {JSX.Element} Le formulaire de connexion principal avec CTA d'inscription et OAuth Google.
 * @throws {never} Ne lève pas d'erreur ; les échecs d'auth sont affichés dans l'interface enfant.
 * @example
 * <AuthLanding />
 */
export const AuthLanding = (): JSX.Element => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, signInWithGoogle, forgotPassword } = useAuth();

  /**
   * Sécurise la redirection après connexion/OAuth et évite les boucles vers les écrans publics d'auth.
   *
   * @returns {string} Route privée sûre, ou `/dashboard` si aucune cible valide n'est disponible.
   * @throws {never} Ne lève pas d'erreur.
   * @example
   * const nextPath = getSafeRedirectPath();
   */
  const getSafeRedirectPath = (): string =>
    sanitizeInternalRedirectPath((location.state as { from?: { pathname?: string } } | null)?.from?.pathname, {
      fallbackPath: DASHBOARD_PATH,
      blockedPaths: [AUTH_ENTRY_PATH, AUTH_ALIAS_PATH, AUTH_LOGIN_PATH, AUTH_SIGNUP_PATH, AUTH_FORGOT_PASSWORD_PATH, AUTH_CALLBACK_PATH],
    });

  const handleSignIn = async (email: string, password: string, rememberMe: boolean) => {
    await login(email, password, rememberMe);
    const from = getSafeRedirectPath();
    navigate(from, { replace: true });
  };

  const handleGoogleSignIn = async () => {
    const from = getSafeRedirectPath();
    sessionStorage.setItem("revyu_oauth_redirect", from);
    await signInWithGoogle(true);
  };

  const handleResetPassword = async (email: string) => {
    await forgotPassword(email);
  };

  const handleCreateAccount = () => {
    navigate(AUTH_SIGNUP_PATH);
  };

  return (
    <CustomLogin
      onSignIn={handleSignIn}
      onGoogleSignIn={handleGoogleSignIn}
      onResetPassword={handleResetPassword}
      onCreateAccount={handleCreateAccount}
    />
  );
};
