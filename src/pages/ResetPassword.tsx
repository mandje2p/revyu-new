import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AuthCard, authPrimaryButtonClass } from "../components/auth/AuthCard";
import { useAuth } from "../hooks/useAuth";
import { AUTH_ENTRY_PATH, DASHBOARD_PATH } from "../lib/routes";

/** Page `/auth/reset-password?token=` : choix d'un nouveau mot de passe depuis le lien reçu par e-mail. */
export const ResetPassword = (): JSX.Element => {
  const [params] = useSearchParams();
  const token = params.get("token")?.trim() ?? "";
  const navigate = useNavigate();
  const { resetPassword } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (!token) {
    return (
      <AuthCard title="Lien invalide">
        <p>Ce lien de réinitialisation est incomplet. Refaites une demande depuis « Mot de passe oublié ».</p>
        <a href={AUTH_ENTRY_PATH} className={authPrimaryButtonClass} style={{ backgroundColor: "#791F1D" }}>
          Retour à la connexion
        </a>
      </AuthCard>
    );
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Le mot de passe doit contenir au moins 8 caractères.");
    if (password !== confirm) return setError("Les deux mots de passe ne correspondent pas.");
    setIsSaving(true);
    try {
      await resetPassword(token, password);
      navigate(DASHBOARD_PATH, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de modifier le mot de passe.");
    } finally {
      setIsSaving(false);
    }
  };

  const inputClass = "w-full rounded-[12px] border-2 px-3 py-3 text-[14px] text-black";
  return (
    <AuthCard title="Nouveau mot de passe">
      <form onSubmit={handleSubmit} className="space-y-3 text-left">
        <label className="block text-[13px]">
          Nouveau mot de passe
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
            style={{ borderColor: "#791F1D", backgroundColor: "#FFFFFF" }}
            data-testid="reset-password"
          />
        </label>
        <label className="block text-[13px]">
          Confirmer le mot de passe
          <input
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={inputClass}
            style={{ borderColor: "#791F1D", backgroundColor: "#FFFFFF" }}
            data-testid="reset-password-confirm"
          />
        </label>
        {error ? <p className="text-[13px]" style={{ color: "#791F1D" }}>{error}</p> : null}
        <button type="submit" disabled={isSaving} className={authPrimaryButtonClass} style={{ backgroundColor: "#791F1D" }}>
          {isSaving ? "Enregistrement…" : "Enregistrer le mot de passe"}
        </button>
      </form>
    </AuthCard>
  );
};
