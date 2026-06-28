import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { AUTH_ENTRY_PATH, ONBOARDING_PATH } from '../lib/routes';
import { isSuperAdminUser } from '../lib/superAdmin';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowUnverified?: boolean;
  allowIncompleteOnboarding?: boolean;
}

/**
 * Protège une route privée en exigeant une session active et, par défaut, un onboarding finalisé.
 *
 * @param {{ children: React.ReactNode; allowUnverified?: boolean; allowIncompleteOnboarding?: boolean }} props Propriétés du composant.
 * @param {React.ReactNode} props.children Contenu privé à rendre si l'accès est autorisé.
 * @param {boolean} [props.allowUnverified=false] Conserve le contrat historique ; la vérification téléphone est temporairement bypassée.
 * @param {boolean} [props.allowIncompleteOnboarding=false] Autorise exceptionnellement l'accès à l'écran d'onboarding tant qu'il n'est pas finalisé.
 * @returns {JSX.Element} Les enfants, un écran de chargement ou une redirection adaptée.
 * @throws {never} Ne lève pas d'erreur ; les refus d'accès sont gérés par redirection.
 * @example
 * <ProtectedRoute allowIncompleteOnboarding>
 *   <Onboarding />
 * </ProtectedRoute>
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowUnverified: _allowUnverified = false,
  allowIncompleteOnboarding = false,
}) => {
  const { user, isAuthenticated, isLoading, isProfileLoading, isOnboardingComplete } = useAuth();
  const location = useLocation();
  const isSuperAdmin = isSuperAdminUser(user);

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
    return <Navigate to={AUTH_ENTRY_PATH} state={{ from: location }} replace />;
  }

  if (!isSuperAdmin && !allowIncompleteOnboarding && !isOnboardingComplete) {
    return <Navigate to={ONBOARDING_PATH} state={{ from: location }} replace />;
  }

  return <>{children}</>;
};
