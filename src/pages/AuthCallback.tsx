import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { setPendingToast } from "../lib/pendingToast";
import {
  AUTH_ALIAS_PATH,
  AUTH_CALLBACK_PATH,
  AUTH_ENTRY_PATH,
  AUTH_FORGOT_PASSWORD_PATH,
  AUTH_LOGIN_PATH,
  AUTH_SIGNUP_PATH,
  DASHBOARD_PATH,
  LANDING_PATH,
  ONBOARDING_PATH,
  REVUY_OAUTH_REDIRECT_KEY,
  sanitizeInternalRedirectPath,
} from "../lib/routes";

/**
 * Retour de « Continuer avec Google » (`/auth/callback#token=…`).
 *
 * Ouvre la session à partir du jeton déposé par l'API, puis redirige :
 * - nouveau compte → onboarding ;
 * - compte existant → page d'origine mémorisée (`sessionStorage.revyu_oauth_redirect`) ou tableau de bord
 *   (les gardes de route renvoient vers l'onboarding s'il n'est pas terminé).
 * En cas d'échec, revient à l'écran de connexion avec un message.
 *
 * @returns {JSX.Element} Écran d'attente pendant la finalisation.
 */
export const AuthCallback = (): JSX.Element => {
  const navigate = useNavigate();
  const { exchangeCodeForSession } = useAuth();
  const hasHandledRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hasHandledRef.current) return;
    hasHandledRef.current = true;

    const rawRedirect = sessionStorage.getItem(REVUY_OAUTH_REDIRECT_KEY);
    sessionStorage.removeItem(REVUY_OAUTH_REDIRECT_KEY);
    const redirect = sanitizeInternalRedirectPath(rawRedirect, {
      fallbackPath: DASHBOARD_PATH,
      blockedPaths: [LANDING_PATH, AUTH_ENTRY_PATH, AUTH_ALIAS_PATH, AUTH_LOGIN_PATH, AUTH_SIGNUP_PATH, AUTH_FORGOT_PASSWORD_PATH, AUTH_CALLBACK_PATH],
    });

    exchangeCodeForSession(window.location.href)
      .then(({ isNew }) => {
        // Le jeton ne doit pas rester dans l'historique du navigateur.
        window.history.replaceState(null, "", AUTH_CALLBACK_PATH);
        navigate(isNew ? ONBOARDING_PATH : redirect, { replace: true });
      })
      .catch((reason: unknown) => {
        const message = reason instanceof Error ? reason.message : "La connexion Google a échoué.";
        setError(message);
        setPendingToast({ tone: "error", message });
        navigate(AUTH_ENTRY_PATH, { replace: true });
      });
  }, [exchangeCodeForSession, navigate]);

  return (
    <div className="nina-scope flex min-h-screen items-center justify-center bg-nina-bg p-6">
      <div className="flex flex-col items-center gap-5 text-center">
        <img src="/landing/nina-head.png" alt="" className="h-16 w-auto animate-pulse" />
        {error ? (
          <p className="m-0 text-[15px] font-semibold text-nina-bordeaux">{error}</p>
        ) : (
          <>
            <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-nina-bordeaux border-t-transparent" />
            <p className="m-0 text-[15px] font-semibold text-nina-brown">Connexion avec Google en cours…</p>
          </>
        )}
      </div>
    </div>
  );
};
