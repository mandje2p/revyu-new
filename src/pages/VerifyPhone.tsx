import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { maskPhoneNumber, normalizePhoneNumber, sendPhoneOtp, verifyPhoneOtp } from "../lib/phoneVerification";
import {
  AUTH_ALIAS_PATH,
  AUTH_CALLBACK_PATH,
  AUTH_ENTRY_PATH,
  LANDING_PATH,
  AUTH_FORGOT_PASSWORD_PATH,
  AUTH_LOGIN_PATH,
  AUTH_SIGNUP_PATH,
  DASHBOARD_PATH,
  ONBOARDING_PATH,
  VERIFY_PHONE_PATH,
  sanitizeInternalRedirectPath,
} from "../lib/routes";

/**
 * Page de vérification OTP du téléphone requise pour sécuriser l'accès aux écrans privés admin.
 *
 * La page supporte un préremplissage du téléphone via `location.state.prefilledPhone`
 * et peut déclencher automatiquement l'envoi OTP juste après le signup email.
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
  const locationState = (location.state as
    | {
        from?: { pathname?: string };
        prefilledPhone?: string;
        autoSendOtp?: boolean;
      }
    | null);
  const signupPrefilledPhone = React.useMemo(
    () => normalizePhoneNumber(locationState?.prefilledPhone ?? "") ?? null,
    [locationState?.prefilledPhone],
  );
  const shouldAutoSendOtp = Boolean(locationState?.autoSendOtp && signupPrefilledPhone);
  const autoSendAttemptedRef = React.useRef(false);
  const [phone, setPhone] = React.useState(signupPrefilledPhone ?? profile?.phone ?? "");
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);
  const [maskedPhone, setMaskedPhone] = React.useState<string | null>(profile?.phone ? maskPhoneNumber(profile.phone) : null);
  const [isSending, setIsSending] = React.useState(false);
  const [isVerifying, setIsVerifying] = React.useState(false);
  const [expiresAt, setExpiresAt] = React.useState<string | null>(null);
  const redirectPath = React.useMemo(
    () =>
      sanitizeInternalRedirectPath(locationState?.from?.pathname, {
        fallbackPath: DASHBOARD_PATH,
        blockedPaths: [
          LANDING_PATH,
          AUTH_ENTRY_PATH,
          AUTH_ALIAS_PATH,
          AUTH_CALLBACK_PATH,
          AUTH_LOGIN_PATH,
          AUTH_SIGNUP_PATH,
          AUTH_FORGOT_PASSWORD_PATH,
          VERIFY_PHONE_PATH,
          ONBOARDING_PATH,
        ],
      }),
    [locationState],
  );

  React.useEffect(() => {
    if (profile?.phone && !signupPrefilledPhone) {
      setPhone(profile.phone);
      setMaskedPhone(maskPhoneNumber(profile.phone));
    }
  }, [profile?.phone, signupPrefilledPhone]);

  React.useEffect(() => {
    if (!isPhoneVerified) return;
    if (isOnboardingComplete) {
      navigate(redirectPath, { replace: true });
      return;
    }
    navigate(ONBOARDING_PATH, { replace: true, state: { from: { pathname: redirectPath } } });
  }, [isOnboardingComplete, isPhoneVerified, navigate, redirectPath]);

  /**
   * Envoie un OTP SMS pour le numéro courant et rafraîchit le profil associé.
   *
   * @param {string} nextPhone Numéro potentiellement déjà normalisé à utiliser pour l'envoi.
   * @returns {Promise<void>}
   * @throws {never} Ne lève pas d'erreur ; les messages d'échec restent gérés dans le composant.
   * @example
   * await submitPhoneOtp("+33612345678");
   */
  const submitPhoneOtp = React.useCallback(
    async (nextPhone: string) => {
      setError(null);
      setSuccess(null);

      if (!session?.access_token) {
        setError("Session expirée. Reconnectez-vous pour vérifier votre numéro.");
        return;
      }

      const normalizedPhone = normalizePhoneNumber(nextPhone);
      if (!normalizedPhone) {
        setError("Le numéro de téléphone renseigné est invalide.");
        return;
      }

      setIsSending(true);
      try {
        const response = await sendPhoneOtp(session.access_token, { phone: normalizedPhone });
        setPhone(response.phone);
        setMaskedPhone(response.maskedPhone);
        setExpiresAt(response.expiresAt);
        setSuccess(`Code de confirmation envoyé par SMS au ${response.maskedPhone}.`);
        await refreshProfile();
      } catch (nextError) {
        setError(nextError instanceof Error ? nextError.message : "Impossible d'envoyer le code de confirmation pour le moment.");
      } finally {
        setIsSending(false);
      }
    },
    [refreshProfile, session?.access_token],
  );

  React.useEffect(() => {
    if (!shouldAutoSendOtp || !signupPrefilledPhone || isPhoneVerified) return;
    if (autoSendAttemptedRef.current || isSending || isVerifying) return;
    autoSendAttemptedRef.current = true;
    submitPhoneOtp(signupPrefilledPhone).catch(() => null);
  }, [isPhoneVerified, isSending, isVerifying, shouldAutoSendOtp, signupPrefilledPhone, submitPhoneOtp]);

  const handleSendCode = async (event: React.FormEvent) => {
    event.preventDefault();
    await submitPhoneOtp(phone);
  };

  const handleVerifyCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!session?.access_token) {
      setError("Session expirée. Reconnectez-vous pour vérifier votre numéro.");
      return;
    }

    if (!/^\d{6}$/.test(code.trim())) {
      setError("Le code de confirmation doit contenir 6 chiffres.");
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
      navigate(ONBOARDING_PATH, { replace: true, state: { from: { pathname: redirectPath } } });
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Impossible de vérifier le code de confirmation pour le moment.");
    } finally {
      setIsVerifying(false);
    }
  };

  if (isProfileLoading && !profile) {
    return (
      <div className="min-h-screen bg-[linear-gradient(180deg,#FFFFFF_0%,#DED7EE_100%)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#C4BAD9] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[#6b7280] text-[14px]">Préparation de votre espace sécurisé...</p>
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
          <h1 className="text-2xl font-semibold text-gray-900 mb-2">Sécurisez votre accès</h1>
          <p className="text-sm text-gray-600 leading-6">
            La vérification SMS est requise avant d'accéder à l'espace admin. Confirmez votre numéro pour recevoir un
            code, puis saisissez-le ci-dessous.
          </p>
          {expiresAt && (
            <p className="mt-3 text-xs text-gray-500">Code valable jusqu&apos;au {new Date(expiresAt).toLocaleTimeString("fr-FR")}.</p>
          )}
        </div>

        <form onSubmit={handleSendCode} className="space-y-4" noValidate>
          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-2">
              Téléphone à vérifier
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
            {success && (
              <p className="mt-2 text-sm text-green-700" role="status" aria-live="polite">
                {success}
              </p>
            )}
            {maskedPhone && <p className="mt-2 text-xs text-gray-500">Dernier envoi : {maskedPhone}</p>}
          </div>

          <button
            type="submit"
            disabled={isSending || isVerifying}
            className="w-full bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSending ? "Envoi en cours..." : "Recevoir le code par SMS"}
          </button>
        </form>

        <form onSubmit={handleVerifyCode} className="space-y-4 mt-8" noValidate>
          <div>
            <label htmlFor="otp" className="block text-sm font-medium text-gray-700 mb-2">
              Code reçu par SMS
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
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={isSending || isVerifying}
            className="w-full bg-[#2a2a2a] hover:bg-[#1a1a1a] text-[#C4BAD9] font-medium px-6 py-3 rounded-[12px] shadow-sm transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isVerifying ? "Vérification en cours..." : "Confirmer le code"}
          </button>
        </form>
      </div>
    </div>
  );
};
