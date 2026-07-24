import React, { useState } from "react";
import { Eye, EyeOff, X } from "lucide-react";
import { normalizePhoneNumber } from "../../lib/phoneVerification";

type AuthMode = "signin" | "signup";
type AuthStep = "email" | "password" | "signup-name" | "signup-phone" | "signup-email" | "signup-password" | "signup-confirm";

interface CustomLoginProps {
  onSignIn: (email: string, password: string, rememberMe: boolean) => Promise<void>;
  onSignUp: (email: string, password: string, phone: string, fullName: string) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  initialMode?: AuthMode;
  backgroundImage?: string;
}

export const CustomLogin: React.FC<CustomLoginProps> = ({
  onSignIn,
  onSignUp,
  onGoogleSignIn,
  onResetPassword,
  initialMode = "signin",
  backgroundImage,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [step, setStep] = useState<AuthStep>(initialMode === "signin" ? "email" : "signup-name");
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

  const switchMode = (newMode: AuthMode) => {
    setMode(newMode);
    setStep(newMode === "signin" ? "email" : "signup-name");
    setFullName("");
    setEmail("");
    setPhone("");
    setPassword("");
    setConfirmPassword("");
    setRememberMe(false);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setError("");
    setSuccess("");
  };

  const handleNext = () => {
    setError("");
    const stepSequence: AuthStep[] = mode === "signin"
      ? ["email", "password"]
      : ["signup-name", "signup-phone", "signup-email", "signup-password", "signup-confirm"];

    const currentIndex = stepSequence.indexOf(step);
    if (currentIndex < stepSequence.length - 1) {
      setStep(stepSequence[currentIndex + 1]);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (step === "email") {
      if (!email) {
        setError("Veuillez renseigner votre adresse e-mail.");
        return;
      }
      handleNext();
      return;
    }

    if (step === "password") {
      if (!password) {
        setError("Veuillez renseigner votre mot de passe.");
        return;
      }

      setIsLoading(true);
      try {
        await onSignIn(email, password, rememberMe);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Impossible de finaliser votre connexion pour le moment.");
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (step === "signup-name") {
      if (!fullName.trim()) {
        setError("Veuillez renseigner votre nom complet.");
        return;
      }
      handleNext();
      return;
    }

    if (step === "signup-phone") {
      if (!phone) {
        setError("Veuillez renseigner votre numéro de téléphone.");
        return;
      }
      const normalizedPhone = normalizePhoneNumber(phone);
      if (!normalizedPhone) {
        setError("Le numéro de téléphone renseigné est invalide.");
        return;
      }
      handleNext();
      return;
    }

    if (step === "signup-email") {
      if (!email) {
        setError("Veuillez renseigner votre adresse e-mail.");
        return;
      }
      handleNext();
      return;
    }

    if (step === "signup-password") {
      if (!password) {
        setError("Veuillez renseigner votre mot de passe.");
        return;
      }
      handleNext();
      return;
    }

    if (step === "signup-confirm") {
      if (!confirmPassword) {
        setError("Veuillez confirmer votre mot de passe.");
        return;
      }

      if (password !== confirmPassword) {
        setError("Les mots de passe saisis ne correspondent pas.");
        return;
      }

      setIsLoading(true);
      try {
        const normalizedPhone = normalizePhoneNumber(phone);
        if (!normalizedPhone) {
          throw new Error("Le numéro de téléphone renseigné est invalide.");
        }
        await onSignUp(email, password, normalizedPhone, fullName.trim());
        setSuccess("Compte créé avec succès. Confirmez maintenant votre numéro pour finaliser l'accès à l'espace admin.");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Impossible de créer votre compte pour le moment.");
      } finally {
        setIsLoading(false);
      }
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

  const backgroundStyle = backgroundImage
    ? { backgroundImage: `url(${backgroundImage})`, backgroundPosition: "center", backgroundSize: "cover" }
    : { background: "linear-gradient(135deg, #7B4BDB 0%, #2A2A2A 100%)" };

  return (
    <>
      {/* MOBILE / RESPONSIVE VERSION */}
      <div
        className="lg:hidden min-h-screen flex flex-col"
        style={backgroundStyle}
        data-testid="custom-login-form"
      >
        {/* Background overlay */}
        <div className="flex-1" />

        {/* Modal Card that rises from bottom */}
        <div className="bg-white rounded-t-[30px] overflow-hidden shadow-2xl">
          {/* Close button */}
          <div className="flex justify-end p-4">
            <button
              type="button"
              className="text-gray-400 hover:text-gray-600 transition-colors"
              aria-label="Fermer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Content */}
          <div className="px-6 pb-8">
            {/* Logo */}
            <div className="flex justify-center mb-6">
              <img
                src="/revyulogo.png"
                alt="Revyu Logo"
                className="h-8 w-auto object-contain"
              />
            </div>

            {/* Title */}
            <h1 className="text-2xl font-semibold text-center text-[#191827] mb-8">
              {mode === "signin" ? "Connexion" : "Inscription"}
            </h1>

            {/* Form */}
            <form
              onSubmit={mode === "signin" ? handleSignIn : handleSignUp}
              className="space-y-4"
            >
              {/* Sign In Steps */}
              {mode === "signin" && (
                <>
                  {step === "email" && (
                    <div>
                      <label htmlFor="signin-email" className="block text-sm font-medium text-gray-700 mb-2">
                        Adresse e-mail
                      </label>
                      <input
                        id="signin-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-gray-900 placeholder-gray-500 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#7B4BDB]"
                        placeholder="vous@exemple.com"
                        autoComplete="email"
                        required
                      />
                    </div>
                  )}

                  {step === "password" && (
                    <>
                      <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-600">{email}</p>
                      </div>
                      <div>
                        <label htmlFor="signin-password" className="block text-sm font-medium text-gray-700 mb-2">
                          Mot de passe
                        </label>
                        <div className="relative">
                          <input
                            id="signin-password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 pr-11 text-gray-900 placeholder-gray-500 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#7B4BDB]"
                            placeholder="Votre mot de passe"
                            autoComplete="current-password"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                            aria-label={showPassword ? "Masquer" : "Afficher"}
                          >
                            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <label className="flex items-center gap-2 text-gray-600">
                          <input
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                            className="w-4 h-4 rounded border-gray-300 text-[#7B4BDB] focus:ring-[#7B4BDB]"
                          />
                          <span className="text-sm">Rester connecté</span>
                        </label>
                        <button
                          type="button"
                          onClick={handleResetPassword}
                          className="text-sm font-medium text-[#7B4BDB] hover:text-purple-800 transition-colors"
                          disabled={isLoading}
                        >
                          Mot de passe oublié ?
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}

              {/* Sign Up Steps */}
              {mode === "signup" && (
                <>
                  {step === "signup-name" && (
                    <div>
                      <label htmlFor="signup-name" className="block text-sm font-medium text-gray-700 mb-2">
                        Nom complet
                      </label>
                      <input
                        id="signup-name"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-gray-900 placeholder-gray-500 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#7B4BDB]"
                        placeholder="Camille Martin"
                        autoComplete="name"
                        required
                      />
                    </div>
                  )}

                  {step === "signup-phone" && (
                    <>
                      <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-600">{fullName}</p>
                      </div>
                      <div>
                        <label htmlFor="signup-phone" className="block text-sm font-medium text-gray-700 mb-2">
                          Téléphone
                        </label>
                        <input
                          id="signup-phone"
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-gray-900 placeholder-gray-500 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#7B4BDB]"
                          placeholder="+33 6 12 34 56 78"
                          autoComplete="tel"
                          required
                        />
                      </div>
                    </>
                  )}

                  {step === "signup-email" && (
                    <>
                      <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-600">{fullName}</p>
                      </div>
                      <div>
                        <label htmlFor="signup-email" className="block text-sm font-medium text-gray-700 mb-2">
                          Adresse e-mail
                        </label>
                        <input
                          id="signup-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-gray-900 placeholder-gray-500 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#7B4BDB]"
                          placeholder="vous@exemple.com"
                          autoComplete="email"
                          required
                        />
                      </div>
                    </>
                  )}

                  {step === "signup-password" && (
                    <>
                      <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-600">{fullName}</p>
                      </div>
                      <div>
                        <label htmlFor="signup-password" className="block text-sm font-medium text-gray-700 mb-2">
                          Mot de passe
                        </label>
                        <div className="relative">
                          <input
                            id="signup-password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 pr-11 text-gray-900 placeholder-gray-500 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#7B4BDB]"
                            placeholder="Créez un mot de passe"
                            autoComplete="new-password"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                            aria-label={showPassword ? "Masquer" : "Afficher"}
                          >
                            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  {step === "signup-confirm" && (
                    <>
                      <div className="mb-4 p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-600">{fullName}</p>
                      </div>
                      <div>
                        <label htmlFor="signup-confirm" className="block text-sm font-medium text-gray-700 mb-2">
                          Confirmer le mot de passe
                        </label>
                        <div className="relative">
                          <input
                            id="signup-confirm"
                            type={showConfirmPassword ? "text" : "password"}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 pr-11 text-gray-900 placeholder-gray-500 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#7B4BDB]"
                            placeholder="Confirmez le mot de passe"
                            autoComplete="new-password"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                            aria-label={showConfirmPassword ? "Masquer" : "Afficher"}
                          >
                            {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}

              {/* Error and Success Messages */}
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                  <p className="text-sm text-red-600">{error}</p>
                </div>
              )}

              {success && (
                <div className="rounded-lg border border-green-200 bg-green-50 p-3">
                  <p className="text-sm text-green-700">{success}</p>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full rounded-[30px] bg-[#2A2A2A] px-4 py-3 text-white font-medium transition-all hover:bg-[#1A1A1A] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading ? (mode === "signin" ? "Connexion..." : "Création...") :
                  step === "email" ? "Continuer" :
                  step === "password" ? "Se connecter" :
                  step === "signup-name" ? "Continuer" :
                  step === "signup-phone" ? "Continuer" :
                  step === "signup-email" ? "Continuer" :
                  step === "signup-password" ? "Continuer" :
                  "Créer mon compte"}
              </button>

              {/* Google Sign In */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoading}
                className="w-full rounded-[30px] border border-gray-300 bg-white px-4 py-3 text-gray-900 font-medium transition-all hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span>{mode === "signin" ? "Continuer avec Google" : "Créer avec Google"}</span>
              </button>
            </form>

            {/* Switch Mode Link */}
            <div className="mt-6 text-center">
              {mode === "signin" ? (
                <>
                  <span className="text-gray-600 text-sm">Pas encore de compte ? </span>
                  <button
                    type="button"
                    onClick={() => switchMode("signup")}
                    className="text-sm font-medium text-[#7B4BDB] hover:text-purple-800 transition-colors"
                  >
                    S'inscrire
                  </button>
                </>
              ) : (
                <>
                  <span className="text-gray-600 text-sm">Vous avez déjà un compte ? </span>
                  <button
                    type="button"
                    onClick={() => switchMode("signin")}
                    className="text-sm font-medium text-[#7B4BDB] hover:text-purple-800 transition-colors"
                  >
                    Se connecter
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* DESKTOP VERSION */}
      <div className="hidden lg:flex min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] px-4 py-6 sm:px-6 sm:py-8 lg:items-center lg:justify-center">
        <div className="mx-auto flex w-full max-w-6xl overflow-hidden rounded-[28px] bg-white shadow-[0_24px_80px_rgba(102,51,153,0.18)] lg:grid lg:grid-cols-[minmax(0,460px)_1fr]">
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
              onSubmit={mode === "signin" ? handleSignIn : handleSignUp}
              className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center space-y-3 sm:space-y-4 lg:space-y-4 lg:space-y-5"
              data-testid="custom-login-form-desktop"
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

          {/* Desktop review panel */}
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
          </div>
        </div>
      </div>
    </>
  );
};
