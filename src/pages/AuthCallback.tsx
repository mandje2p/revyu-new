import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { ensureDefaultOrgForUserDetailed } from "../lib/org";
import { ensureDefaultGameForOrg, seedGamesStorage } from "../lib/gamesBootstrap";
import { resolveLegacyOnboardingCompletion } from "../lib/onboarding";
import { setPendingToast } from "../lib/pendingToast";
import {
  AUTH_ALIAS_PATH,
  AUTH_CALLBACK_PATH,
  AUTH_ENTRY_PATH,
  AUTH_FORGOT_PASSWORD_PATH,
  AUTH_LOGIN_PATH,
  AUTH_SIGNUP_PATH,
  DASHBOARD_PATH,
  ONBOARDING_PATH,
  REVUY_OAUTH_REDIRECT_KEY,
  VERIFY_PHONE_PATH,
  sanitizeInternalRedirectPath,
} from "../lib/routes";

/**
 * Délai (en secondes) sous lequel on considère une confirmation d'e-mail comme "fraîche".
 *
 * Si `user.email_confirmed_at` est défini à une date postérieure à `now - FRESH_CONFIRM_WINDOW_S`,
 * on en déduit que l'utilisateur vient de cliquer sur le lien de confirmation de Supabase
 * et on le renvoie explicitement sur la page de connexion avec un toast de succès.
 *
 * ⚠️ Cette heuristique ne s'applique **qu'aux comptes email/password** : pour les
 * providers OAuth (Google, etc.), l'e-mail est confirmé par construction et la
 * session est déjà active → on ne doit PAS renvoyer l'utilisateur sur la page
 * de connexion (il a déjà une session et doit aller au dashboard / onboarding).
 */
const FRESH_CONFIRM_WINDOW_S = 120;

/**
 * Liste des providers qui confirment l'e-mail de l'utilisateur par construction
 * (OAuth sociaux). Pour ces providers, `email_confirmed_at` peut être positionné
 * à `now()` sans qu'il s'agisse d'une confirmation manuelle récente, et l'utilisateur
 * dispose déjà d'une session active.
 */
const OAUTH_CONFIRMING_PROVIDERS = new Set(["google", "apple", "facebook", "github", "azure", "twitter", "linkedin", "discord", "bitbucket", "gitlab", "notion", "slack", "spotify", "twitch", "workos", "zoom"]);

/**
 * Détermine si l'utilisateur s'est authentifié via un provider OAuth qui confirme
 * l'e-mail (Google, Apple, etc.). Pour ces cas, `email_confirmed_at` est posé par le
 * provider lui-même, donc l'heuristique `isFreshEmailConfirmation` ne doit PAS
 * déclencher le redirect vers /auth/login (l'utilisateur a déjà sa session).
 */
function isOauthConfirmingProvider(user: { app_metadata?: { provider?: unknown } | null } | null | undefined): boolean {
  if (!user) return false;
  const provider = user.app_metadata?.provider;
  if (typeof provider !== "string" || !provider.trim()) return false;
  return OAUTH_CONFIRMING_PROVIDERS.has(provider.trim().toLowerCase());
}

/**
 * Détermine si la session issue du callback correspond à une confirmation d'e-mail fraîche
 * pour un compte email/password.
 *
 * Heuristique : `user.email_confirmed_at` est défini et date de moins de `FRESH_CONFIRM_WINDOW_S`,
 * ET l'utilisateur ne s'est PAS authentifié via un provider OAuth confirmant l'e-mail.
 */
function isFreshEmailConfirmation(
  user: { email_confirmed_at?: string | null; app_metadata?: { provider?: unknown } | null } | null | undefined,
): boolean {
  if (!user || typeof user.email_confirmed_at !== "string" || !user.email_confirmed_at.trim()) {
    return false;
  }
  if (isOauthConfirmingProvider(user)) {
    return false;
  }
  const confirmedAt = Date.parse(user.email_confirmed_at);
  if (Number.isNaN(confirmedAt)) return false;
  return Date.now() - confirmedAt <= FRESH_CONFIRM_WINDOW_S * 1000;
}

/**
 * Page de callback OAuth/PKCE : échange le code contre une session puis redirige l'utilisateur.
 *
 * La page :
 * - évite les doubles échanges (ex: React Strict Mode) grâce à un `ref` local qui n'exécute le traitement qu'une fois,
 * - n'appelle pas l'échange si une session est déjà disponible (session déjà hydratée au chargement),
 * - sinon, appelle `exchangeCodeForSession(window.location.href)` (qui déduplique aussi côté hook),
 * - bootstrappe l'organisation/jeu par défaut après authentification si Supabase est configuré,
 * - redirige vers `/verify-phone` tant que le SMS n'est pas validé,
 * - bypass l'onboarding si le compte est legacy mais déjà configuré côté org/jeu,
 * - redirige vers `/onboarding` tant que l'activation premium initiale n'est pas terminée,
 * - lit `sessionStorage.revyu_oauth_redirect` (si présent) pour revenir sur la page d'origine,
 * - affiche une erreur utilisateur en cas d'échec.
 *
 * @returns {JSX.Element} Un écran de chargement (ou d'erreur) durant l'échange de code.
 * @throws {Error} Si le composant est rendu en dehors d'un `Router` (hook `useNavigate`).
 * @throws {Error} Si le composant est rendu en dehors d'un `AuthProvider` (hook `useAuth`).
 * @example
 * <Route path="/auth/callback" element={<AuthCallback />} />
 */
export const AuthCallback = (): JSX.Element => {
  const navigate = useNavigate();
  const { exchangeCodeForSession, session, isLoading } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);
  const hasHandledRef = useRef(false);

  useEffect(() => {
    if (hasHandledRef.current || error) return;
    if (isLoading) return;

    const run = async () => {
      try {
        if (!session) {
          await exchangeCodeForSession(window.location.href);
        }
        hasHandledRef.current = true;
        let shouldRedirectToVerifyPhone = false;
        let shouldRedirectToOnboarding = false;
        let freshEmailConfirmation = false;
        if (isSupabaseConfigured && supabase) {
          const { data } = await supabase.auth.getSession();
          const currentSession = data.session ?? session;
          const currentUser = currentSession?.user ?? null;
          if (!currentUser) {
            throw new Error("Session utilisateur introuvable après authentification");
          }

          freshEmailConfirmation = isFreshEmailConfirmation(currentUser);

          const { orgId } = await ensureDefaultOrgForUserDetailed(supabase, currentUser);
          if (orgId) {
            const gameId = await ensureDefaultGameForOrg(supabase, orgId);
            if (gameId && typeof window !== "undefined") {
              seedGamesStorage(window.localStorage, gameId, { orgId, forceSelectedId: true });
            }
          }

          const profileResponse = await supabase
            .from("profiles")
            .select("phone_verified_at, onboarding_completed_at")
            .eq("id", currentUser.id)
            .maybeSingle<{ phone_verified_at?: string | null; onboarding_completed_at?: string | null }>();

          const phoneVerifiedAt = profileResponse.data?.phone_verified_at ?? null;
          let onboardingCompletedAt = profileResponse.data?.onboarding_completed_at ?? null;
          if (phoneVerifiedAt && !onboardingCompletedAt && typeof window !== "undefined") {
            const legacyCompletion = await resolveLegacyOnboardingCompletion(supabase, currentUser, window.localStorage);
            if (legacyCompletion.isConfigured) {
              onboardingCompletedAt = legacyCompletion.completedAt ?? phoneVerifiedAt;
            }
          }
          shouldRedirectToVerifyPhone = !phoneVerifiedAt;
          shouldRedirectToOnboarding = Boolean(phoneVerifiedAt) && !onboardingCompletedAt;
        }
        const rawRedirect = sessionStorage.getItem(REVUY_OAUTH_REDIRECT_KEY);
        sessionStorage.removeItem(REVUY_OAUTH_REDIRECT_KEY);
        const redirect = sanitizeInternalRedirectPath(rawRedirect, {
          fallbackPath: DASHBOARD_PATH,
          blockedPaths: [
            AUTH_ENTRY_PATH,
            AUTH_ALIAS_PATH,
            AUTH_LOGIN_PATH,
            AUTH_SIGNUP_PATH,
            AUTH_FORGOT_PASSWORD_PATH,
            AUTH_CALLBACK_PATH,
          ],
        });

        if (freshEmailConfirmation) {
          setConfirmationMessage("✓ Votre adresse e-mail a été confirmée avec succès!");
          setTimeout(() => {
            navigate(ONBOARDING_PATH, { replace: true, state: { emailJustConfirmed: true } });
          }, 3000);
          return;
        }

        if (shouldRedirectToVerifyPhone) {
          navigate(ONBOARDING_PATH, { replace: true, state: { from: { pathname: redirect } } });
          return;
        }

        if (shouldRedirectToOnboarding) {
          navigate(ONBOARDING_PATH, { replace: true, state: { from: { pathname: redirect } } });
          return;
        }

        navigate(redirect, { replace: true });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Une erreur empêche la finalisation de votre connexion.");
      }
    };
    run();
  }, [exchangeCodeForSession, navigate, session, isLoading, error]);

  if (error) {
    return (
      <div className="min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-6 max-w-md w-full text-center">
          <p className="text-[14px] text-red-600">{error}</p>
          <button
            type="button"
            className="mt-4 bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm transition-all duration-200"
            onClick={() => navigate(AUTH_ENTRY_PATH, { replace: true })}
          >
            Revenir à l'espace de connexion
          </button>
        </div>
      </div>
    );
  }

  if (confirmationMessage) {
    return (
      <div className="min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl text-green-600">✓</span>
          </div>
          <h2 className="text-2xl font-bold text-green-600 mb-2">{confirmationMessage}</h2>
          <p className="text-[#6b7280] text-[14px]">Redirection vers la connexion...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-[#C4BAD9] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-[#6b7280] text-[14px]">Finalisation de votre connexion sécurisée...</p>
      </div>
    </div>
  );
};
