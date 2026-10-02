import { useState } from "react";
import { CheckIcon, Eye, EyeOff, MailCheck } from "lucide-react";
import { Button, Field, ninaInputClasses } from "../nina";
import { cn } from "../../lib/utils";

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
  /** Mode affiché à l'ouverture (`/auth/signup` ouvre directement l'inscription). */
  initialMode?: SignInMode;
}

function toAuthErrorMessage(error: unknown, mode: SignInMode): string {
  const raw = error instanceof Error ? error.message : "";
  if (/already exists|déjà/i.test(raw)) return "Un compte existe déjà avec cette adresse e-mail. Connectez-vous ou utilisez une autre adresse.";
  if (/invalid credentials|incorrect|invalid email or password/i.test(raw)) return "E-mail ou mot de passe incorrect.";
  if (/failed to fetch|network|load failed/i.test(raw)) return "Connexion impossible. Vérifiez votre réseau puis réessayez.";
  if (raw && !/^Erreur \d+$|^HTTP \d+$|failed$/i.test(raw)) return raw;
  return mode === "signup" ? "Impossible de créer le compte pour le moment. Réessayez." : "Connexion impossible pour le moment. Réessayez.";
}

/**
 * Page d'authentification en deux panneaux (marque / formulaire).
 *
 * Variante Google-only : la grille des providers OAuth ne contient que Google.
 * Le panneau gauche est purement décoratif (logo + aplat bordeaux de la marque),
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
  initialMode = "signin",
}: SignInPageProps): JSX.Element => {
  const [mode, setMode] = useState<SignInMode>(initialMode);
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
      } catch (error) {
        setLocalError(toAuthErrorMessage(error, "signup"));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      await onSignIn(email, password, rememberMe);
    } catch (error) {
      setLocalError(toAuthErrorMessage(error, "signin"));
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

  const shell = (content: React.ReactNode) => (
    <div className="nina-scope flex min-h-screen w-full flex-col bg-nina-card lg:h-screen lg:flex-row lg:overflow-hidden">
      {/* Panneau gauche — marque */}
      <div className="relative hidden flex-col justify-between bg-nina-bordeaux p-12 text-nina-card lg:flex lg:w-1/2">
        <div className="text-[13px] font-bold text-nina-tint">Espace établissement</div>
        <div className="nina-reveal mx-auto max-w-[440px] text-center">
          <img
            src="/icons/ninalogo-png.png"
            alt={`${appName} logo`}
            className="mx-auto mb-8 h-[10.4rem] w-auto object-contain"
          />
          <p className="font-display text-[30px] leading-[1.2] text-nina-card">
            Plus d'avis, plus de clients fidèles, en un scan.
          </p>
        </div>
        <div className="text-[13px] text-nina-tint/80">© {new Date().getFullYear()} {appName}</div>
      </div>

      {/* Panneau droit */}
      <div className="flex flex-1 items-center justify-center px-6 py-10 lg:py-0">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex justify-center lg:hidden">
            <div className="rounded-[22px] bg-nina-bordeaux px-6 py-3">
              <img src="/icons/ninalogo-png.png" alt={`${appName} logo`} className="h-12 w-auto" />
            </div>
          </div>
          {content}
        </div>
      </div>
    </div>
  );

  if (pendingConfirmation) {
    return shell(
      <div className="nina-reveal text-center">
        <div className="mx-auto mb-6 grid h-16 w-16 place-items-center rounded-full bg-nina-sand text-nina-bordeaux">
          <MailCheck className="h-8 w-8" strokeWidth={2.5} />
        </div>
        <h1 className="mb-3 font-display text-[36px] font-normal leading-tight">Vérifiez votre e-mail</h1>
        <p className="mb-1 text-nina-muted">Un lien de validation a été envoyé à</p>
        <p className="mb-6 break-all font-bold">{pendingConfirmation.email}</p>
        <p className="mb-8 text-[14px] text-nina-muted">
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
          className="text-[14px] font-bold text-nina-bordeaux underline underline-offset-4 hover:text-nina-bordeaux-ink"
        >
          Utiliser une autre adresse
        </button>
      </div>,
    );
  }

  const linkClass =
    "font-bold text-nina-bordeaux underline underline-offset-4 hover:text-nina-bordeaux-ink disabled:cursor-not-allowed disabled:opacity-50";

  const passwordInput = (
    id: string,
    value: string,
    onChange: (value: string) => void,
    visible: boolean,
    toggle: () => void,
    placeholder: string,
    autoComplete: string,
    minLength?: number,
  ) => (
    <div className="relative">
      <input
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required
        minLength={minLength}
        className={cn(ninaInputClasses(), "pr-14")}
      />
      <button
        type="button"
        onClick={toggle}
        className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-nina-bordeaux hover:bg-nina-sand"
        aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
      >
        {visible ? <EyeOff className="h-[18px] w-[18px]" strokeWidth={2.5} /> : <Eye className="h-[18px] w-[18px]" strokeWidth={2.5} />}
      </button>
    </div>
  );

  return shell(
    <div className="nina-reveal">
      <div className="mb-7">
        <h1 className="mb-2 font-display text-[40px] font-normal leading-tight">
          {isSignup ? "Créez votre compte" : "Connectez-vous"}
        </h1>
        <p className="text-[15px] text-nina-muted">
          {isSignup ? (
            <>
              Déjà un compte ?{" "}
              <button type="button" onClick={() => switchMode("signin")} className={linkClass}>
                Se connecter
              </button>
            </>
          ) : (
            <>
              Pas encore de compte ?{" "}
              <button type="button" onClick={() => switchMode("signup")} className={linkClass}>
                Créer un compte
              </button>
            </>
          )}
        </p>
      </div>

      {displayedError && (
        <div className="mb-4 rounded-[20px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">
          {displayedError}
        </div>
      )}
      {successMessage && (
        <div className="mb-4 rounded-[20px] bg-nina-sage-bg px-4 py-3 text-[14px] font-semibold text-nina-sage-ink">
          {successMessage}
        </div>
      )}

      <form onSubmit={handleEmailSubmit} className="space-y-4">
        <Field label="Adresse e-mail" htmlFor="signin-email">
          <input
            id="signin-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="vous@exemple.com"
            autoComplete="email"
            required
            className={ninaInputClasses()}
          />
        </Field>

        <Field label="Mot de passe" htmlFor="signin-password">
          {passwordInput(
            "signin-password",
            password,
            setPassword,
            showPassword,
            () => setShowPassword((value) => !value),
            "Votre mot de passe",
            isSignup ? "new-password" : "current-password",
            isSignup ? 8 : undefined,
          )}
        </Field>

        {isSignup && (
          <Field label="Confirmer le mot de passe" htmlFor="signin-confirm">
            {passwordInput(
              "signin-confirm",
              confirmPassword,
              setConfirmPassword,
              showConfirmPassword,
              () => setShowConfirmPassword((value) => !value),
              "Confirmez votre mot de passe",
              "new-password",
              8,
            )}
          </Field>
        )}

        {!isSignup && (
          <div className="flex items-center justify-between gap-3 pt-1">
            <label className="flex cursor-pointer items-center gap-3 text-[14px] font-bold">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
                className="peer sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  "grid h-[22px] w-[22px] place-items-center rounded-[7px] transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-nina-bordeaux",
                  rememberMe ? "bg-nina-bordeaux text-nina-card" : "bg-nina-card ring-2 ring-inset ring-nina-dash",
                )}
              >
                {rememberMe ? <CheckIcon className="h-3.5 w-3.5" strokeWidth={3} /> : null}
              </span>
              <span>Rester connecté</span>
            </label>
            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={!onResetPassword || !email || busy}
              className={cn(linkClass, "text-[14px]")}
              title={!email ? "Saisissez d'abord votre adresse e-mail" : undefined}
            >
              Mot de passe oublié ?
            </button>
          </div>
        )}

        <Button type="submit" disabled={busy} className="!mt-5 h-[52px] w-full text-[15px]">
          {isSubmitting
            ? isSignup
              ? "Création…"
              : "Connexion…"
            : isSignup
              ? "Créer mon compte"
              : "Se connecter"}
        </Button>

        <div className="flex items-center gap-4 py-1 text-[13px] font-bold text-nina-muted">
          <span className="h-0.5 flex-1 rounded bg-nina-sand" />
          ou
          <span className="h-0.5 flex-1 rounded bg-nina-sand" />
        </div>

        <Button
          variant="secondary"
          onClick={handleGoogleClick}
          disabled={busy}
          className="h-[52px] w-full text-[15px] text-nina-ink"
        >
          <span className="grid h-7 w-7 place-items-center rounded-full bg-nina-card">
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
          </span>
          {isGoogleSubmitting ? "Redirection…" : isSignup ? "S'inscrire avec Google" : "Continuer avec Google"}
        </Button>
      </form>
    </div>,
  );
};
