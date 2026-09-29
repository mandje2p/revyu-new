import { useEffect } from "react";
import { ArrowLeftIcon } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { hasAdminReturnToken, stopImpersonation } from "../../lib/adminApi";

/**
 * Barre fixe en haut de la fenêtre pendant une prise en main : le reste de l'écran est
 * exactement celui du client, et le bouton ramène le super admin sur son propre compte.
 */
export const ImpersonationBar = (): JSX.Element | null => {
  const { user } = useAuth();
  const impersonatedBy = user?.impersonatedBy ?? null;

  useEffect(() => {
    const root = document.documentElement;
    if (impersonatedBy) root.classList.add("is-impersonating");
    else root.classList.remove("is-impersonating");
    return () => root.classList.remove("is-impersonating");
  }, [impersonatedBy]);

  if (!impersonatedBy) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[300] flex h-11 items-center justify-between gap-3 bg-nina-ink px-4 font-figtree text-[13px] text-nina-card"
    >
      <span className="min-w-0 truncate">
        Connecté en tant que <span className="font-bold">{user?.email}</span>
      </span>
      <button
        type="button"
        onClick={() => (hasAdminReturnToken() ? stopImpersonation() : window.location.assign("/login"))}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-nina-card px-3.5 text-[13px] font-bold text-nina-bordeaux hover:bg-white"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" strokeWidth={2.75} />
        Revenir à mon compte
      </button>
    </div>
  );
};
