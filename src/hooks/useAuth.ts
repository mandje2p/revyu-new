import { useEffect, useMemo, useRef, useState, createContext, useContext, createElement, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { isSupabaseConfigured, purgeSupabaseAuthTokens, setAuthStorageMode, supabase } from "../lib/supabaseClient";
import { ensureDefaultOrgForUser } from "../lib/org";
import { clearGamesStorage, ensureDefaultGameForOrg, seedGamesStorage } from "../lib/gamesBootstrap";

/**
 * Contrat exposé par le contexte d'authentification (session, utilisateur et actions).
 *
 * Les méthodes peuvent lever :
 * - une `Error` si Supabase n'est pas configuré,
 * - une erreur Supabase (ex: `AuthApiError`) en cas d'échec réseau/credentials.
 *
 * Notes sur la persistance :
 * - `rememberMe` pilote un mode stocké dans `localStorage` (local vs session) via `setAuthStorageMode()`.
 * - `setAuthStorageMode()` et `purgeSupabaseAuthTokens()` sont best-effort (elles catchent et fallback) ;
 *   si le storage navigateur est bloqué, certaines opérations PKCE peuvent échouer lors du callback.
 */
type AuthContextType = {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  signup: (email: string, password: string) => Promise<void>;
  signInWithGoogle: (rememberMe?: boolean) => Promise<void>;
  exchangeCodeForSession: (callbackUrl: string) => Promise<void>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Accède au contexte d'authentification Supabase (session, user et helpers).
 *
 * @returns {AuthContextType} L'état d'auth et les actions (login, signup, logout, etc.).
 * @throws {Error} Si le hook est utilisé en dehors d'un `AuthProvider`.
 * @example
 * const { user, isAuthenticated, login, logout } = useAuth();
 * if (!isAuthenticated) await login("a@b.com", "secret", true);
 */
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

/**
 * Fournit le contexte d'authentification (Supabase) à l'application.
 *
 * Le provider charge la session au montage, s'abonne aux changements (`onAuthStateChange`)
 * et expose des actions prêtes à l'emploi.
 *
 * @param {{ children: ReactNode }} props Propriétés du provider.
 * @param {ReactNode} props.children Arbre React à envelopper.
 * @returns {JSX.Element} Provider React injectant le contexte d'auth.
 * @throws {never} Ne lève pas d'erreur ; les erreurs Supabase sont gérées dans les actions exposées.
 * @example
 * <AuthProvider>
 *   <App />
 * </AuthProvider>
 */
export const AuthProvider = ({ children }: { children: ReactNode }): JSX.Element => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const exchangeInFlightRef = useRef<Promise<void> | null>(null);
  const ensureOrgForUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!isMounted) return;
        if (error) {
          setSession(null);
          setUser(null);
          return;
        }
        setSession(data.session ?? null);
        setUser(data.session?.user ?? null);
      })
      .catch(() => {
        if (!isMounted) return;
        setSession(null);
        setUser(null);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
    });

    return () => {
      isMounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !user?.id) return;
    if (ensureOrgForUserIdRef.current === user.id) return;
    ensureOrgForUserIdRef.current = user.id;
    (async () => {
      const orgId = await ensureDefaultOrgForUser(supabase, user);
      if (!orgId) return;

      const gameId = await ensureDefaultGameForOrg(supabase, orgId);
      if (!gameId) return;

      if (typeof window === "undefined") return;
      seedGamesStorage(window.localStorage, gameId, { orgId, forceSelectedId: true });
    })().catch(() => null);
  }, [user?.id]);

  /**
   * Authentifie un utilisateur avec email/mot de passe (Supabase Auth).
   *
   * @param {string} email Email de connexion.
   * @param {string} password Mot de passe.
   * @param {boolean} [rememberMe=true] Si `false`, configure le mode "session" (stocké dans `localStorage`) pour utiliser `sessionStorage`.
   * @returns {Promise<void>}
   * @throws {Error} Si Supabase n'est pas configuré.
   * @throws {unknown} Si `signInWithPassword()` échoue (identifiants invalides, réseau, etc.).
   * @example
   * await login("alice@example.com", "correct-horse-battery-staple", false);
   */
  const login = async (email: string, password: string, rememberMe = true) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error("Supabase n'est pas configuré");
    }

    setIsLoading(true);
    try {
      setAuthStorageMode(rememberMe ? "local" : "session");
      purgeSupabaseAuthTokens();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      setSession(data.session ?? null);
      setUser(data.session?.user ?? null);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Crée un compte utilisateur via Supabase Auth (signup email/mot de passe).
   *
   * @param {string} email Email à enregistrer.
   * @param {string} password Mot de passe.
   * @returns {Promise<void>}
   * @throws {Error} Si Supabase n'est pas configuré.
   * @throws {unknown} Si Supabase renvoie une erreur (email déjà utilisé, politique password, réseau, etc.).
   * @example
   * await signup("alice@example.com", "S3cur3Passw0rd");
   */
  const signup = async (email: string, password: string) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error("Supabase n'est pas configuré");
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error;
      setSession(data.session ?? null);
      setUser(data.session?.user ?? null);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Démarre une authentification OAuth Google via Supabase (redirection externe).
   *
   * Important (PKCE) : ne purge pas les tokens/clé de stockage avant la redirection, car Supabase
   * y conserve le `code_verifier` PKCE nécessaire à `exchangeCodeForSession()` sur la route de callback.
   * Une purge (ou un storage navigateur bloqué/vidé) peut provoquer l'erreur "PKCE code verifier not found in storage".
   *
   * @param {boolean} [rememberMe=true] Si `false`, configure le mode "session" (stocké dans `localStorage`) pour utiliser `sessionStorage` après le callback PKCE.
   * @returns {Promise<void>}
   * @throws {Error} Si Supabase n'est pas configuré.
   * @throws {unknown} Si Supabase renvoie une erreur au démarrage de l'OAuth.
   * @example
   * // Typiquement depuis un bouton "Continuer avec Google"
   * await signInWithGoogle(true);
   */
  const signInWithGoogle = async (rememberMe = true) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error("Supabase n'est pas configuré");
    }

    setAuthStorageMode(rememberMe ? "local" : "session");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) throw error;
  };

  /**
   * Échange un code PKCE contre une session Supabase (étape callback OAuth / magic link).
   *
   * Anti double exchange :
   * - si une session est déjà présente/hydratée côté client, la fonction retourne immédiatement (aucun échange),
   * - si plusieurs appels arrivent en parallèle (ex: double exécution en React Strict Mode), un seul échange est exécuté ;
   *   les autres appels attendent la promesse en cours.
   *
   * @param {string} callbackUrl URL complète de callback (souvent `window.location.href`).
   * @returns {Promise<void>}
   * @throws {Error} Si Supabase n'est pas configuré.
   * @throws {Error} Si le PKCE code verifier est introuvable dans le storage (souvent storage bloqué/vidé).
   * @throws {unknown} Si l'échange de code échoue (code invalide/expiré, réseau, etc.).
   * @example
   * // Sûr à appeler même si une session existe déjà (retourne sans échanger).
   * await exchangeCodeForSession(window.location.href);
   */
  const exchangeCodeForSession = async (callbackUrl: string) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error("Supabase n'est pas configuré");
    }

    if (exchangeInFlightRef.current) {
      await exchangeInFlightRef.current;
      return;
    }

    const operation = (async () => {
      const syncFromClientSession = async (): Promise<Session | null> => {
        try {
          const { data, error } = await supabase.auth.getSession();
          if (error) return null;
          const nextSession = data.session ?? null;
          setSession(nextSession);
          setUser(nextSession?.user ?? null);
          return nextSession;
        } catch {
          return null;
        }
      };

      setIsLoading(true);
      try {
        const existingSession = await syncFromClientSession();
        if (existingSession) return;

        const { data, error } = await supabase.auth.exchangeCodeForSession(callbackUrl);
        if (error) {
          const hydratedSession = await syncFromClientSession();
          if (hydratedSession) return;
          throw error;
        }

        setSession(data.session ?? null);
        setUser(data.session?.user ?? null);
      } catch (error) {
        const hydratedSession = await syncFromClientSession();
        if (hydratedSession) return;

        const message = error instanceof Error ? error.message : String(error);
        if (message.includes("PKCE code verifier not found in storage")) {
          throw new Error(
            "Échec de l'échange du code OAuth : PKCE code verifier introuvable dans le storage. Autorisez le stockage navigateur (cookies/localStorage/sessionStorage) puis réessayez.",
          );
        }
        throw error;
      } finally {
        setIsLoading(false);
      }
    })();

    exchangeInFlightRef.current = operation;
    try {
      await operation;
    } finally {
      exchangeInFlightRef.current = null;
    }
  };

  /**
   * Déconnecte l'utilisateur (Supabase signOut) et purge les tokens locaux.
   *
   * Assure le nettoyage même si l'appel réseau `signOut()` échoue, y compris la
   * purge du contexte de jeu courant stocké dans le navigateur.
   *
   * @returns {Promise<void>}
   * @throws {unknown} Si `supabase.auth.signOut()` échoue ; la session locale est tout de même nettoyée (best-effort).
   * @example
   * await logout();
   */
  const logout = async () => {
    if (!isSupabaseConfigured || !supabase) {
      purgeSupabaseAuthTokens();
      setSession(null);
      setUser(null);
      return;
    }

    setIsLoading(true);
    try {
      let signOutError: unknown = null;
      try {
        const { error } = await supabase.auth.signOut();
        if (error) signOutError = error;
      } catch (error) {
        signOutError = error;
      }
      purgeSupabaseAuthTokens();
      if (typeof window !== "undefined") {
        clearGamesStorage(window.localStorage);
      }
      setSession(null);
      setUser(null);
      setAuthStorageMode("local");
      if (signOutError) throw signOutError;
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Déclenche l'envoi d'un email de réinitialisation de mot de passe via Supabase.
   *
   * @param {string} email Email du compte à réinitialiser.
   * @returns {Promise<void>}
   * @throws {Error} Si Supabase n'est pas configuré.
   * @throws {unknown} Si Supabase renvoie une erreur (email invalide, rate limit, réseau, etc.).
   * @example
   * await forgotPassword("alice@example.com");
   */
  const forgotPassword = async (email: string) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error("Supabase n'est pas configuré");
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback`,
    });
    if (error) throw error;
  };

  const value = useMemo(
    () => ({
      user,
      session,
      isLoading,
      isAuthenticated: Boolean(session),
      login,
      signup,
      signInWithGoogle,
      exchangeCodeForSession,
      logout,
      forgotPassword,
    }),
    [user, session, isLoading],
  );

  return createElement(AuthContext.Provider, { value }, children);
};
