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
import { authAPI, buildGoogleAuthUrl, clearToken, decodeToken, getStoredToken, isTokenExpired, storeToken, type User as ApiUser } from "../lib/apiClient";

/** Messages affichés au retour de Google (codes renvoyés par `/api/auth/google/callback`). */
const GOOGLE_AUTH_ERRORS: Record<string, string> = {
  google_cancelled: "Connexion Google annulée.",
  google_email: "Votre compte Google n'a pas d'adresse e-mail vérifiée.",
  google_state: "La connexion Google a expiré. Réessayez.",
  google_not_configured: "La connexion Google n'est pas encore disponible.",
  google_failed: "La connexion Google a échoué. Réessayez ou utilisez votre e-mail.",
};
import { ensureDefaultOrgForUser } from "../lib/org";
import { clearGamesStorage, ensureDefaultGameForOrg, seedGamesStorage } from "../lib/gamesBootstrap";
import { resolveLegacyOnboardingCompletion } from "../lib/onboarding";
import { sendVerificationEmailOnce } from "../lib/verificationEmail";
import { db } from "../lib/dbClient";

/**
 * Contrat exposé par le contexte d'authentification (session, utilisateur et actions).
 *
 * Les méthodes peuvent lever :
 * - une erreur API en cas d'échec réseau/credentials.
 *
 * Notes sur la persistance :
 * - JWT token est stocké dans `localStorage` sous la clé "authToken".
 * - La persistance est gérée automatiquement via le stockage du token.
 */
type AuthContextType = {
  user: ApiUser | null;
  session: { access_token: string; user: ApiUser } | null;
  profile: AuthProfile | null;
  isLoading: boolean;
  isProfileLoading: boolean;
  /** `true` tant que l'organisation et le jeu par défaut du compte ne sont pas prêts. */
  isWorkspaceLoading: boolean;
  isAuthenticated: boolean;
  isPhoneVerified: boolean;
  isOnboardingComplete: boolean;
  isEmailVerified: boolean;
  verifyEmail: (token: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  resetPassword: (token: string, newPassword: string) => Promise<void>;
  reloadUser: () => Promise<void>;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  signup: (email: string, password: string, phone: string, fullName: string) => Promise<{ hasActiveSession: boolean }>;
  signInWithGoogle: (rememberMe?: boolean) => Promise<void>;
  exchangeCodeForSession: (callbackUrl: string) => Promise<{ isNew: boolean }>;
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
 * Extrait le téléphone éventuel stocké dans les métadonnées du user la base MySQL.
 *
 * @param {User | null} user Utilisateur la base MySQL courant.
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
 * Normalise une ligne `profiles` la base MySQL vers le format consommé par l'auth front.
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
 * du générique "Error sending confirmation email" renvoyé par l'authentification.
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
 * Convertit une erreur la base MySQL en message utilisateur exploitable, en français.
 *
 * Détecte notamment le cas "le domaine destinataire n'a pas de DNS" / "mailbox
 * unavailable" pour proposer un message clair à la place du générique
 * "Error sending confirmation email" renvoyé par l'authentification.
 *
 * @param {unknown} error Erreur brute (la base MySQL `AuthApiError` ou autre).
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
 * Accède au contexte d'authentification (session, user et helpers).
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
 * Fournit le contexte d'authentification (API) à l'application.
 *
 * Le provider charge l'utilisateur au montage à partir du token stocké en localStorage
 * et expose des actions prêtes à l'emploi.
 *
 * @param {{ children: ReactNode }} props Propriétés du provider.
 * @param {ReactNode} props.children Arbre React à envelopper.
 * @returns {JSX.Element} Provider React injectant le contexte d'auth.
 * @throws {never} Ne lève pas d'erreur ; les erreurs API sont gérées dans les actions exposées.
 * @example
 * <AuthProvider>
 *   <App />
 * </AuthProvider>
 */
/** Délai max de préparation de l'espace avant d'afficher quand même l'application. */
const WORKSPACE_READY_TIMEOUT_MS = 8000;

export const AuthProvider = ({ children }: { children: ReactNode }): JSX.Element => {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Comptes dont l'espace (org + jeu sélectionné) est prêt. Un ensemble plutôt qu'un seul id : si la session change
  // pendant la préparation (ex. lien de confirmation ouvert dans un navigateur déjà connecté à un autre compte),
  // la fin de la préparation de l'ancien compte ne doit pas bloquer le nouveau.
  const [workspaceReadyIds, setWorkspaceReadyIds] = useState<ReadonlySet<string>>(() => new Set());
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const [isProfileLoading, setIsProfileLoading] = useState(false);
  const exchangeInFlightRef = useRef<Promise<void> | null>(null);
  const ensureOrgForUserIdRef = useRef<string | null>(null);

  // Initialize auth from stored token
  useEffect(() => {
    let isMounted = true;

    const initAuth = async () => {
      try {
        const token = getStoredToken();
        if (!token) {
          setUser(null);
          setIsLoading(false);
          return;
        }

        // Check if token is expired
        if (isTokenExpired(token)) {
          clearToken();
          setUser(null);
          setIsLoading(false);
          return;
        }

        // Decode token to get user info
        const decoded = decodeToken(token);
        if (!decoded) {
          clearToken();
          setUser(null);
          setIsLoading(false);
          return;
        }

        // Validate token with backend
        try {
          const validatedUser = await authAPI.validateToken();
          if (isMounted) {
            setUser(validatedUser);
          }
        } catch (error) {
          // Token is invalid, clear it
          clearToken();
          if (isMounted) {
            setUser(null);
          }
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    initAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  const refreshProfile = useCallback(async (): Promise<AuthProfile | null> => {
    if (!user?.id) {
      setProfile(null);
      setIsProfileLoading(false);
      return null;
    }

    setIsProfileLoading(true);
    try {
      const { data: row } = await db
        .from("profiles")
        .select("role, phone, phone_verified_at, onboarding_completed_at")
        .eq("id", user.id)
        .maybeSingle<AuthProfileRow>();
      const nextProfile: AuthProfile = mapProfileRow(row, null);
      if (!nextProfile.role) nextProfile.role = "user";

      if (!nextProfile.onboarding_completed_at && typeof window !== "undefined") {
        const legacyCompletion = await resolveLegacyOnboardingCompletion(db, { id: user.id, email: user.email } as any, window.localStorage).catch(
          () => ({ isConfigured: false, completedAt: null }),
        );
        if (legacyCompletion.isConfigured) {
          nextProfile.onboarding_completed_at = legacyCompletion.completedAt ?? new Date().toISOString();
          if (user.emailVerified === false) {
            void sendVerificationEmailOnce(user.id).catch((error) => console.error("verification email", error));
          }
        }
      }

      setProfile(nextProfile);
      return nextProfile;
    } catch {
      const fallbackProfile: AuthProfile = {
        role: "user",
        phone: null,
        phone_verified_at: null,
        onboarding_completed_at: null,
      };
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

  // Note: Organization and game initialization should be handled by the API
  // or moved to a separate effect after implementing org endpoints in the backend
  useEffect(() => {
    if (!user?.id) return;
    if (ensureOrgForUserIdRef.current === user.id) return;
    ensureOrgForUserIdRef.current = user.id;
    const currentUser = { id: user.id, email: user.email } as any;
    const userId = user.id;
    const markReady = () =>
      setWorkspaceReadyIds((ids) => (ids.has(userId) ? ids : new Set(ids).add(userId)));
    // Filet de sécurité : si l'API ne répond pas, on n'immobilise pas l'écran de chargement indéfiniment.
    const safetyTimer = window.setTimeout(markReady, WORKSPACE_READY_TIMEOUT_MS);
    (async () => {
      const orgId = await ensureDefaultOrgForUser(db, currentUser);
      if (!orgId) return;
      const gameId = await ensureDefaultGameForOrg(db, orgId);
      if (!gameId || typeof window === "undefined") return;

      // Le navigateur peut garder l'id d'un jeu de l'ancienne base (la base MySQL) : s'il n'existe pas
      // dans MySQL pour ce compte, on resélectionne le jeu par défaut et on recharge une fois.
      const storedSelectedId = window.localStorage.getItem("revyu.games.selectedId");
      let isStaleSelection = false;
      if (storedSelectedId && storedSelectedId !== gameId) {
        const { data } = await db.from("games").select("id").eq("id", storedSelectedId).maybeSingle();
        isStaleSelection = !data;
      }
      seedGamesStorage(window.localStorage, gameId, { orgId, forceSelectedId: isStaleSelection || !storedSelectedId });
      if (isStaleSelection) window.location.reload();
    })()
      .catch(() => null)
      // Les pages lisent le jeu sélectionné au montage : on ne les affiche qu'une fois l'espace prêt.
      .finally(() => {
        window.clearTimeout(safetyTimer);
        markReady();
      });
  }, [user?.id]);

  /**
   * Authentifie un utilisateur avec email/mot de passe (API).
   *
   * @param {string} email Email de connexion.
   * @param {string} password Mot de passe.
   * @param {boolean} [rememberMe=true] Paramètre ignoré (token persiste toujours).
   * @returns {Promise<void>}
   * @throws {Error} Si l'API échoue (identifiants invalides, réseau, etc.).
   * @example
   * await login("alice@example.com", "correct-horse-battery-staple", false);
   */
  const login = async (email: string, password: string, rememberMe = true) => {
    // Pas de `setIsLoading` ici : il remplacerait le formulaire par le loader global et ferait perdre le message d'erreur.
    const response = await authAPI.login(email, password);
    setUser(response.user);
  };

  /**
   * Crée un compte utilisateur via API (signup email/mot de passe).
   *
   * @param {string} email Email à enregistrer.
   * @param {string} password Mot de passe.
   * @param {string} phone Numéro de téléphone admin à pré-remplir dans le profil.
   * @param {string} fullName Nom complet admin à stocker.
   * @returns {Promise<{ hasActiveSession: boolean }>} Indique si la session est immédiatement active.
   * @throws {Error} Si l'API échoue (email déjà utilisé, politique password, réseau, etc.).
   * @example
   * await signup("alice@example.com", "S3cur3Passw0rd", "+33612345678", "Alice Martin");
   */
  const signup = async (email: string, password: string, phone: string, fullName: string) => {
    const response = await authAPI.register(email, password, fullName.trim(), phone);
    setUser(response.user);
    return { hasActiveSession: true };
  };

  /**
   * Démarre la connexion / inscription Google : redirige vers l'API, qui renvoie ensuite sur `/auth/callback`.
   *
   * @param {boolean} [rememberMe=true] Paramètre ignoré (la session dure comme une connexion classique).
   * @returns {Promise<void>} Ne se résout pas vraiment : la page quitte l'application.
   */
  const signInWithGoogle = async (_rememberMe = true) => {
    window.location.assign(buildGoogleAuthUrl(window.location.origin));
    await new Promise<void>(() => undefined);
  };

  /**
   * Termine la connexion Google : lit le jeton déposé par l'API dans le fragment de `/auth/callback`,
   * le stocke puis charge l'utilisateur.
   *
   * @param {string} callbackUrl URL complète de callback (souvent `window.location.href`).
   * @returns {Promise<{ isNew: boolean }>} `isNew` : compte créé à l'instant.
   * @throws {Error} Message utilisateur si Google a échoué ou si le lien est invalide.
   */
  const exchangeCodeForSession = async (callbackUrl: string) => {
    const hash = new URL(callbackUrl).hash.replace(/^#/, "");
    const params = new URLSearchParams(hash);
    const errorCode = params.get("error");
    if (errorCode) throw new Error(GOOGLE_AUTH_ERRORS[errorCode] ?? GOOGLE_AUTH_ERRORS.google_failed);
    const token = params.get("token");
    if (!token) throw new Error("Lien de connexion invalide ou expiré. Réessayez.");
    storeToken(token);
    const validatedUser = await authAPI.validateToken();
    setUser(validatedUser);
    return { isNew: params.get("new") === "1" };
  };

  /**
   * Déconnecte l'utilisateur et purge les tokens locaux.
   *
   * Assure le nettoyage même si l'appel réseau échoue, y compris la
   * purge du contexte de jeu courant stocké dans le navigateur.
   *
   * @returns {Promise<void>}
   * @throws {unknown} Si l'API échoue ; la session locale est tout de même nettoyée (best-effort).
   * @example
   * await logout();
   */
  const logout = async () => {
    setIsLoading(true);
    try {
      await authAPI.logout();
      if (typeof window !== "undefined") {
        clearGamesStorage(window.localStorage);
      }
      setUser(null);
      setProfile(null);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Déclenche l'envoi d'un email de réinitialisation de mot de passe via API.
   *
   * @param {string} email Email du compte à réinitialiser.
   * @returns {Promise<void>}
   * @throws {Error} Si l'API échoue (email invalide, rate limit, réseau, etc.).
   * @example
   * await forgotPassword("alice@example.com");
   */
  const forgotPassword = async (email: string) => {
    await authAPI.forgotPassword(email);
  };

  const verifyEmail = async (token: string) => {
    const response = await authAPI.verifyEmail(token);
    setUser(response.user);
  };

  const resendVerification = async () => {
    await authAPI.resendVerification();
  };

  const resetPassword = async (token: string, newPassword: string) => {
    const response = await authAPI.resetPassword(token, newPassword);
    setUser(response.user);
  };

  const reloadUser = async () => {
    const validatedUser = await authAPI.validateToken();
    setUser(validatedUser);
  };

  const token = user ? getStoredToken() : null;
  const session = user && token ? { access_token: token, user } : null;

  const value = useMemo(
    () => ({
      user,
      session,
      profile,
      isLoading,
      isProfileLoading,
      isWorkspaceLoading: Boolean(user?.id) && !workspaceReadyIds.has(user?.id ?? ""),
      isAuthenticated: Boolean(user),
      isPhoneVerified: Boolean(profile?.phone_verified_at),
      isOnboardingComplete: Boolean(profile?.onboarding_completed_at),
      isEmailVerified: user?.emailVerified !== false,
      verifyEmail,
      resendVerification,
      resetPassword,
      reloadUser,
      login,
      signup,
      signInWithGoogle,
      exchangeCodeForSession,
      logout,
      forgotPassword,
      refreshProfile,
    }),
    [user, session?.access_token, profile, isLoading, isProfileLoading, workspaceReadyIds, refreshProfile],
  );

  return createElement(AuthContext.Provider, { value }, children);
};
