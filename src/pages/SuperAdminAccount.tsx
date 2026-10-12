import { useCallback, useEffect, useState } from "react";
import type React from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { ArrowLeftIcon, CheckIcon, Gamepad2Icon, PencilIcon, TrashIcon } from "lucide-react";
import { Button, Card, CardTitle, EmptyState, Input, KpiCard, Modal, NinaPage, PageHeader, Select, Tag } from "../components/nina";
import { AccountAvatar, ImpersonateButton, ReminderButton, StageBadge, SubscriptionTag, accountDisplayName } from "../components/admin/AdminShared";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../components/Toast";
import { isSuperAdminUser } from "../lib/superAdmin";
import { API_BASE_URL } from "../lib/apiClient";
import { DASHBOARD_PATH, SUPER_ADMIN_USERS_PATH } from "../lib/routes";
import {
  ACCOUNT_STAGES,
  accountStageKey,
  fetchAdminAccount,
  formatAdminDate,
  formatEuros,
  subscriptionBucket,
  type AdminAccountDetail,
} from "../lib/adminApi";

/** Ligne libellé / valeur des sections de la fiche. */
const InfoRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex items-start justify-between gap-4 rounded-full bg-nina-field px-4 py-2.5 text-[14px]">
    <span className="shrink-0 font-semibold text-nina-muted">{label}</span>
    <span className="min-w-0 break-words text-right font-bold">{value || "—"}</span>
  </div>
);

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);

/** Fiche client du super admin (`/super-admin/users/:id`) : parcours, infos, établissement, abonnement, activité. */
export function SuperAdminAccount(): JSX.Element {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { user, session } = useAuth();
  const { pushToast } = useToast();
  const allowed = isSuperAdminUser(user);
  const reveal = useStaggeredReveal();
  const [detail, setDetail] = useState<AdminAccountDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showEditSubscription, setShowEditSubscription] = useState(false);
  const [isUpdatingSubscription, setIsUpdatingSubscription] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [subscriptionForm, setSubscriptionForm] = useState({
    planName: "Starter",
    subscriptionStatus: "inactive",
    amountCents: null as number | null,
    billingInterval: "month",
    testDays: "14",
  });

  useEffect(() => {
    if (!allowed || !id) return;
    let cancelled = false;
    setDetail(null);
    setError(null);
    fetchAdminAccount(id)
      .then((next) => {
        if (!cancelled) {
          setDetail(next);
          // Initialiser le formulaire avec les données actuelles
          setSubscriptionForm({
            planName: next.account.plan_name ?? "Starter",
            testDays: "14",
            subscriptionStatus: next.account.subscription_status ?? "inactive",
            amountCents: next.account.amount_cents ?? null,
            billingInterval: next.account.billing_interval ?? "month",
          });
        }
      })
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : "Impossible de charger ce compte"));
    return () => {
      cancelled = true;
    };
  }, [allowed, id]);

  const handleUpdateSubscription = useCallback(async () => {
    if (!detail?.account.id || !session?.access_token) return;
    setIsUpdatingSubscription(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/accounts/${detail.account.id}/subscription`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ ...subscriptionForm, testDays: Number(subscriptionForm.testDays) }),
      });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error ?? "Erreur lors de la mise à jour");
      }
      pushToast({ message: "Abonnement mis à jour", tone: "success" });
      setShowEditSubscription(false);
      // Recharger les données
      if (detail.account.id) {
        const updated = await fetchAdminAccount(detail.account.id);
        setDetail(updated);
      }
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : "Erreur", tone: "error" });
    } finally {
      setIsUpdatingSubscription(false);
    }
  }, [detail, subscriptionForm, pushToast, session]);

  const handleDeleteAccount = useCallback(async () => {
    if (!detail?.account.id || !session?.access_token) return;
    setIsDeletingAccount(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/accounts/${detail.account.id}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        throw new Error(data.error ?? "Erreur lors de la suppression");
      }
      pushToast({ message: "Compte supprimé", tone: "success" });
      setShowDeleteModal(false);
      navigate(SUPER_ADMIN_USERS_PATH, { replace: true });
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : "Erreur", tone: "error" });
    } finally {
      setIsDeletingAccount(false);
    }
  }, [detail, session, pushToast, navigate]);

  if (!allowed) return <Navigate to={DASHBOARD_PATH} replace />;

  const backLink = (
    <Link to={SUPER_ADMIN_USERS_PATH} className="mb-4 inline-flex items-center gap-2 text-[14px] font-bold text-nina-bordeaux hover:text-nina-bordeaux-ink">
      <ArrowLeftIcon className="h-4 w-4" strokeWidth={2.75} />
      Tous les clients
    </Link>
  );

  if (error || !detail) {
    return (
      <NinaPage>
        {backLink}
        {error ? (
          <Card>
            <EmptyState title="Compte introuvable" description={error} />
          </Card>
        ) : (
          <p className="py-10 text-center text-[14px] text-nina-muted">Chargement du compte…</p>
        )}
      </NinaPage>
    );
  }

  const { account, games } = detail;
  const bucket = subscriptionBucket(account);
  const isTest = bucket === "test" || bucket === "test_expired";
  const isTrial = bucket === "trial" || bucket === "trial_expired";
  const isTestForm = subscriptionForm.planName === "Test";
  const testDaysValue = Math.round(Number(subscriptionForm.testDays));
  const isTestDaysValid = Number.isFinite(testDaysValue) && testDaysValue >= 1 && testDaysValue <= 365;
  const business = (detail.business ?? {}) as Record<string, unknown>;
  const currentStage = ACCOUNT_STAGES.findIndex((stage) => stage.key === accountStageKey(account));
  // Jalons du parcours, avec la date à laquelle chacun a été franchi.
  const milestones = [
    { label: "Compte créé", date: account.created_at, todo: "—" },
    { label: "E-mail confirmé", date: account.email_verified_at, todo: "En attente du clic sur le lien de confirmation." },
    { label: "Onboarding terminé", date: account.onboarding_completed_at, todo: "Configuration de l'établissement pas encore terminée." },
    {
      label: "Jeu actif",
      date: Number(account.spins_count ?? 0) > 0 ? account.last_spin_at : null,
      todo: "Aucune partie jouée par un client pour l'instant.",
      prefix: "Dernière partie : ",
    },
  ];

  return (
    <NinaPage>
      {backLink}
      <PageHeader
        {...reveal()}
        title={
          <span className="flex items-center gap-4">
            <AccountAvatar account={account} />
            <span className="min-w-0 break-words">{accountDisplayName(account)}</span>
          </span>
        }
        description={account.email}
        tags={
          <div className="flex flex-wrap items-center gap-2">
            <StageBadge account={account} withSteps={false} />
            <SubscriptionTag account={account} />
          </div>
        }
        actions={
          <div className="flex gap-2">
            <ReminderButton account={account} />
            <ImpersonateButton account={account} />
            <button
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-nina-bordeaux px-3 py-1 text-[13px] font-bold text-nina-card hover:bg-nina-bordeaux-ink"
            >
              <TrashIcon className="h-4 w-4" strokeWidth={2.5} />
              Supprimer
            </button>
          </div>
        }
      />

      {/* Parcours : les 4 étapes, avec la date de chacune. */}
      <Card {...reveal("mb-4")}>
        <CardTitle aside={<Tag tone="neutral">Étape {currentStage + 1} / {ACCOUNT_STAGES.length}</Tag>}>Parcours</CardTitle>
        <ol className="grid list-none gap-3 p-0 md:grid-cols-4">
          {milestones.map((step, index) => {
            const done = index <= currentStage;
            const isCurrent = index === currentStage;
            return (
              <li
                key={step.label}
                className={`rounded-[22px] p-4 ${isCurrent ? "bg-nina-bordeaux text-nina-card" : done ? "bg-nina-field" : "bg-nina-bg/60 text-nina-muted"}`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-bold ${
                      isCurrent ? "bg-nina-card text-nina-bordeaux" : done ? "bg-nina-bordeaux text-nina-card" : "bg-nina-track text-nina-muted"
                    }`}
                  >
                    {done ? <CheckIcon className="h-4 w-4" strokeWidth={3} /> : index + 1}
                  </span>
                  <span className="text-[14px] font-bold">{step.label}</span>
                </div>
                <div className={`mt-2 text-[13px] ${isCurrent ? "text-nina-tint" : "text-nina-muted"}`}>
                  {done ? `${step.prefix ?? ""}${formatAdminDate(step.date, true)}` : step.todo}
                </div>
              </li>
            );
          })}
        </ol>
      </Card>

      <div {...reveal("mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4")}>
        <KpiCard label="Joueurs" value={account.players_count ?? 0} />
        <KpiCard label="Parties jouées" value={account.spins_count ?? 0} hint={`Dernière : ${formatAdminDate(account.last_spin_at, true)}`} />
        <KpiCard label="Gains distribués" value={account.wins_count ?? 0} />
        <KpiCard label="Gains récupérés" value={account.redeemed_count ?? 0} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card {...reveal()}>
          <CardTitle>Client</CardTitle>
          <div className="space-y-2">
            <InfoRow label="Nom" value={account.full_name || account.display_name} />
            <InfoRow label="E-mail" value={account.email} />
            <InfoRow label="Téléphone" value={account.phone} />
            <InfoRow label="Inscription" value={formatAdminDate(account.created_at, true)} />
            <InfoRow label="E-mail confirmé" value={account.email_verified_at ? formatAdminDate(account.email_verified_at, true) : "Non"} />
            <InfoRow label="Onboarding" value={account.onboarding_completed_at ? formatAdminDate(account.onboarding_completed_at, true) : "Non terminé"} />
            <InfoRow label="Dernière connexion" value={formatAdminDate(account.last_login_at, true)} />
          </div>
        </Card>

        <Card {...reveal()}>
          <CardTitle>Établissement</CardTitle>
          <div className="space-y-2">
            <InfoRow label="Nom" value={text(business.name) ?? account.org_name} />
            <InfoRow label="Adresse" value={text(business.address)} />
            <InfoRow label="Téléphone" value={text(business.phone)} />
            <InfoRow label="Google Place ID" value={text(business.placeId)} />
          </div>
        </Card>

        <Card {...reveal()}>
          <CardTitle
            aside={
              <button
                onClick={() => {
                  setSubscriptionForm({
                    planName: account.plan_name ?? "Starter",
                    testDays: "14",
                    subscriptionStatus: account.subscription_status ?? "inactive",
                    amountCents: account.amount_cents ?? null,
                    billingInterval: account.billing_interval ?? "month",
                  });
                  setShowEditSubscription(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-nina-bordeaux px-3 py-1 text-[13px] font-bold text-nina-card hover:bg-nina-bordeaux-ink"
              >
                <PencilIcon className="h-3.5 w-3.5" strokeWidth={2.5} />
                Modifier
              </button>
            }
          >
            Abonnement
          </CardTitle>
          <div className="space-y-2">
            <InfoRow
              label="Formule"
              value={isTest ? "Test" : isTrial ? `Essai ${account.plan_name ?? "Starter"}` : account.plan_name}
            />
            <InfoRow label="Statut" value={<SubscriptionTag account={account} />} />
            <InfoRow
              label="Montant"
              value={
                isTest
                  ? "Gratuit pendant le test"
                  : account.amount_cents == null
                  ? null
                  : isTrial
                    ? account.amount_cents > 0
                      ? `0 pendant l'essai, puis ${formatEuros(account.amount_cents, account.currency ?? "aed")} / ${account.billing_interval === "year" ? "an" : "mois"}`
                      : "0 pendant l'essai"
                    : `${formatEuros(account.amount_cents, account.currency ?? "aed")} / ${account.billing_interval === "year" ? "an" : "mois"}`
              }
            />
            <InfoRow label={isTest ? "Fin du test" : isTrial ? "Fin de l'essai" : "Fin de période"} value={formatAdminDate(account.current_period_end)} />
            <InfoRow label="Résiliation prévue" value={account.cancel_at_period_end ? "Oui" : "Non"} />
            <InfoRow label="Dernière facture" value={account.latest_invoice_status} />
            <InfoRow label="Client Stripe" value={account.stripe_customer_id} />
          </div>
        </Card>

        <Card {...reveal()}>
          <CardTitle aside={<Tag tone="neutral">{games.length}</Tag>}>Jeux</CardTitle>
          {games.length === 0 ? (
            <EmptyState icon={<Gamepad2Icon className="h-5 w-5" strokeWidth={2.5} />} title="Aucun jeu" description="Le client n'a pas encore de jeu." />
          ) : (
            <ul className="m-0 list-none space-y-2 p-0">
              {games.map((game) => (
                <li key={game.id} className="flex items-center justify-between gap-3 rounded-full bg-nina-field px-4 py-2.5 text-[14px]">
                  <span className="min-w-0 truncate font-bold">{game.name || "Sans nom"}</span>
                  <span className="flex shrink-0 items-center gap-2 text-[13px] text-nina-muted">
                    Créé le {formatAdminDate(game.created_at)}
                    <Tag tone={game.is_active ? "sage" : "neutral"}>{game.is_active ? "Actif" : "Inactif"}</Tag>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Modal
        open={showEditSubscription}
        onClose={() => setShowEditSubscription(false)}
        title="Modifier l'abonnement"
        footer={
          <div className="flex gap-2 justify-end">
            <Button onClick={() => setShowEditSubscription(false)} variant="secondary" disabled={isUpdatingSubscription}>
              Annuler
            </Button>
            <Button onClick={handleUpdateSubscription} disabled={isUpdatingSubscription || (isTestForm && !isTestDaysValid)}>
              {isUpdatingSubscription ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        }
      >
          <div className="space-y-4">
            <div>
              <label className="block text-[14px] font-semibold text-nina-brown mb-1.5">Formule</label>
              <Select
                value={subscriptionForm.planName}
                onChange={(e) => setSubscriptionForm({ ...subscriptionForm, planName: e.target.value })}
              >
                <option value="Essai">Essai (7 jours)</option>
                <option value="Starter">Starter</option>
                <option value="Pro">Pro</option>
                <option value="Test">Test (essai de l'app, durée au choix)</option>
              </Select>
            </div>

            {isTestForm ? (
              <div>
                <label className="block text-[14px] font-semibold text-nina-brown mb-1.5">Durée du test (jours)</label>
                <Input
                  type="number"
                  min={1}
                  max={365}
                  value={subscriptionForm.testDays}
                  onChange={(e) => setSubscriptionForm({ ...subscriptionForm, testDays: e.target.value })}
                />
                <p className="mt-1 text-[12px] text-nina-muted">
                  {isTestDaysValid
                    ? `Accès complet jusqu'au ${formatAdminDate(new Date(Date.now() + testDaysValue * 86_400_000).toISOString(), true)}, sans carte bancaire. Ensuite l'app se bloque et invite le client à payer.`
                    : "Entre 1 et 365 jours."}
                </p>
              </div>
            ) : null}

            {isTestForm ? null : (
              <>
            <div>
              <label className="block text-[14px] font-semibold text-nina-brown mb-1.5">Statut</label>
              <Select
                value={subscriptionForm.subscriptionStatus}
                onChange={(e) => setSubscriptionForm({ ...subscriptionForm, subscriptionStatus: e.target.value })}
              >
                <option value="trialing">Essai (trialing)</option>
                <option value="active">Actif</option>
                <option value="inactive">Inactif</option>
                <option value="canceled">Résilié</option>
              </Select>
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-nina-brown mb-1.5">Montant (AED, en fils)</label>
              <Input
                type="number"
                value={subscriptionForm.amountCents ?? ""}
                onChange={(e) => setSubscriptionForm({ ...subscriptionForm, amountCents: e.target.value ? Number(e.target.value) : null })}
                placeholder="Ex: 49900 pour 499 AED"
              />
              <p className="mt-1 text-[12px] text-nina-muted">Laisser vide pour pas de montant</p>
            </div>

            <div>
              <label className="block text-[14px] font-semibold text-nina-brown mb-1.5">Intervalle</label>
              <Select
                value={subscriptionForm.billingInterval}
                onChange={(e) => setSubscriptionForm({ ...subscriptionForm, billingInterval: e.target.value })}
              >
                <option value="month">Mensuel</option>
                <option value="year">Annuel</option>
              </Select>
            </div>
              </>
            )}
          </div>
        </Modal>

      <Modal
        open={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Supprimer le compte"
        description={`Êtes-vous sûr de vouloir supprimer le compte de ${accountDisplayName(account)} ? Cette action est irréversible.`}
        footer={
          <div className="flex gap-2 justify-end">
            <Button onClick={() => setShowDeleteModal(false)} variant="secondary" disabled={isDeletingAccount}>
              Annuler
            </Button>
            <Button onClick={handleDeleteAccount} disabled={isDeletingAccount} variant="danger">
              {isDeletingAccount ? "Suppression…" : "Supprimer"}
            </Button>
          </div>
        }
      />
    </NinaPage>
  );
}
