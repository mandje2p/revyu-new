import { useCallback, useEffect, useState } from "react";
import { LogInIcon, MailIcon } from "lucide-react";
import { Button, Tag } from "../nina";
import { useToast } from "../Toast";
import {
  ACCOUNT_STAGES,
  accountStageKey,
  type AccountStageKey,
  fetchAdminAccounts,
  formatAdminDate,
  sendAccountReminder,
  startImpersonation,
  subscriptionBucket,
  SUBSCRIPTION_BUCKET_LABELS,
  type AdminAccount,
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

const BUCKET_TONES: Record<SubscriptionBucket, "sage" | "gold" | "tint" | "neutral" | "danger"> = {
  active: "sage",
  test: "gold",
  test_expired: "danger",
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
  payment: "tint",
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



/** Bouton « Relancer » : e-mail au client qui n'a pas atteint l'étape 4 (fin d'inscription ou lancement du jeu). */
export const ReminderButton = ({
  account,
  size = "md",
  onSent,
}: {
  account: AdminAccount;
  size?: "md" | "sm";
  onSent?: (sentAt: string) => void;
}) => {
  const { pushToast } = useToast();
  const [isSending, setIsSending] = useState(false);
  const [sentAt, setSentAt] = useState<string | null>(account.last_reminder_at);
  const stage = accountStageKey(account);
  if (stage === "live") return null;
  const kindLabel =
    stage === "payment"
      ? "l'inviter à finaliser son abonnement"
      : account.onboarding_completed_at
        ? "l'inviter à lancer son jeu"
        : "l'inviter à finir son inscription";
  return (
    <Button
      variant="secondary"
      size={size}
      disabled={isSending}
      title={`Relancer par e-mail pour ${kindLabel}${sentAt ? ` · dernière relance le ${formatAdminDate(sentAt, true)}` : ""}`}
      aria-label={`Relancer ${account.email} par e-mail`}
      className={size === "sm" ? "w-9 px-0" : undefined}
      onClick={async (event) => {
        event.stopPropagation();
        if (!window.confirm(`Envoyer un e-mail à ${account.email} pour ${kindLabel} ?`)) return;
        setIsSending(true);
        try {
          const result = await sendAccountReminder(account.id);
          setSentAt(result.sentAt);
          onSent?.(result.sentAt);
          pushToast({ tone: "success", message: `Relance envoyée à ${account.email}.` });
        } catch (error) {
          pushToast({ tone: "error", message: error instanceof Error ? error.message : "Échec de la relance" });
        } finally {
          setIsSending(false);
        }
      }}
    >
      <MailIcon className="h-4 w-4" strokeWidth={2.5} />
      {size === "sm" ? null : isSending ? "Envoi…" : "Relancer"}
    </Button>
  );
};
