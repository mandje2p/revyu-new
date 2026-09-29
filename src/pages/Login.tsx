import { useState } from "react";
import { SignInPage } from "../components/ui/sign-in-page";
import { useAuth, friendlyAuthError } from "../hooks/useAuth";

/**
 * Route publique `/login` — page d'auth unifiée (connexion + création de compte).
 *
 * Le toggle entre les deux modes se fait en local dans `SignInPage` (pas de navigation).
 * Branche le composant sur les actions l'authentification exposées par `useAuth`
 * (login email/password, OAuth Google, reset password).
 *
 * @returns {JSX.Element} La page d'auth.
 * @throws {never} Les erreurs la base MySQL sont capturées et affichées dans la UI.
 * @example
 * // Accès direct via URL ou redirection depuis un guard.
 * navigate("/login");
 */
export const Login = (): JSX.Element => {
  const { login, signInWithGoogle, forgotPassword } = useAuth();
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [successMessage, setSuccessMessage] = useState<string | undefined>(undefined);

  const handleSignIn = async (email: string, password: string, rememberMe: boolean) => {
    setErrorMessage(undefined);
    setSuccessMessage(undefined);
    try {
      await login(email, password, rememberMe);
    } catch (error) {
      setErrorMessage(friendlyAuthError(error));
    }
  };

  const handleGoogleSignIn = async (rememberMe: boolean) => {
    setErrorMessage(undefined);
    setSuccessMessage(undefined);
    try {
      await signInWithGoogle(rememberMe);
    } catch (error) {
      setErrorMessage(friendlyAuthError(error));
    }
  };

  const handleResetPassword = async (email: string) => {
    setErrorMessage(undefined);
    try {
      await forgotPassword(email);
      setSuccessMessage("Un lien de réinitialisation vient d'être envoyé à votre adresse e-mail.");
    } catch (error) {
      setErrorMessage(friendlyAuthError(error));
    }
  };

  return (
    <SignInPage
      onSignIn={handleSignIn}
      onGoogleSignIn={handleGoogleSignIn}
      onResetPassword={handleResetPassword}
      errorMessage={errorMessage}
      successMessage={successMessage}
    />
  );
};
