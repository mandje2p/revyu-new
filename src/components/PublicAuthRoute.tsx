import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import {
  AUTH_ALIAS_PATH,
  AUTH_CALLBACK_PATH,
  AUTH_ENTRY_PATH,
  LANDING_PATH,
  AUTH_FORGOT_PASSWORD_PATH,
  AUTH_LOGIN_PATH,
  AUTH_SIGNUP_PATH,
  DASHBOARD_PATH,
  ONBOARDING_PATH,
  VERIFY_PHONE_PATH,
  sanitizeInternalRedirectPath,
} from "../lib/routes";

type PublicAuthRouteProps = {
  children: React.ReactNode;
};

/**
 * Rend les écrans publics d'auth tant qu'aucune session admin exploitable n'est prête.
 *
 * @param {{ children: React.ReactNode }} props Propriétés du composant.
 * @param {React.ReactNode} props.children Contenu public à afficher pour un visiteur non connecté.
 * @returns {JSX.Element} Le contenu public, un loader ou une redirection vers l'étape privée adaptée.
 * @throws {never} Ne lève pas d'erreur ; l'accès est géré par redirection.
 * @example
 * <PublicAuthRoute>
 *   <AuthLanding />
 * </PublicAuthRoute>
 */
export const PublicAuthRoute = ({ children }: PublicAuthRouteProps): JSX.Element => {
  const { isAuthenticated, isLoading, isProfileLoading, isPhoneVerified, isOnboardingComplete } = useAuth();
  const location = useLocation();
  const nextPrivatePath = sanitizeInternalRedirectPath((location.state as { from?: { pathname?: string } } | null)?.from?.pathname, {
    fallbackPath: DASHBOARD_PATH,
    blockedPaths: [
      LANDING_PATH,
      AUTH_ENTRY_PATH,
      AUTH_ALIAS_PATH,
      AUTH_LOGIN_PATH,
      AUTH_SIGNUP_PATH,
      AUTH_FORGOT_PASSWORD_PATH,
      AUTH_CALLBACK_PATH,
    ],
  });

  if (isLoading || (isAuthenticated && isProfileLoading)) {
    return (
      <div className="min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#C4BAD9] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[#6b7280] text-[14px]">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <>{children}</>;
  }

  if (!isPhoneVerified) {
    return <Navigate to={VERIFY_PHONE_PATH} replace state={{ from: { pathname: nextPrivatePath } }} />;
  }

  if (!isOnboardingComplete) {
    return <Navigate to={ONBOARDING_PATH} replace state={{ from: { pathname: nextPrivatePath } }} />;
  }

  return <Navigate to={nextPrivatePath} replace />;
};
