import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { maskPhoneNumber, normalizePhoneNumber, sendPhoneOtp, verifyPhoneOtp } from "../lib/phoneVerification";

/**
 * Sécurise la redirection post-vérification en n'autorisant qu'un chemin local interne.
 *
 * @param {unknown} locationState État de navigation provenant de React Router.
 * @returns {string} Chemin interne sûr, ou `/` en fallback.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const redirectPath = getSafeRedirectPath(location.state);
 */
function getSafeRedirectPath(locationState: unknown): string {
  const candidate = (locationState as { from?: { pathname?: string } } | null)?.from?.pathname;
  if (typeof candidate !== "string") return "/";
  if (!candidate.startsWith("/")) return "/";
  if (candidate.startsWith("//")) return "/";
  if (candidate.includes("://")) return "/";
  if (candidate.includes("\\") || candidate.includes("\n") || candidate.includes("\r")) return "/";
  if (candidate === "/verify-phone") return "/";
  if (candidate === "/onboarding") return "/";
  return candidate;
}

/**
 * Page de vérification OTP du téléphone requise avant l'accès aux écrans privés admin.
 *
 * @returns {JSX.Element} Écran desktop de saisie numéro + code SMS.
 * @throws {never} Ne lève pas d'erreur ; les erreurs métier sont affichées dans l'interface.
 * @example
 * <VerifyPhone />
 */
export const VerifyPhone = (): JSX.Element => {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile, session, isProfileLoading, isPhoneVerified, isOnboardingComplete, refreshProfile } = useAuth();
  const [phone, setPhone] = React.useState(profile?.phone ?? "");
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [maskedPhone, setMaskedPhone] = React.useState<string | null>(profile?.phone ? maskPhoneNumber(profile.phone) : null);
  const [isSending, setIsSending] = React.useState(false);
  const [isVerifying, setIsVerifying] = React.useState(false);
  const [expiresAt, setExpiresAt] = React.useState<string | null>(null);
  const redirectPath = React.useMemo(() => getSafeRedirectPath(location.state), [location.state]);

  React.useEffect(() => {
    if (profile?.phone) {
      setPhone(profile.phone);
      setMaskedPhone(maskPhoneNumber(profile.phone));
    }
  }, [profile?.phone]);

  React.useEffect(() => {
    if (!isPhoneVerified) return;
    if (isOnboardingComplete) {
      navigate(redirectPath, { replace: true });
      return;
    }
    navigate("/onboarding", { replace: true, state: { from: { pathname: redirectPath } } });
  }, [isOnboardingComplete, isPhoneVerified, navigate, redirectPath]);

  const handleSendCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!session?.access_token) {
      setError("Session expirée. Reconnecte-toi pour vérifier ton téléphone.");
      return;
    }

    const normalizedPhone = normalizePhoneNumber(phone);
    if (!normalizedPhone) {
      setError("Le numéro de téléphone est invalide");
      return;
    }

    setIsSending(true);
    try {
      const response = await sendPhoneOtp(session.access_token, { phone: normalizedPhone });
      setPhone(response.phone);
      setMaskedPhone(response.maskedPhone);
      setExpiresAt(response.expiresAt);
      setSuccess(`Code envoyé par SMS au ${response.maskedPhone}.`);
      await refreshProfile();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Impossible d'envoyer le code OTP.");
    } finally {
      setIsSending(false);
    }
  };

  const handleVerifyCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!session?.access_token) {
      setError("Session expirée. Reconnecte-toi pour vérifier ton téléphone.");
      return;
    }

    if (!/^\d{6}$/.test(code.trim())) {
      setError("Le code OTP doit contenir 6 chiffres.");
      return;
    }

    setIsVerifying(true);
    try {
      await verifyPhoneOtp(session.access_token, {
        code: code.trim(),
        phone: normalizePhoneNumber(phone) ?? undefined,
      });
      const nextProfile = await refreshProfile();
      if (nextProfile?.onboarding_completed_at) {
        navigate(redirectPath, { replace: true });
        return;
      }
      navigate("/onboarding", { replace: true, state: { from: { pathname: redirectPath } } });
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Impossible de vérifier le code OTP.");
    } finally {
      setIsVerifying(false);
    }
  };

  if (isProfileLoading && !profile) {
    return (
      <div className="min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#C4BAD9] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[#6b7280] text-[14px]">Chargement...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden p-10">
        <div className="flex justify-center mb-8">
          <img src="/revyulogo.png" alt="Revyu Logo" className="h-12 w-auto object-contain" />
        </div>

        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-gray-900 mb-2">Vérification du téléphone</h1>
          <p className="text-sm text-gray-600 leading-6">
            La vérification SMS est obligatoire avant d'accéder à l'espace admin. Renseigne ton numéro puis saisis le
            code reçu par SMS.
          </p>
          {expiresAt && (
            <p className="mt-3 text-xs text-gray-500">Code valable jusqu&apos;au {new Date(expiresAt).toLocaleTimeString("fr-FR")}.</p>
          )}
        </div>

        <form onSubmit={handleSendCode} className="space-y-4" noValidate>
          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-2">
              Téléphone
            </label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200"
              placeholder="+33 6 12 34 56 78"
              autoComplete="tel"
              disabled={isSending || isVerifying}
            />
          </div>

          <button
            type="submit"
            disabled={isSending || isVerifying}
            className="w-full bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSending ? "Envoi..." : "Envoyer le code"}
          </button>
        </form>

        <form onSubmit={handleVerifyCode} className="space-y-4 mt-8" noValidate>
          <div>
            <label htmlFor="otp" className="block text-sm font-medium text-gray-700 mb-2">
              Code OTP
            </label>
            <input
              id="otp"
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D+/g, "").slice(0, 6))}
              className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-200 tracking-[0.35em]"
              placeholder="123456"
              disabled={isSending || isVerifying}
            />
            {maskedPhone && <p className="mt-2 text-xs text-gray-500">Dernier envoi : {maskedPhone}</p>}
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
            disabled={isSending || isVerifying}
            className="w-full bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isVerifying ? "Vérification..." : "Valider le code"}
          </button>
        </form>
      </div>
    </div>
  );
};
