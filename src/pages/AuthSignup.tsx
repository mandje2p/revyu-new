import React from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { normalizePhoneNumber } from "../lib/phoneVerification";
import { AUTH_ENTRY_PATH, AUTH_LOGIN_PATH, DASHBOARD_PATH, VERIFY_PHONE_PATH } from "../lib/routes";

/**
 * Écran d'ouverture d'espace admin avec nom, email, téléphone, mot de passe et entrée Google.
 *
 * Après une création de compte email avec session active, la page redirige vers `/verify-phone`
 * avec le numéro prérempli et le déclenchement automatique de l'envoi OTP.
 *
 * @returns {JSX.Element} Formulaire desktop d'inscription et d'amorçage de la vérification SMS.
 * @throws {never} Ne lève pas d'erreur ; les échecs métier sont affichés dans l'interface.
 * @example
 * <AuthSignup />
 */
export const AuthSignup = (): JSX.Element => {
  const navigate = useNavigate();
  const { signup, signInWithGoogle } = useAuth();
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmedFullName = fullName.trim();
    if (!trimmedFullName) {
      setError("Veuillez renseigner votre nom complet.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Les mots de passe saisis ne correspondent pas.");
      return;
    }

    const normalizedPhone = normalizePhoneNumber(phone);
    if (!normalizedPhone) {
      setError("Le numéro de téléphone renseigné est invalide.");
      return;
    }

    setIsLoading(true);
    try {
      const signupResult = await signup(email, password, normalizedPhone, trimmedFullName);
      setSuccess("Compte créé avec succès. Confirmez maintenant votre numéro pour finaliser l'accès à l'espace admin.");
      navigate(signupResult.hasActiveSession ? VERIFY_PHONE_PATH : AUTH_LOGIN_PATH, {
        replace: true,
        state: signupResult.hasActiveSession
          ? {
              autoSendOtp: true,
              prefilledPhone: normalizedPhone,
            }
          : undefined,
      });
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : "Impossible de créer votre compte pour le moment.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    sessionStorage.setItem("revyu_oauth_redirect", DASHBOARD_PATH);
    try {
      await signInWithGoogle(true);
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : "La connexion avec Google est momentanément indisponible.");
    }
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden p-10">
        <div className="flex justify-center mb-8">
          <img src="/revyulogo.png" alt="Revyu Logo" className="h-12 w-auto object-contain" />
        </div>

        <div className="mb-8 text-center">
          <h1 className="text-2xl font-semibold text-gray-900">Ouvrir votre espace Revyu</h1>
          <p className="mt-2 text-sm text-gray-600">
            Créez votre accès administrateur, puis confirmez votre numéro par SMS pour sécuriser l'activation.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="fullName" className="block text-sm font-medium text-gray-700 mb-2">
              Nom complet
            </label>
            <input
              id="fullName"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200"
              placeholder="Ex. Camille Martin"
              autoComplete="name"
              required
              disabled={isLoading}
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
              Adresse e-mail
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200"
              placeholder="vous@etablissement.fr"
              required
              disabled={isLoading}
            />
          </div>

          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-2">
              Téléphone professionnel
            </label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200"
              placeholder="+33 6 12 34 56 78"
              autoComplete="tel"
              required
              disabled={isLoading}
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
              Mot de passe
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200"
              placeholder="Créez un mot de passe"
              required
              disabled={isLoading}
            />
          </div>

          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-2">
              Confirmer le mot de passe
            </label>
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200"
              placeholder="Ressaisissez votre mot de passe"
              required
              disabled={isLoading}
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          {success && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-sm text-green-700">{success}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? "Création en cours..." : "Créer mon compte"}
          </button>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={isLoading}
            className="w-full bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>Continuer avec Google</span>
          </button>

          <div className="text-center">
            <span className="text-sm text-gray-600">Vous avez déjà un compte ? </span>
            <button
              type="button"
              onClick={() => navigate(AUTH_ENTRY_PATH)}
              className="text-sm text-purple-600 hover:text-purple-800 font-medium transition-colors"
            >
              Accéder à mon espace
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
