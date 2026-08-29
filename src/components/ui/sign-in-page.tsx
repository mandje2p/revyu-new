import { useState } from "react";
import { Eye, EyeOff, MailCheck } from "lucide-react";

export type SignInMode = "signin" | "signup";

export interface SignInPageProps {
  onSignIn: (email: string, password: string, rememberMe: boolean) => Promise<void> | void;
  onGoogleSignIn: (rememberMe: boolean) => Promise<void> | void;
  onCreateAccount?: (email: string, password: string) => Promise<{ hasActiveSession: boolean } | void> | { hasActiveSession: boolean } | void;
  onResetPassword?: (email: string) => Promise<void> | void;
  isLoading?: boolean;
  errorMessage?: string;
  successMessage?: string;
  appName?: string;
}

/**
 * Page d'authentification en deux panneaux (marque / formulaire).
 *
 * Variante Google-only : la grille des providers OAuth ne contient que Google.
 * Le panneau gauche est purement décoratif (logo + dégradé bordeaux de la marque),
 * le panneau droit héberge le formulaire. Un toggle local `signin` ↔ `signup`
 * permet de basculer entre connexion et création de compte sans changer de route.
 *
 * @param {SignInPageProps} props Callbacks d'auth et options d'affichage.
 * @returns {JSX.Element} La page d'auth complète.
 * @throws {never} Ne lève pas d'erreur ; les erreurs sont remontées via `errorMessage`.
 * @example
 * <SignInPage
 *   onSignIn={(email, password, remember) => login(email, password, remember)}
 *   onGoogleSignIn={(remember) => signInWithGoogle(remember)}
 * />
 */
export const SignInPage = ({
  onSignIn,
  onGoogleSignIn,
  onCreateAccount,
  onResetPassword,
  isLoading = false,
  errorMessage,
  successMessage,
  appName = "Nina",
}: SignInPageProps): JSX.Element => {
  const [mode, setMode] = useState<SignInMode>("signin");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const [isResetSubmitting, setIsResetSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | undefined>(undefined);
  const [pendingConfirmation, setPendingConfirmation] = useState<{ email: string } | null>(null);

  const busy = isLoading || isSubmitting || isGoogleSubmitting || isResetSubmitting;

  const switchMode = (next: SignInMode) => {
    setMode(next);
    setLocalError(undefined);
    setPassword("");
    setConfirmPassword("");
  };

  const handleEmailSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setLocalError(undefined);

    if (mode === "signup") {
      if (!onCreateAccount) {
        setLocalError("L'inscription n'est pas disponible pour le moment.");
        return;
      }
      if (password.length < 8) {
        setLocalError("Le mot de passe doit contenir au moins 8 caractères.");
        return;
      }
      if (password !== confirmPassword) {
        setLocalError("Les mots de passe ne correspondent pas.");
        return;
      }
      setIsSubmitting(true);
      try {
        const result = await onCreateAccount(email, password);
        const hasActiveSession = result?.hasActiveSession ?? false;
        if (!hasActiveSession) {
          setPendingConfirmation({ email });
          setPassword("");
          setConfirmPassword("");
        }
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      await onSignIn(email, password, rememberMe);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleClick = async () => {
    if (busy) return;
    setLocalError(undefined);
    setIsGoogleSubmitting(true);
    try {
      await onGoogleSignIn(rememberMe);
    } finally {
      setIsGoogleSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!onResetPassword || !email || busy) return;
    setIsResetSubmitting(true);
    try {
      await onResetPassword(email);
    } finally {
      setIsResetSubmitting(false);
    }
  };

  const isSignup = mode === "signup";
  const displayedError = localError ?? errorMessage;

  if (pendingConfirmation) {
    return (
      <div className="h-screen w-screen flex flex-col lg:flex-row overflow-hidden">
        {/* Left Panel — Brand */}
        <div className="relative hidden lg:flex lg:w-1/2 flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#8B4545] via-[#7A3A3A] to-[#5C2E2E]">
          <div className="relative z-10 flex flex-col items-center text-center px-12">
            <img
              src="/icons/ninalogo-png.png"
              alt={`${appName} logo`}
              className="h-[10.4rem] w-auto object-contain drop-shadow-2xl"
            />
          </div>
          <div className="absolute -top-24 -left-24 w-72 h-72 bg-white/10 rounded-full blur-3xl" />
          <div className="absolute -bottom-32 -right-16 w-96 h-96 bg-black/15 rounded-full blur-3xl" />
        </div>

        {/* Right Panel — Email sent */}
        <div className="flex-1 flex items-center justify-center bg-white px-6 py-10 lg:py-0">
          <div className="w-full max-w-md text-center">
            <div className="lg:hidden flex justify-center mb-8">
              <img src="/icons/ninalogo-png.png" alt={`${appName} logo`} className="h-12 w-auto" />
            </div>

            <div className="mx-auto mb-6 w-16 h-16 rounded-full bg-[#8B4545]/10 flex items-center justify-center">
              <MailCheck className="w-8 h-8 text-[#8B4545]" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900 mb-3">Vérifiez Votre Email</h1>
            <p className="text-gray-600 mb-2">Un lien de validation a été envoyé à</p>
            <p className="text-gray-900 font-semibold mb-6 break-all">{pendingConfirmation.email}</p>
            <p className="text-sm text-gray-500 mb-8">
              Cliquez sur le lien contenu dans l'e-mail pour activer votre compte. Pensez à vérifier vos
              courriers indésirables.
            </p>
            <button
              type="button"
              onClick={() => {
                setPendingConfirmation(null);
                setEmail("");
                switchMode("signin");
              }}
              className="text-sm text-[#8B4545] hover:text-[#5C2E2E] font-medium"
            >
              Utiliser une autre adresse
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col lg:flex-row overflow-hidden">
      {/* Left Panel — Brand */}
      <div className="relative hidden lg:flex lg:w-1/2 flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#8B4545] via-[#7A3A3A] to-[#5C2E2E]">
        <div className="relative z-10 flex flex-col items-center text-center px-12">
          <img
            src="/icons/ninalogo-png.png"
            alt={`${appName} logo`}
            className="h-[10.4rem] w-auto object-contain drop-shadow-2xl"
          />
        </div>

        {/* Decorative blobs */}
        <div className="absolute -top-24 -left-24 w-72 h-72 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -right-16 w-96 h-96 bg-black/15 rounded-full blur-3xl" />
      </div>

      {/* Right Panel — Form */}
      <div className="flex-1 flex items-center justify-center bg-white px-6 py-10 lg:py-0">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="lg:hidden flex justify-center mb-8">
            <img src="/icons/ninalogo-png.png" alt={`${appName} logo`} className="h-12 w-auto" />
          </div>

          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              {isSignup ? "Créer Votre Compte" : "Connectez-Vous"}
            </h1>
            <p className="text-gray-600">
              {isSignup ? (
                <>
                  Déjà un compte ?{" "}
                  <button
                    type="button"
                    onClick={() => switchMode("signin")}
                    className="text-[#8B4545] hover:text-[#5C2E2E] font-medium"
                  >
                    Se connecter
                  </button>
                </>
              ) : (
                <>
                  Pas encore de compte ?{" "}
                  <button
                    type="button"
                    onClick={() => switchMode("signup")}
                    className="text-[#8B4545] hover:text-[#5C2E2E] font-medium"
                  >
                    Créer un compte
                  </button>
                </>
              )}
            </p>
          </div>

          {displayedError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl">
              <p className="text-red-700 text-sm">{displayedError}</p>
            </div>
          )}
          {successMessage && (
            <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-xl">
              <p className="text-green-700 text-sm">{successMessage}</p>
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-5">
            <div>
              <label htmlFor="signin-email" className="block text-sm font-medium text-gray-700 mb-2">
                Adresse E‑Mail
              </label>
              <input
                id="signin-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="vous@exemple.com"
                autoComplete="email"
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none transition-all"
              />
            </div>

            <div>
              <label htmlFor="signin-password" className="block text-sm font-medium text-gray-700 mb-2">
                Mot de Passe
              </label>
              <div className="relative">
                <input
                  id="signin-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Votre mot de passe"
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  required
                  minLength={isSignup ? 8 : undefined}
                  className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded-full"
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5 text-gray-500" />
                  ) : (
                    <Eye className="w-5 h-5 text-gray-500" />
                  )}
                </button>
              </div>
            </div>

            {isSignup && (
              <div>
                <label htmlFor="signin-confirm" className="block text-sm font-medium text-gray-700 mb-2">
                  Confirmer le Mot de Passe
                </label>
                <div className="relative">
                  <input
                    id="signin-confirm"
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Confirmez votre mot de passe"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#8B4545] focus:border-transparent outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((value) => !value)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded-full"
                    aria-label={showConfirmPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-5 h-5 text-gray-500" />
                    ) : (
                      <Eye className="w-5 h-5 text-gray-500" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {!isSignup && (
              <div className="flex items-center justify-between">
                <label className="flex items-center space-x-2 text-sm text-gray-600">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) => setRememberMe(event.target.checked)}
                    className="w-4 h-4 text-[#8B4545] border-gray-300 rounded focus:ring-[#8B4545]"
                  />
                  <span>Rester Connecté</span>
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={!onResetPassword || !email || busy}
                  className="text-sm text-[#8B4545] hover:text-[#5C2E2E] font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Mot de passe oublié ?
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full bg-[#8B4545] text-white py-3 px-4 rounded-xl font-medium hover:bg-[#5C2E2E] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting
                ? isSignup
                  ? "Création…"
                  : "Connexion…"
                : isSignup
                  ? "Créer Mon Compte"
                  : "Se Connecter"}
            </button>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-white text-gray-500">ou</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleClick}
              disabled={busy}
              className="w-full flex items-center justify-center px-4 py-3 border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span className="text-sm font-medium text-gray-700">
                {isGoogleSubmitting
                  ? "Redirection…"
                  : isSignup
                    ? "S'inscrire avec Google"
                    : "Continuer avec Google"}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
