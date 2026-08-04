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
  logo?: string;
  appName?: string;
}

export const CustomLogin: React.FC<CustomLoginProps> = ({
  onSignIn,
  onSignUp,
  onGoogleSignIn,
  onResetPassword,
  initialMode = "signin",
  backgroundImage,
  logo = "/revyulogo.png",
  appName = "Application",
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
    : { background: "linear-gradient(135deg, #8B4545 0%, #5C2E2E 100%)" };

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
                src={logo}
                alt="Logo"
                className="h-8 w-auto object-contain"
              />
            </div>

            {/* Title */}
            <h1 className="text-2xl font-semibold text-center text-gray-900 mb-8">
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
                        className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-gray-900 placeholder-gray-500 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B4545]"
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
                            className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 pr-11 text-gray-900 placeholder-gray-500 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B4545]"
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
                            className="w-4 h-4 rounded border-gray-300 text-[#8B4545] focus:ring-[#8B4545]"
                          />
                          <span className="text-sm">Rester connecté</span>
                        </label>
                        <button
                          type="button"
                          onClick={handleResetPassword}
                          className="text-sm font-medium text-[#8B4545] hover:text-[#5C2E2E] transition-colors"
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
                        className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-gray-900 placeholder-gray-500 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B4545]"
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
                          className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-gray-900 placeholder-gray-500 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B4545]"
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
                          className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 text-gray-900 placeholder-gray-500 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B4545]"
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
                            className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 pr-11 text-gray-900 placeholder-gray-500 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B4545]"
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
                            className="w-full rounded-lg border border-gray-300 bg-gray-50 px-4 py-3 pr-11 text-gray-900 placeholder-gray-500 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B4545]"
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
                className="w-full rounded-[30px] bg-[#8B4545] px-4 py-3 text-white font-medium transition-all hover:bg-[#5C2E2E] disabled:cursor-not-allowed disabled:opacity-50"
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
                    className="text-sm font-medium text-[#8B4545] hover:text-[#5C2E2E] transition-colors"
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
                    className="text-sm font-medium text-[#8B4545] hover:text-[#5C2E2E] transition-colors"
                  >
                    Se connecter
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* DESKTOP VERSION - Centered Modal with Flat Design */}
      <div className="hidden lg:flex min-h-screen bg-[#F5EFE7] items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-lg overflow-hidden">
          {/* Top accent bar */}
          <div className="h-1 bg-[#8B4545]" />

          {/* Content */}
          <div className="p-8">
            {/* Logo */}
            <div className="flex justify-center mb-8">
              <img
                src={logo}
                alt="Logo"
                className="h-12 w-auto object-contain"
              />
            </div>

            {/* Title */}
            <h1 className="text-3xl font-semibold text-center text-gray-900 mb-2">
              {mode === "signin" ? "Connexion" : "Inscription"}
            </h1>
            <p className="text-center text-gray-600 mb-8 text-sm">
              {mode === "signin" ? "Accédez à votre espace" : "Créez votre compte"}
            </p>

            {/* Tabs */}
            <div className="flex gap-2 mb-8">
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
                  mode === "signin"
                    ? "bg-[#8B4545] text-white"
                    : "bg-[#F5EFE7] text-gray-700 hover:bg-[#E8DED0]"
                }`}
              >
                Connexion
              </button>
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
                  mode === "signup"
                    ? "bg-[#8B4545] text-white"
                    : "bg-[#F5EFE7] text-gray-700 hover:bg-[#E8DED0]"
                }`}
              >
                Inscription
              </button>
            </div>

            {/* Form */}
            <form
              onSubmit={mode === "signin" ? handleSignIn : handleSignUp}
              className="space-y-5"
              data-testid="custom-login-form-desktop"
            >
              {/* Sign In */}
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
                        className="w-full rounded-lg border border-gray-200 bg-[#F9F7F4] px-4 py-3 text-gray-900 placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B4545]"
                        placeholder="vous@exemple.com"
                        autoComplete="email"
                        required
                      />
                    </div>
                  )}

                  {step === "password" && (
                    <>
                      <div className="mb-4 p-3 bg-[#F9F7F4] rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-700">{email}</p>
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
                            className="w-full rounded-lg border border-gray-200 bg-[#F9F7F4] px-4 py-3 pr-11 text-gray-900 placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B4545]"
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
                            className="w-4 h-4 rounded border-gray-300 text-[#8B4545] focus:ring-[#8B4545]"
                          />
                          <span className="text-sm">Rester connecté</span>
                        </label>
                        <button
                          type="button"
                          onClick={handleResetPassword}
                          className="text-sm font-medium text-[#8B4545] hover:text-[#5C2E2E] transition-colors"
                          disabled={isLoading}
                        >
                          Oublié ?
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}

              {/* Sign Up */}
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
                        className="w-full rounded-lg border border-gray-200 bg-[#F9F7F4] px-4 py-3 text-gray-900 placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B4545]"
                        placeholder="Camille Martin"
                        autoComplete="name"
                        required
                      />
                    </div>
                  )}

                  {step === "signup-phone" && (
                    <>
                      <div className="mb-4 p-3 bg-[#F9F7F4] rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-700">{fullName}</p>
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
                          className="w-full rounded-lg border border-gray-200 bg-[#F9F7F4] px-4 py-3 text-gray-900 placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B4545]"
                          placeholder="+33 6 12 34 56 78"
                          autoComplete="tel"
                          required
                        />
                      </div>
                    </>
                  )}

                  {step === "signup-email" && (
                    <>
                      <div className="mb-4 p-3 bg-[#F9F7F4] rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-700">{fullName}</p>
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
                          className="w-full rounded-lg border border-gray-200 bg-[#F9F7F4] px-4 py-3 text-gray-900 placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B4545]"
                          placeholder="vous@exemple.com"
                          autoComplete="email"
                          required
                        />
                      </div>
                    </>
                  )}

                  {step === "signup-password" && (
                    <>
                      <div className="mb-4 p-3 bg-[#F9F7F4] rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-700">{fullName}</p>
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
                            className="w-full rounded-lg border border-gray-200 bg-[#F9F7F4] px-4 py-3 pr-11 text-gray-900 placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B4545]"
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
                      <div className="mb-4 p-3 bg-[#F9F7F4] rounded-lg border border-gray-200">
                        <p className="text-sm text-gray-700">{fullName}</p>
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
                            className="w-full rounded-lg border border-gray-200 bg-[#F9F7F4] px-4 py-3 pr-11 text-gray-900 placeholder-gray-400 transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-[#8B4545]"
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
                className="w-full rounded-[30px] bg-[#8B4545] px-4 py-3 text-white font-medium transition-all hover:bg-[#5C2E2E] disabled:cursor-not-allowed disabled:opacity-50"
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

              {/* Divider */}
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="px-2 bg-white text-gray-500">ou</span>
                </div>
              </div>

              {/* Google Sign In */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoading}
                className="w-full rounded-[30px] border border-gray-200 bg-[#F9F7F4] px-4 py-3 text-gray-900 font-medium transition-all hover:bg-[#F0ECE6] disabled:cursor-not-allowed disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span>Google</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  );
};
