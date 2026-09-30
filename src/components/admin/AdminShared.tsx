import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { LogInIcon } from "lucide-react";
import { Button, Modal, Tag } from "../nina";
import {
  ACCOUNT_STAGES,
  accountStageKey,
  type AccountStageKey,
  fetchAdminAccount,
  fetchAdminAccounts,
  formatAdminDate,
  formatEuros,
  startImpersonation,
  subscriptionBucket,
  SUBSCRIPTION_BUCKET_LABELS,
  type AdminAccount,
  type AdminAccountDetail,
  type SubscriptionBucket,
} from "../../lib/adminApi";

/** Charge la liste des comptes clients (hors comptes admin). */
export function useAdminAccounts(enabled = true) {
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const rows = await fetchAdminAccounts();
      setAccounts(rows.filter((row) => row.role !== "admin"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de charger les comptes");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) void reload();
  }, [enabled, reload]);

  return { accounts, isLoading, error, reload };
}

const BUCKET_TONES: Record<SubscriptionBucket, "sage" | "gold" | "tint" | "neutral"> = {
  active: "sage",
  trial: "gold",
  trial_expired: "tint",
  at_risk: "tint",
  canceled: "neutral",
  none: "neutral",
};

export const SubscriptionTag = ({ account }: { account: AdminAccount }) => {
  const bucket = subscriptionBucket(account);
  return <Tag tone={BUCKET_TONES[bucket]}>{SUBSCRIPTION_BUCKET_LABELS[bucket]}</Tag>;
};

const STAGE_TONES: Record<AccountStageKey, "tint" | "gold" | "sand" | "sage"> = {
  signup: "tint",
  onboarding: "gold",
  complete: "sand",
  live: "sage",
};

/** Étape du parcours (badge coloré + barre de progression en 4 pas). */
export const StageBadge = ({ account, withSteps = true }: { account: AdminAccount; withSteps?: boolean }) => {
  const key = accountStageKey(account);
  const index = ACCOUNT_STAGES.findIndex((stage) => stage.key === key);
  return (
    <div className="flex flex-col items-start gap-1.5">
      <Tag tone={STAGE_TONES[key]} className={key === "signup" ? "bg-nina-card" : undefined}>
        {ACCOUNT_STAGES[index].label}
      </Tag>
      {withSteps ? (
        <div className="flex gap-1" aria-label={`Étape ${index + 1} sur ${ACCOUNT_STAGES.length}`}>
          {ACCOUNT_STAGES.map((stage, i) => (
            <span key={stage.key} className={`h-1.5 w-6 rounded-full ${i <= index ? "bg-nina-bordeaux" : "bg-nina-track"}`} />
          ))}
        </div>
      ) : null}
    </div>
  );
};

export const accountDisplayName = (account: AdminAccount) =>
  account.full_name || account.display_name || account.email;

export const AccountAvatar = ({ account }: { account: AdminAccount }) => (
  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-nina-bordeaux text-[15px] font-bold text-nina-card">
    {accountDisplayName(account).trim().charAt(0).toUpperCase()}
  </span>
);

/** Bouton « Prendre la main » : ouvre le compte du client dans l'app. */
export const ImpersonateButton = ({ account, size = "md" }: { account: AdminAccount; size?: "md" | "sm" }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button
        size={size}
        disabled={isLoading}
        onClick={async (event) => {
          event.stopPropagation();
          if (!window.confirm(`Prendre la main sur le compte ${account.email} ? Vous verrez l'application exactement comme ce client.`)) return;
          setIsLoading(true);
          setError(null);
          try {
            await startImpersonation(account.id);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Échec");
            setIsLoading(false);
          }
        }}
      >
        <LogInIcon className="h-4 w-4" strokeWidth={2.5} />
        {isLoading ? "Connexion…" : "Prendre la main"}
      </Button>
      {error ? <span className="text-[12px] font-semibold text-nina-bordeaux">{error}</span> : null}
    </span>
  );
};

const InfoRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex items-start justify-between gap-4 py-1.5 text-[14px]">
    <span className="shrink-0 text-nina-muted">{label}</span>
    <span className="min-w-0 break-words text-right font-bold">{value || "—"}</span>
  </div>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="rounded-[20px] bg-nina-field px-4 py-3">
    <div className="mb-1 text-[12px] font-extrabold uppercase tracking-[0.08em] text-nina-bordeaux">{title}</div>
    {children}
  </div>
);

/** Fiche détaillée d'un compte client (infos, établissement, abonnement, activité). */
export const AdminAccountModal = ({ accountId, onClose }: { accountId: string | null; onClose: () => void }) => {
  const [detail, setDetail] = useState<AdminAccountDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accountId) return;
    let cancelled = false;
    setDetail(null);
    setError(null);
    fetchAdminAccount(accountId)
      .then((next) => !cancelled && setDetail(next))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : "Erreur"));
    return () => {
      cancelled = true;
    };
  }, [accountId]);

  const account = detail?.account;
  const business = (detail?.business ?? {}) as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);

  return (
    <Modal
      open={Boolean(accountId)}
      onClose={onClose}
      title={account ? accountDisplayName(account) : "Compte client"}
      description={account?.email}
      className="max-w-[680px]"
    >
      {error ? <p className="rounded-[20px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">{error}</p> : null}
      {!account && !error ? <p className="text-[14px] text-nina-muted">Chargement…</p> : null}
      {account ? (
        <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
          <div className="flex flex-wrap items-center gap-2">
            <SubscriptionTag account={account} />
            <StageBadge account={account} withSteps={false} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Section title="Client">
              <InfoRow label="Nom" value={account.full_name || account.display_name} />
              <InfoRow label="Téléphone" value={account.phone} />
              <InfoRow label="Inscription" value={formatAdminDate(account.created_at)} />
              <InfoRow label="E-mail confirmé" value={account.email_verified_at ? formatAdminDate(account.email_verified_at) : "Non"} />
              <InfoRow label="Onboarding" value={account.onboarding_completed_at ? formatAdminDate(account.onboarding_completed_at) : "Non terminé"} />
              <InfoRow label="Dernière connexion" value={formatAdminDate(account.last_login_at, true)} />
            </Section>
            <Section title="Établissement">
              <InfoRow label="Nom" value={text(business.name) ?? account.org_name} />
              <InfoRow label="Adresse" value={text(business.address)} />
              <InfoRow label="Téléphone" value={text(business.phone)} />
              <InfoRow label="Google Place ID" value={text(business.placeId)} />
              <InfoRow label="Jeux" value={detail?.games.map((game) => game.name || "Sans nom").join(", ")} />
            </Section>
            <Section title="Abonnement">
              <InfoRow label="Formule" value={account.plan_name} />
              <InfoRow label="Statut Stripe" value={account.subscription_status} />
              <InfoRow
                label="Montant"
                value={
                  account.amount_cents != null
                    ? `${formatEuros(account.amount_cents, account.currency ?? "eur")} / ${account.billing_interval === "year" ? "an" : "mois"}`
                    : null
                }
              />
              <InfoRow
                label={account.subscription_status === "trialing" ? "Fin de l'essai" : "Fin de période"}
                value={formatAdminDate(account.current_period_end)}
              />
              <InfoRow label="Résiliation prévue" value={account.cancel_at_period_end ? "Oui" : "Non"} />
              <InfoRow label="Client Stripe" value={account.stripe_customer_id} />
            </Section>
            <Section title="Activité">
              <InfoRow label="Joueurs" value={String(account.players_count ?? 0)} />
              <InfoRow label="Parties jouées" value={String(account.spins_count ?? 0)} />
              <InfoRow label="Gains distribués" value={String(account.wins_count ?? 0)} />
              <InfoRow label="Gains récupérés" value={String(account.redeemed_count ?? 0)} />
              <InfoRow label="Dernière partie" value={formatAdminDate(account.last_spin_at, true)} />
            </Section>
          </div>
        </div>
      ) : null}
      {account ? (
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Fermer
          </Button>
          <ImpersonateButton account={account} />
        </div>
      ) : null}
    </Modal>
  );
};
