import React, { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SignInPage } from "../components/ui/sign-in-page";
import { useToast } from "../components/Toast";
import { useAuth } from "../hooks/useAuth";
import { consumePendingToast, setPendingToast } from "../lib/pendingToast";
import { writeBillingPlanPreference, parseBillingPlanCode } from "../lib/billing";
import {
  AUTH_ALIAS_PATH,
  AUTH_CALLBACK_PATH,
  AUTH_ENTRY_PATH,
  LANDING_PATH,
  AUTH_FORGOT_PASSWORD_PATH,
  AUTH_LOGIN_PATH,
  AUTH_SIGNUP_PATH,
  DASHBOARD_PATH,
  REVUY_OAUTH_REDIRECT_KEY,
  sanitizeInternalRedirectPath,
  VERIFY_PHONE_PATH,
} from "../lib/routes";

type AuthLandingProps = {
  initialMode?: "signin" | "signup";
};

/**
 * Affiche l'écran public de connexion à la racine et calcule la meilleure redirection post-auth.
 *
 * Au montage, lit un éventuel "toast différé" déposé par `AuthCallback` (ex: confirmation
 * d'e-mail réussie) et le pousse via `useToast()` puis le supprime de `sessionStorage`.
 *
 * @returns {JSX.Element} Le formulaire de connexion principal avec CTA d'inscription et OAuth Google.
 * @throws {never} Ne lève pas d'erreur ; les échecs d'auth sont affichés dans l'interface enfant.
 * @example
 * <AuthLanding initialMode="signup" />
 */
export const AuthLanding = ({ initialMode = "signin" }: AuthLandingProps): JSX.Element => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, signup, signInWithGoogle, forgotPassword } = useAuth();
  const { pushToast } = useToast();

  useEffect(() => {
    const pending = consumePendingToast();
    if (!pending) return;
    pushToast({ tone: pending.tone, message: pending.message, durationMs: pending.durationMs });
  }, [pushToast]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const planParam = params.get("plan");
    if (!planParam) return;

    let normalizedPlan = planParam.toLowerCase();
    if (normalizedPlan === "monthly" || normalizedPlan === "month") normalizedPlan = "monthly_intro";
    if (normalizedPlan === "annual") normalizedPlan = "yearly";

    const planCode = parseBillingPlanCode(normalizedPlan);
    if (planCode) {
      writeBillingPlanPreference(window.localStorage, planCode);
    }
  }, [location.search]);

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
      blockedPaths: [LANDING_PATH, AUTH_ENTRY_PATH, AUTH_ALIAS_PATH, AUTH_LOGIN_PATH, AUTH_SIGNUP_PATH, AUTH_FORGOT_PASSWORD_PATH, AUTH_CALLBACK_PATH],
    });

  const handleSignIn = async (email: string, password: string, rememberMe: boolean) => {
    await login(email, password, rememberMe);
    const from = getSafeRedirectPath();
    navigate(from, { replace: true });
  };

  const handleGoogleSignIn = async () => {
    const from = getSafeRedirectPath();
    sessionStorage.setItem(REVUY_OAUTH_REDIRECT_KEY, from);
    await signInWithGoogle(true);
  };

  const handleResetPassword = async (email: string) => {
    await forgotPassword(email);
  };

  const handleSignUp = async (email: string, password: string, phone: string, fullName: string) => {
    const signupResult = await signup(email, password, phone, fullName);
    if (!signupResult.hasActiveSession) {
      setPendingToast({
        tone: "info",
        message: `E-mail de confirmation envoyé à ${email.trim().toLowerCase()}. Vérifiez votre boîte de réception puis cliquez sur le lien pour valider votre inscription.`,
      });
      navigate(AUTH_LOGIN_PATH, { replace: true });
      return;
    }
    navigate(VERIFY_PHONE_PATH, {
      replace: true,
      state: {
        autoSendOtp: true,
        prefilledPhone: phone,
      },
    });
  };

  const handleCreateAccount = async (email: string, password: string) => {
    const signupResult = await signup(email, password, "", "");
    if (!signupResult.hasActiveSession) {
      setPendingToast({
        tone: "info",
        message: `E-mail de confirmation envoyé à ${email.trim().toLowerCase()}. Vérifiez votre boîte de réception puis cliquez sur le lien pour valider votre inscription.`,
      });
      return { hasActiveSession: false };
    }
    navigate(VERIFY_PHONE_PATH, {
      replace: true,
      state: { autoSendOtp: true, prefilledPhone: "" },
    });
    return { hasActiveSession: true };
  };

  return (
    <SignInPage
      initialMode={initialMode}
      onSignIn={handleSignIn}
      onGoogleSignIn={handleGoogleSignIn}
      onCreateAccount={handleCreateAccount}
      onResetPassword={handleResetPassword}
    />
  );
};
