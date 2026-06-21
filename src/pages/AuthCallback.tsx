import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { ensureDefaultOrgForUserDetailed } from "../lib/org";
import { ensureDefaultGameForOrg, seedGamesStorage } from "../lib/gamesBootstrap";

/**
 * Vérifie qu'une redirection stockée est un chemin relatif sûr (prévention d'open redirect).
 *
 * @param {string | null} value Valeur candidate (ex: issue de `sessionStorage`).
 * @returns {value is string} `true` si la valeur est un chemin relatif commençant par "/" et non "//".
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const raw = sessionStorage.getItem("revyu_oauth_redirect");
 * const redirect = isSafeRelativeRedirect(raw) ? raw : "/";
 */
const isSafeRelativeRedirect = (value: string | null): value is string =>
  typeof value === "string" && value.startsWith("/") && !value.startsWith("//");

/**
 * Page de callback OAuth/PKCE : échange le code contre une session puis redirige l'utilisateur.
 *
 * La page :
 * - évite les doubles échanges (ex: React Strict Mode) grâce à un `ref` local qui n'exécute le traitement qu'une fois,
 * - n'appelle pas l'échange si une session est déjà disponible (session déjà hydratée au chargement),
 * - sinon, appelle `exchangeCodeForSession(window.location.href)` (qui déduplique aussi côté hook),
 * - bootstrappe l'organisation/jeu par défaut après authentification si Supabase est configuré,
 * - redirige vers `/verify-phone` tant que le SMS n'est pas validé,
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
        if (isSupabaseConfigured && supabase) {
          const { data } = await supabase.auth.getSession();
          const currentSession = data.session ?? session;
          const currentUser = currentSession?.user ?? null;
          if (!currentUser) {
            throw new Error("Session utilisateur introuvable après authentification");
          }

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
          const onboardingCompletedAt = profileResponse.data?.onboarding_completed_at ?? null;
          shouldRedirectToVerifyPhone = !phoneVerifiedAt;
          shouldRedirectToOnboarding = Boolean(phoneVerifiedAt) && !onboardingCompletedAt;
        }
        const rawRedirect = sessionStorage.getItem("revyu_oauth_redirect");
        sessionStorage.removeItem("revyu_oauth_redirect");
        const redirect = isSafeRelativeRedirect(rawRedirect) ? rawRedirect : "/";

        if (shouldRedirectToVerifyPhone) {
          navigate("/verify-phone", { replace: true, state: { from: { pathname: redirect } } });
          return;
        }

        if (shouldRedirectToOnboarding) {
          navigate("/onboarding", { replace: true, state: { from: { pathname: redirect } } });
          return;
        }

        navigate(redirect, { replace: true });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur d'authentification");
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
            onClick={() => navigate("/auth", { replace: true })}
          >
            Revenir à la connexion
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-[#C4BAD9] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-[#6b7280] text-[14px]">Connexion en cours...</p>
      </div>
    </div>
  );
};
