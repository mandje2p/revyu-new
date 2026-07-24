import React, { useEffect, useState } from "react";
import { Eye, EyeOff, X } from "lucide-react";
import { normalizePhoneNumber } from "../../lib/phoneVerification";

type AuthMode = "signin" | "signup";

interface CustomLoginProps {
  onSignIn: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  onSignUp: (email: string, password: string, phone: string, fullName: string) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  initialMode?: AuthMode;
}

interface Review {
  id: number;
  name: string;
  handle: string;
  avatar: string;
  content: string;
}

const REVIEWS: Review[] = [
  {
    id: 1,
    name: "Sarah Mitchell",
    handle: "@sarahmitchell",
    avatar:
      "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face&auto=format&q=80",
    content:
      "Revyu a transformé notre relation client. Nous sommes passés de 2 à 3 avis par mois à plus de 50, et notre note Google est montée de 4,1 à 4,8 étoiles.",
  },
  {
    id: 2,
    name: "Pierre Martin",
    handle: "@pierrecoiffure",
    avatar:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face&auto=format&q=80",
    content:
      "Incroyable ! Mes clients s'amusent avec les jeux et laissent naturellement des avis positifs. Mon salon n'a jamais eu autant de visibilité sur Google.",
  },
  {
    id: 3,
    name: "Emily Rodriguez",
    handle: "@emilydesigns",
    avatar:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=face&auto=format&q=80",
    content:
      "J'étais sceptique au départ, mais Revyu a livré des résultats impressionnants. Mes clients adorent l'expérience interactive et j'ai vu les avis positifs augmenter de 40 % en seulement deux mois.",
  },
];

/**
 * Rend l'écran public d'authentification avec bascule locale connexion/inscription.
 *
 * @param {CustomLoginProps} props Callbacks d'authentification, d'inscription, d'OAuth et de reset mot de passe.
 * @returns {JSX.Element} Carte de connexion responsive utilisée sur `/` et `/auth`.
 * @throws {never} Ne lève pas d'erreur ; les échecs d'authentification sont affichés inline.
 * @example
 * <CustomLogin
 *   onSignIn={async () => {}}
 *   onSignUp={async () => {}}
 *   onGoogleSignIn={async () => {}}
 *   onResetPassword={async () => {}}
 * />
 */
export const CustomLogin: React.FC<CustomLoginProps> = ({
  onSignIn,
  onSignUp,
  onGoogleSignIn,
  onResetPassword,
  initialMode = "signin",
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [currentReviewIndex, setCurrentReviewIndex] = useState(0);

  // Rotation automatique des avis toutes les 4 secondes
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentReviewIndex((prevIndex) => (prevIndex + 1) % REVIEWS.length);
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError("");
    setSuccess("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setIsLoading(true);

    try {
      if (mode === "signup") {
        const trimmedFullName = fullName.trim();
        if (!trimmedFullName) {
          throw new Error("Veuillez renseigner votre nom complet.");
        }

        if (password !== confirmPassword) {
          throw new Error("Les mots de passe saisis ne correspondent pas.");
        }

        const normalizedPhone = normalizePhoneNumber(phone);
        if (!normalizedPhone) {
          throw new Error("Le numéro de téléphone renseigné est invalide.");
        }

        await onSignUp(email, password, normalizedPhone, trimmedFullName);
        setSuccess("Compte créé avec succès. Confirmez maintenant votre numéro pour finaliser l'accès à l'espace admin.");
        return;
      }

      await onSignIn(email, password, rememberMe);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : mode === "signup"
            ? "Impossible de créer votre compte pour le moment."
            : "Impossible de finaliser votre connexion pour le moment.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError("");
    setSuccess("");
    setIsLoading(true);

    try {
      await onGoogleSignIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de connexion Google");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email) {
      setError("Veuillez renseigner votre adresse e-mail.");
      setSuccess("");
      return;
    }

    setError("");
    setSuccess("");
    setIsLoading(true);

    try {
      await onResetPassword(email);
      setSuccess("Nous venons de vous envoyer un lien de réinitialisation à cette adresse.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'envoyer le lien de réinitialisation pour le moment.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] px-4 py-6 sm:px-6 sm:py-8 lg:flex lg:items-center lg:justify-center">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-6xl overflow-hidden rounded-[28px] bg-white shadow-[0_24px_80px_rgba(102,51,153,0.18)] lg:min-h-0 lg:grid lg:grid-cols-[minmax(0,460px)_1fr]">
        <div className="flex flex-col justify-center px-4 py-6 sm:px-8 sm:py-10 lg:px-12 lg:py-12">
          <div className="mx-auto mb-4 flex w-full max-w-md flex-col items-center text-center sm:mb-6 lg:items-start lg:text-left">
            <div className="mb-5 inline-flex rounded-full border border-[#D8CCF3] bg-[#F6F1FF] px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#7B4BDB] lg:hidden">
              Expérience Revyu
            </div>
            <img
              src="/revyulogo.png"
              alt="Revyu Logo"
              className="h-8 w-auto object-contain sm:h-10 lg:h-12"
            />
            <div className="mt-4 space-y-1 lg:hidden sm:mt-5 sm:space-y-2">
              <h1 className="text-xl font-semibold leading-tight text-[#191827] sm:text-[28px]">
                Accédez à votre espace Revyu
              </h1>
              <p className="text-xs leading-5 text-[#666276] sm:text-sm">
                Retrouvez vos campagnes, vos gains et vos avis dans une expérience premium conçue pour le mobile.
              </p>
            </div>
          </div>

          <div className="mb-4 flex gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className={`flex-1 rounded-lg py-2 text-sm font-medium transition-all ${
                mode === "signin"
                  ? "bg-[#7B4BDB] text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              Connexion
            </button>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className={`flex-1 rounded-lg py-2 text-sm font-medium transition-all ${
                mode === "signup"
                  ? "bg-[#7B4BDB] text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              Inscription
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center space-y-3 sm:space-y-4 lg:space-y-4 lg:space-y-5"
            data-testid="custom-login-form"
          >
            <div className="hidden space-y-1 lg:block">
              <h2 className="text-[24px] font-semibold leading-tight text-[#191827]">
                {mode === "signup" ? "Créer votre compte" : "Connexion à votre espace"}
              </h2>
              <p className="text-sm leading-6 text-[#666276]">
                {mode === "signup"
                  ? "Créez votre accès administrateur sans quitter cette page, puis confirmez votre numéro par SMS."
                  : "Retrouvez vos campagnes, vos gains et vos avis dans votre espace Revyu."}
              </p>
            </div>

            {mode === "signup" ? (
              <div className="grid grid-cols-1 gap-2 sm:gap-3 sm:grid-cols-2 lg:gap-3">
                <div>
                  <label htmlFor="fullName" className="mb-1 block text-xs font-medium text-gray-700 sm:text-sm">
                    Nom complet
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 placeholder-gray-500 transition-all duration-200 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-purple-500 sm:px-4 sm:py-3 lg:rounded-xl lg:px-4 lg:py-3"
                    placeholder="Camille Martin"
                    autoComplete="name"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="phone" className="mb-1 block text-xs font-medium text-gray-700 sm:text-sm">
                    Téléphone
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 placeholder-gray-500 transition-all duration-200 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-purple-500 sm:px-4 sm:py-3 lg:rounded-xl lg:px-4 lg:py-3"
                    placeholder="+33 6 12 34 56 78"
                    autoComplete="tel"
                    required
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="email" className="mb-1 block text-xs font-medium text-gray-700 sm:text-sm">
                    Adresse e-mail
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 placeholder-gray-500 transition-all duration-200 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-purple-500 sm:px-4 sm:py-3 lg:rounded-xl lg:px-4 lg:py-3"
                    placeholder="vous@etablissement.fr"
                    autoComplete="email"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="password" className="mb-1 block text-xs font-medium text-gray-700 sm:text-sm">
                    Mot de passe
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 pr-9 text-sm text-gray-900 placeholder-gray-500 transition-all duration-200 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-purple-500 sm:px-4 sm:py-3 sm:pr-11 lg:rounded-xl lg:px-4 lg:py-3"
                      placeholder="Créez un mot de passe"
                      autoComplete="new-password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-gray-600 sm:right-3"
                      aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4 sm:h-5 sm:w-5" /> : <Eye className="h-4 w-4 sm:h-5 sm:w-5" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="confirmPassword" className="mb-2 block text-sm font-medium text-gray-700">
                    Confirmer
                  </label>
                  <div className="relative">
                    <input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full rounded-xl border border-gray-300 bg-gray-50 px-4 py-3 pr-11 text-sm text-gray-900 placeholder-gray-500 transition-all duration-200 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-purple-500"
                      placeholder="Confirmez le mot de passe"
                      autoComplete="new-password"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-gray-600"
                      aria-label={showConfirmPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    >
                      {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="email" className="mb-1 block text-xs font-medium text-gray-700 sm:text-sm">
                    Adresse e-mail
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 placeholder-gray-500 transition-all duration-200 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-purple-500 sm:px-4 sm:py-3 lg:rounded-xl lg:px-4 lg:py-3.5 lg:text-base"
                    placeholder="vous@exemple.com"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="password" className="mb-1 block text-xs font-medium text-gray-700 sm:text-sm">
                    Mot de passe
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 pr-9 text-sm text-gray-900 placeholder-gray-500 transition-all duration-200 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-purple-500 sm:px-4 sm:py-3 sm:pr-11 lg:rounded-xl lg:px-4 lg:py-3.5 lg:pr-12 lg:text-base"
                      placeholder="Votre mot de passe"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-gray-600 sm:right-3"
                      aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4 sm:h-5 sm:w-5" /> : <Eye className="h-4 w-4 sm:h-5 sm:w-5" />}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-2 text-xs sm:gap-3 sm:text-sm sm:flex-row sm:items-center sm:justify-between lg:gap-3">
                  <label className="flex items-center gap-2 text-gray-600">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-3 w-3 rounded border-gray-300 text-purple-600 focus:ring-purple-500 sm:h-4 sm:w-4"
                    />
                    <span>Rester connecté</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleResetPassword}
                    className="text-left font-medium text-purple-600 transition-colors hover:text-purple-800 sm:text-right"
                    disabled={isLoading}
                  >
                    Recevoir un lien de réinitialisation
                  </button>
                </div>
              </>
            )}

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-2 sm:p-3 lg:rounded-xl">
                <p className="text-xs text-red-600 sm:text-sm">{error}</p>
              </div>
            )}

            {success && (
              <div className="rounded-lg border border-green-200 bg-green-50 p-2 sm:p-3 lg:rounded-xl">
                <p className="text-xs text-green-700 sm:text-sm">{success}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-lg bg-[#2A2A2A] px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-all duration-200 hover:bg-[#1A1A1A] disabled:cursor-not-allowed disabled:opacity-50 sm:px-6 sm:py-3 sm:text-base lg:rounded-[14px] lg:py-3.5 lg:text-base lg:text-[#C4BAD9]"
            >
              {isLoading ? (mode === "signup" ? "Création..." : "Connexion...") : mode === "signup" ? "Créer mon compte" : "Se connecter"}
            </button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300" />
              </div>
              <div className="relative flex justify-center text-xs sm:text-sm">
                <span className="px-2 bg-white text-gray-500">Ou poursuivre avec</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-sm transition-all duration-200 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 sm:px-6 sm:py-3 sm:text-base lg:rounded-[14px] lg:border-0 lg:bg-[#2A2A2A] lg:py-3.5 lg:text-[#C4BAD9] lg:hover:bg-[#1A1A1A]"
            >
              <svg className="h-4 w-4 sm:h-5 sm:w-5" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>{mode === "signup" ? "Créer avec Google" : "Continuer avec Google"}</span>
            </button>

            <div className="hidden text-center lg:block">
              {mode === "signup" ? (
                <>
                  <span className="text-sm text-gray-600">Vous avez déjà un compte ? </span>
                  <button
                    type="button"
                    onClick={() => switchMode("signin")}
                    className="text-sm font-medium text-purple-600 transition-colors hover:text-purple-800"
                  >
                    Se connecter
                  </button>
                </>
              ) : (
                <>
                  <span className="text-sm text-gray-600">Pas encore de compte ? </span>
                  <button
                    type="button"
                    onClick={() => switchMode("signup")}
                    className="text-sm font-medium text-purple-600 transition-colors hover:text-purple-800"
                  >
                    Créer un compte
                  </button>
                </>
              )}
            </div>
          </form>
        </div>

        <div
          className="relative hidden overflow-hidden rounded-r-[28px] lg:block"
          data-testid="custom-login-review-panel"
        >
          <div
            className="absolute inset-0 bg-gradient-to-br from-purple-600 via-blue-600 to-pink-600"
            style={{
              backgroundImage: 'url("https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=2000&q=80")',
              backgroundPosition: "center",
              backgroundSize: "cover",
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-purple-600/80 via-blue-600/80 to-pink-600/80" />
          </div>

          <button
            type="button"
            className="absolute right-4 top-4 z-10 text-white/80 transition-colors hover:text-white"
            aria-label="Fermer le panneau visuel"
          >
            <X className="w-6 h-6" />
          </button>

          <div className="absolute left-8 right-8 top-10 z-10 max-w-md space-y-3">
            <span className="inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/80">
              Ils font confiance à Revyu
            </span>
            <h2 className="text-4xl font-semibold leading-tight text-white">
              Chaque avis devient un levier de croissance pour votre établissement.
            </h2>
            <p className="max-w-sm text-base leading-7 text-white/80">
              Accédez à vos campagnes, pilotez vos performances et retrouvez la même expérience premium du desktop au mobile.
            </p>
          </div>

          <div className="absolute bottom-8 left-8 right-8 space-y-4">
            {REVIEWS.map((review, index) => (
              <div
                key={review.id}
                className={`bg-white/20 backdrop-blur-md rounded-2xl p-6 border border-white/30 transition-all duration-1000 transform ${
                  index === currentReviewIndex ? "opacity-100 translate-y-0 scale-100" : "absolute opacity-0 translate-y-4 scale-95"
                }`}
                style={{
                  animation: index === currentReviewIndex ? "fadeSlideIn 1s ease-out" : "none",
                }}
              >
                <div className="flex items-start space-x-4">
                  <img
                    src={review.avatar}
                    alt={review.name}
                    className="w-12 h-12 rounded-full border-2 border-white/50"
                  />
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className="text-white font-medium">{review.name}</span>
                      <span className="text-white/70 text-sm">{review.handle}</span>
                    </div>
                    <p className="text-white/90 text-sm leading-relaxed">
                      {review.content}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 space-x-2">
            {REVIEWS.map((_, index) => (
              <button
                type="button"
                key={index}
                onClick={() => setCurrentReviewIndex(index)}
                className={`w-2 h-2 rounded-full transition-all duration-300 ${
                  index === currentReviewIndex ? "scale-125 bg-white" : "bg-white/50 hover:bg-white/70"
                }`}
                aria-label={`Voir l'avis ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
