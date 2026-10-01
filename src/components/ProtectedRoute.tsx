import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { AUTH_ENTRY_PATH, ONBOARDING_PATH, VERIFY_EMAIL_PATH } from '../lib/routes';
import { isSuperAdminUser } from '../lib/superAdmin';
import { NinaLoader } from './NinaLoader';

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
  const { user, isAuthenticated, isLoading, isProfileLoading, isWorkspaceLoading, isOnboardingComplete, isEmailVerified } = useAuth();
  const location = useLocation();
  const isSuperAdmin = isSuperAdminUser(user);

  if (isLoading || (isAuthenticated && (isProfileLoading || isWorkspaceLoading))) {
    return <NinaLoader />;
  }

  if (!isAuthenticated) {
    return <Navigate to={AUTH_ENTRY_PATH} state={{ from: location }} replace />;
  }

  // Permettre l'accès à l'Onboarding même sans email_verified (le mail est envoyé à la fin de l'onboarding).
  if (!isSuperAdmin && !allowIncompleteOnboarding && !isOnboardingComplete) {
    return <Navigate to={ONBOARDING_PATH} state={{ from: location }} replace />;
  }

  // Après l'onboarding (ou si pas en onboarding incomplet), l'adresse e-mail doit être confirmée avant tout accès.
  if (!isSuperAdmin && !allowIncompleteOnboarding && !isEmailVerified) {
    return <Navigate to={VERIFY_EMAIL_PATH} replace />;
  }

  return <>{children}</>;
};
