import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { normalizePhoneNumber } from "../../lib/phoneVerification";

type AuthMode = "signin" | "signup";

interface CustomLoginProps {
  onSignIn: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  onSignUp: (email: string, password: string, phone: string, fullName: string) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  initialMode?: AuthMode;
}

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
    <div className="flex h-screen flex-col bg-gradient-to-b from-white to-[#F6F1FF]">
      <div className="flex flex-1 flex-col overflow-hidden px-4 py-4 sm:py-6">
        <div className="mb-4 flex justify-center sm:mb-6">
          <img
            src="/revyulogo.png"
            alt="Revyu Logo"
            className="h-8 w-auto object-contain sm:h-10"
          />
        </div>

        <div className="flex flex-1 gap-4 overflow-hidden sm:gap-6" data-testid="custom-login-form">
          <div className="flex w-1/2 flex-col overflow-y-auto px-2 sm:px-4">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-[#191827] sm:text-xl">Connexion</h2>
              <p className="text-xs text-[#666276] sm:text-sm">Accédez à votre espace</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
              <div>
                <label htmlFor="signin-email" className="mb-1 block text-xs font-medium text-gray-700 sm:text-sm">
                  Email
                </label>
                <input
                  id="signin-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#7B4BDB]"
                  placeholder="vous@exemple.com"
                  required
                  disabled={mode === "signup"}
                />
              </div>

              <div>
                <label htmlFor="signin-password" className="mb-1 block text-xs font-medium text-gray-700 sm:text-sm">
                  Mot de passe
                </label>
                <div className="relative">
                  <input
                    id="signin-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 pr-10 text-sm text-gray-900 placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#7B4BDB]"
                    placeholder="Votre mot de passe"
                    required
                    disabled={mode === "signup"}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-gray-600"
                    aria-label={showPassword ? "Masquer" : "Afficher"}
                    disabled={mode === "signup"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs sm:text-sm">
                <input
                  type="checkbox"
                  id="remember"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-3 w-3 rounded border-gray-300 text-[#7B4BDB]"
                  disabled={mode === "signup"}
                />
                <label htmlFor="remember" className="text-gray-600">
                  Se souvenir de moi
                </label>
              </div>

              <button
                type="button"
                onClick={handleResetPassword}
                className="text-xs font-medium text-[#7B4BDB] transition-colors hover:text-[#6A3AD1] disabled:text-gray-400 sm:text-sm"
                disabled={isLoading || mode === "signup"}
              >
                Mot de passe oublié ?
              </button>

              {mode === "signin" && error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-600 sm:text-sm">
                  {error}
                </div>
              )}

              {mode === "signin" && success && (
                <div className="rounded-lg border border-green-200 bg-green-50 p-2 text-xs text-green-700 sm:text-sm">
                  {success}
                </div>
              )}

              <button
                type="submit"
                onClick={(e) => {
                  if (mode === "signup") {
                    e.preventDefault();
                    return;
                  }
                  handleSubmit(e);
                }}
                disabled={isLoading || mode === "signup"}
                className="w-full rounded-lg bg-[#2A2A2A] py-2 text-sm font-medium text-white transition-all hover:bg-[#1A1A1A] disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
              >
                {isLoading && mode === "signin" ? "Connexion..." : "Se connecter"}
              </button>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoading || mode === "signup"}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white py-2 text-sm font-medium text-gray-700 transition-all hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
              >
                <svg className="h-4 w-4 sm:h-5 sm:w-5" viewBox="0 0 24 24">
                  <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span className="hidden sm:inline">Google</span>
              </button>

              <div className="text-center text-xs text-gray-600 sm:text-sm">
                <span>Pas de compte ? </span>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setError("");
                    setSuccess("");
                  }}
                  className="font-medium text-[#7B4BDB] transition-colors hover:text-[#6A3AD1]"
                >
                  S'inscrire
                </button>
              </div>
            </form>
          </div>

          <div className="w-px bg-gray-200" />

          <div className="flex w-1/2 flex-col overflow-y-auto px-2 sm:px-4">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-[#191827] sm:text-xl">Inscription</h2>
              <p className="text-xs text-[#666276] sm:text-sm">Créez votre compte</p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="space-y-2 sm:space-y-3"
            >
              <div>
                <label htmlFor="signup-name" className="mb-1 block text-xs font-medium text-gray-700 sm:text-sm">
                  Nom complet
                </label>
                <input
                  id="signup-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#7B4BDB]"
                  placeholder="Camille Martin"
                  autoComplete="name"
                  required
                  disabled={mode === "signin"}
                />
              </div>

              <div>
                <label htmlFor="signup-phone" className="mb-1 block text-xs font-medium text-gray-700 sm:text-sm">
                  Téléphone
                </label>
                <input
                  id="signup-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#7B4BDB]"
                  placeholder="+33 6 12 34 56"
                  autoComplete="tel"
                  required
                  disabled={mode === "signin"}
                />
              </div>

              <div>
                <label htmlFor="signup-email" className="mb-1 block text-xs font-medium text-gray-700 sm:text-sm">
                  Email
                </label>
                <input
                  id="signup-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#7B4BDB]"
                  placeholder="vous@etablissement.fr"
                  autoComplete="email"
                  required
                  disabled={mode === "signin"}
                />
              </div>

              <div>
                <label htmlFor="signup-password" className="mb-1 block text-xs font-medium text-gray-700 sm:text-sm">
                  Mot de passe
                </label>
                <div className="relative">
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 pr-10 text-sm text-gray-900 placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#7B4BDB]"
                    placeholder="Créez un mot de passe"
                    autoComplete="new-password"
                    required
                    disabled={mode === "signin"}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-gray-600 disabled:cursor-not-allowed"
                    aria-label={showPassword ? "Masquer" : "Afficher"}
                    disabled={mode === "signin"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="signup-confirm" className="mb-1 block text-xs font-medium text-gray-700 sm:text-sm">
                  Confirmer le mot de passe
                </label>
                <div className="relative">
                  <input
                    id="signup-confirm"
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 pr-10 text-sm text-gray-900 placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#7B4BDB]"
                    placeholder="Confirmez le mot de passe"
                    autoComplete="new-password"
                    required
                    disabled={mode === "signin"}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-gray-600 disabled:cursor-not-allowed"
                    aria-label={showConfirmPassword ? "Masquer" : "Afficher"}
                    disabled={mode === "signin"}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {mode === "signup" && error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-600 sm:text-sm">
                  {error}
                </div>
              )}

              {mode === "signup" && success && (
                <div className="rounded-lg border border-green-200 bg-green-50 p-2 text-xs text-green-700 sm:text-sm">
                  {success}
                </div>
              )}

              <button
                type="submit"
                onClick={(e) => {
                  if (mode === "signin") {
                    e.preventDefault();
                    return;
                  }
                  handleSubmit(e);
                }}
                disabled={isLoading || mode === "signin"}
                className="w-full rounded-lg bg-[#2A2A2A] py-2 text-sm font-medium text-white transition-all hover:bg-[#1A1A1A] disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
              >
                {isLoading && mode === "signup" ? "Création..." : "Créer mon compte"}
              </button>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoading || mode === "signin"}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white py-2 text-sm font-medium text-gray-700 transition-all hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-base"
              >
                <svg className="h-4 w-4 sm:h-5 sm:w-5" viewBox="0 0 24 24">
                  <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span className="hidden sm:inline">Google</span>
              </button>

              <div className="text-center text-xs text-gray-600 sm:text-sm">
                <span>Vous avez déjà un compte ? </span>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setError("");
                    setSuccess("");
                  }}
                  className="font-medium text-[#7B4BDB] transition-colors hover:text-[#6A3AD1]"
                >
                  Se connecter
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
