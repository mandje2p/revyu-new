import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  createContext,
  useContext,
  createElement,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { isSupabaseConfigured, purgeSupabaseAuthTokens, setAuthStorageMode, supabase } from "../lib/supabaseClient";
import { ensureDefaultOrgForUser } from "../lib/org";
import { clearGamesStorage, ensureDefaultGameForOrg, seedGamesStorage } from "../lib/gamesBootstrap";
import { resolveLegacyOnboardingCompletion } from "../lib/onboarding";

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
  profile: AuthProfile | null;
  isLoading: boolean;
  isProfileLoading: boolean;
  isAuthenticated: boolean;
  isPhoneVerified: boolean;
  isOnboardingComplete: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  signup: (email: string, password: string, phone: string, fullName: string) => Promise<{ hasActiveSession: boolean }>;
  signInWithGoogle: (rememberMe?: boolean) => Promise<void>;
  exchangeCodeForSession: (callbackUrl: string) => Promise<void>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  refreshProfile: () => Promise<AuthProfile | null>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

type AuthProfile = {
  role: string | null;
  phone: string | null;
  phone_verified_at: string | null;
  onboarding_completed_at: string | null;
};

type AuthProfileRow = {
  role?: string | null;
  phone?: string | null;
  phone_verified_at?: string | null;
  onboarding_completed_at?: string | null;
};

/**
 * Extrait le téléphone éventuel stocké dans les métadonnées du user Supabase.
 *
 * @param {User | null} user Utilisateur Supabase courant.
 * @returns {string | null} Téléphone trimé, ou `null` si absent.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const phone = getUserMetadataPhone(user);
 */
function getUserMetadataPhone(user: User | null): string | null {
  const rawPhone = user?.user_metadata?.phone;
  if (typeof rawPhone !== "string") return null;
  const trimmed = rawPhone.trim();
  return trimmed ? trimmed : null;
}

/**
 * Normalise une ligne `profiles` Supabase vers le format consommé par l'auth front.
 *
 * @param {AuthProfileRow | null | undefined} row Ligne SQL brute issue de `profiles`.
 * @param {string | null} fallbackPhone Téléphone de secours issu des métadonnées auth.
 * @returns {AuthProfile} Profil front homogène.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const profile = mapProfileRow({ phone: "+33612345678" }, null);
 */
function mapProfileRow(row: AuthProfileRow | null | undefined, fallbackPhone: string | null): AuthProfile {
  const phone = typeof row?.phone === "string" && row.phone.trim() ? row.phone.trim() : fallbackPhone;
  return {
    role: typeof row?.role === "string" && row.role.trim() ? row.role.trim() : null,
    phone,
    phone_verified_at:
      typeof row?.phone_verified_at === "string" && row.phone_verified_at.trim() ? row.phone_verified_at.trim() : null,
    onboarding_completed_at:
      typeof row?.onboarding_completed_at === "string" && row.onboarding_completed_at.trim()
        ? row.onboarding_completed_at.trim() : null,
  };
}

/**
 * Patterns d'erreurs SMTP IONOS indiquant qu'une adresse e-mail destinataire est invalide
 * ou que le domaine n'a pas de record MX/A/AAAA configuré.
 *
 * On les détecte côté front pour afficher un message clair à l'utilisateur, au lieu
 * du générique "Error sending confirmation email" renvoyé par Supabase Auth.
 */
const UNDELIVERABLE_EMAIL_PATTERNS: RegExp[] = [
  /mailbox unavailable/i,
  /no such user/i,
  /user (?:does not|doesn't) exist/i,
  /address not found/i,
  /recipient (?:rejected|unknown)/i,
  /invalid DNS MX/i,
  /invalid DNS A\/AAAA/i,
  /MX or A\/AAAA resource record/i,
  /requested action not taken/i,
  /\b550\b/,
  /\b554\b/,
  /\b553\b/,
  /\b551\b/,
  /\b552\b/,
];

/**
 * Convertit une erreur Supabase en message utilisateur exploitable, en français.
 *
 * Détecte notamment le cas "le domaine destinataire n'a pas de DNS" / "mailbox
 * unavailable" pour proposer un message clair à la place du générique
 * "Error sending confirmation email" renvoyé par Supabase Auth.
 *
 * @param {unknown} error Erreur brute (Supabase `AuthApiError` ou autre).
 * @returns {string} Message prêt à afficher dans l'UI.
 * @throws {never} Ne lève jamais ; retourne un fallback si la forme est inattendue.
 * @example
 * const message = friendlyAuthError(authError);
 */
export function friendlyAuthError(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (!message) {
    return "Une erreur inattendue est survenue. Réessayez dans quelques instants.";
  }

  const normalized = message.toLowerCase();
  const isUndeliverable = UNDELIVERABLE_EMAIL_PATTERNS.some((pattern) => pattern.test(normalized));

  if (isUndeliverable) {
    return "Cette adresse e-mail n'existe pas ou ne peut pas recevoir de messages. Vérifiez l'adresse saisie puis réessayez.";
  }

  if (/rate.?limit|too many requests|email rate limit/i.test(normalized)) {
    return "Trop de tentatives. Réessayez dans quelques minutes.";
  }

  if (/user already registered|already been registered|email address.*already/i.test(normalized)) {
    return "Cette adresse e-mail est déjà utilisée. Connectez-vous ou utilisez une autre adresse.";
  }

  if (/password/i.test(normalized) && /short|weak|characters/i.test(normalized)) {
    return "Mot de passe trop faible : utilisez au moins 8 caractères avec majuscule, minuscule et chiffre.";
  }

  if (/invalid login|invalid credentials|invalid email or password/i.test(normalized)) {
    return "Identifiants incorrects. Vérifiez votre e-mail et votre mot de passe.";
  }

  if (/token.*expired|expired.*token/i.test(normalized)) {
    return "Le lien a expiré. Demandez un nouveau lien.";
  }

  if (/network|fetch|failed to fetch/i.test(normalized)) {
    return "Connexion impossible. Vérifiez votre réseau et réessayez.";
  }

  return message;
}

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
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const [isProfileLoading, setIsProfileLoading] = useState(false);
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

  const refreshProfile = useCallback(async (): Promise<AuthProfile | null> => {
    if (!supabase || !user?.id) {
      setProfile(null);
      setIsProfileLoading(false);
      return null;
    }

    setIsProfileLoading(true);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("role, phone, phone_verified_at, onboarding_completed_at")
        .eq("id", user.id)
        .maybeSingle<AuthProfileRow>();

      if (error) {
        const fallbackProfile = mapProfileRow(null, getUserMetadataPhone(user));
        setProfile(fallbackProfile);
        return fallbackProfile;
      }

      const nextProfile = mapProfileRow(data, getUserMetadataPhone(user));
      if (
        nextProfile.phone_verified_at &&
        !nextProfile.onboarding_completed_at &&
        typeof window !== "undefined"
      ) {
        const legacyCompletion = await resolveLegacyOnboardingCompletion(supabase, user, window.localStorage);
        if (legacyCompletion.isConfigured) {
          const completedProfile = {
            ...nextProfile,
            onboarding_completed_at: legacyCompletion.completedAt ?? nextProfile.phone_verified_at,
          };
          setProfile(completedProfile);
          return completedProfile;
        }
      }

      setProfile(nextProfile);
      return nextProfile;
    } catch {
      const fallbackProfile = mapProfileRow(null, getUserMetadataPhone(user));
      setProfile(fallbackProfile);
      return fallbackProfile;
    } finally {
      setIsProfileLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user?.id) {
      setProfile(null);
      setIsProfileLoading(false);
      return;
    }

    refreshProfile().catch(() => null);
  }, [refreshProfile, user?.id]);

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
   * @param {string} phone Numéro de téléphone admin à pré-remplir dans le profil et dans `user_metadata`.
   * @param {string} fullName Nom complet admin à stocker dans `user_metadata`.
   * @returns {Promise<{ hasActiveSession: boolean }>} Indique si Supabase a ouvert une session immédiatement ou si une confirmation email reste nécessaire.
   * @throws {Error} Si Supabase n'est pas configuré.
   * @throws {unknown} Si Supabase renvoie une erreur (email déjà utilisé, politique password, réseau, etc.).
   * @example
   * await signup("alice@example.com", "S3cur3Passw0rd", "+33612345678", "Alice Martin");
   */
  const signup = async (email: string, password: string, phone: string, fullName: string) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error("Supabase n'est pas configuré");
    }

    setIsLoading(true);
    try {
      const trimmedFullName = fullName.trim();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: trimmedFullName,
            name: trimmedFullName,
            phone,
          },
        },
      });
      if (error) {
        throw new Error(friendlyAuthError(error));
      }
      setSession(data.session ?? null);
      setUser(data.session?.user ?? null);

      // Envoyer email de vérification custom (backup si Supabase échoue)
      try {
        await fetch("/api/send-verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            confirmationUrl: `${window.location.origin}/auth/callback?token_hash=${data.user?.id ?? ""}&type=email`,
            appName: "Revyu",
          }),
        });
      } catch (emailError) {
        console.warn("[signup] Failed to send verify email:", emailError);
        // Don't throw - Supabase email should be sent anyway
      }

      return { hasActiveSession: Boolean(data.session) };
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
      setProfile(null);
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
      setProfile(null);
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
      profile,
      isLoading,
      isProfileLoading,
      isAuthenticated: Boolean(session),
      isPhoneVerified: Boolean(profile?.phone_verified_at),
      isOnboardingComplete: Boolean(profile?.onboarding_completed_at),
      login,
      signup,
      signInWithGoogle,
      exchangeCodeForSession,
      logout,
      forgotPassword,
      refreshProfile,
    }),
    [user, session, profile, isLoading, isProfileLoading, refreshProfile],
  );

  return createElement(AuthContext.Provider, { value }, children);
};
