import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { AuthCard, authPrimaryButtonClass, authSecondaryButtonClass } from "../components/auth/AuthCard";
import { useAuth } from "../hooks/useAuth";
import { AUTH_ENTRY_PATH, ONBOARDING_PATH } from "../lib/routes";

/**
 * Page `/verify-email` :
 * - avec `?token=` (lien de l'e-mail) : confirme l'adresse puis ouvre l'onboarding ;
 * - sans token : « Vérifiez votre boîte mail » avec renvoi du lien, tant que l'adresse n'est pas confirmée.
 */
export const VerifyEmail = (): JSX.Element => {
  const [params] = useSearchParams();
  const token = params.get("token")?.trim() ?? "";
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoading, isEmailVerified, verifyEmail, resendVerification, reloadUser, logout } = useAuth();
  const [status, setStatus] = useState<"idle" | "verifying" | "error">(token ? "verifying" : "idle");
  const [message, setMessage] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const startedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!token || startedRef.current === token) return;
    startedRef.current = token;
    setStatus("verifying");
    verifyEmail(token)
      .then(() => navigate(ONBOARDING_PATH, { replace: true }))
      .catch((error: unknown) => {
        setStatus("error");
        setMessage(error instanceof Error ? error.message : "Ce lien de confirmation est invalide ou a expiré.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (!token && !isLoading && !isAuthenticated) return <Navigate to={AUTH_ENTRY_PATH} replace />;
  // Déjà confirmé (ou lien recliqué après confirmation) : on continue vers l'application.
  if (!isLoading && isAuthenticated && isEmailVerified && (!token || status === "error")) {
    return <Navigate to={ONBOARDING_PATH} replace />;
  }

  if (status === "verifying" || (isLoading && !token)) {
    return (
      <AuthCard title="Confirmation en cours…">
        <p>Nous vérifions votre adresse e-mail.</p>
      </AuthCard>
    );
  }

  const handleResend = async () => {
    setIsSending(true);
    setMessage(null);
    try {
      await resendVerification();
      setMessage("E-mail renvoyé. Pensez à regarder dans vos spams.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Impossible d'envoyer l'e-mail pour le moment.");
    } finally {
      setIsSending(false);
    }
  };

  const handleCheck = async () => {
    setMessage(null);
    try {
      await reloadUser();
    } catch {
      setMessage("Impossible de vérifier pour le moment, réessayez.");
    }
  };

  return (
    <AuthCard title={status === "error" ? "Lien invalide ou expiré" : "Vérifiez votre boîte mail"}>
      {status === "error" ? (
        <p>{message}</p>
      ) : (
        <p>
          Nous avons envoyé un lien de confirmation à <strong>{user?.email}</strong>. Cliquez dessus pour accéder à la
          configuration de votre établissement.
        </p>
      )}

      {isAuthenticated ? (
        <>
          <button
            type="button"
            onClick={handleResend}
            disabled={isSending}
            className={authPrimaryButtonClass}
            style={{ backgroundColor: "#791F1D" }}
            data-testid="resend-verification"
          >
            {isSending ? "Envoi…" : "Renvoyer l'e-mail"}
          </button>
          {status !== "error" ? (
            <button type="button" onClick={handleCheck} className={authSecondaryButtonClass} style={{ borderColor: "#791F1D", color: "#791F1D" }}>
              J'ai confirmé mon adresse
            </button>
          ) : null}
          {status !== "error" && message ? <p data-testid="verify-message">{message}</p> : null}
          {status === "error" && message && message.startsWith("E-mail renvoyé") ? <p>{message}</p> : null}
          <button type="button" onClick={() => logout()} className="text-[13px] underline">
            Se déconnecter
          </button>
        </>
      ) : (
        <a href={AUTH_ENTRY_PATH} className={authPrimaryButtonClass} style={{ backgroundColor: "#791F1D" }}>
          Se connecter
        </a>
      )}
    </AuthCard>
  );
};
