import { useMemo } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AlertTriangleIcon, ChevronRightIcon, RefreshCwIcon } from "lucide-react";
import { Button, Card, CardTitle, EmptyState, KpiCard, ListRow, NinaPage, PageHeader, ProgressBar, ninaButtonClasses } from "../components/nina";
import { AccountAvatar, SubscriptionTag, accountDisplayName, useAdminAccounts } from "../components/admin/AdminShared";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { useAuth } from "../hooks/useAuth";
import { isSuperAdminUser } from "../lib/superAdmin";
import { DASHBOARD_PATH, SUPER_ADMIN_USERS_PATH, superAdminAccountPath } from "../lib/routes";
import {
  formatAdminDate,
  formatEuros,
  monthlyRevenueCents,
  subscriptionBucket,
  SUBSCRIPTION_BUCKET_LABELS,
  type SubscriptionBucket,
} from "../lib/adminApi";

const BUCKET_ORDER: SubscriptionBucket[] = ["active", "test", "test_expired", "trial", "trial_expired", "at_risk", "canceled", "none"];
const BUCKET_BAR: Record<SubscriptionBucket, string> = {
  active: "bg-nina-sage",
  test: "bg-nina-star",
  test_expired: "bg-[#D92D20]",
  trial: "bg-nina-star",
  trial_expired: "bg-nina-bordeaux",
  at_risk: "bg-nina-bordeaux",
  canceled: "bg-nina-muted",
  none: "bg-nina-dash",
};

/** Cockpit super admin : vue d'ensemble des comptes clients et des abonnements. */
export function SuperAdminDashboard(): JSX.Element {
  const { user } = useAuth();
  const reveal = useStaggeredReveal();
  const allowed = isSuperAdminUser(user);
  const { accounts, isLoading, error, reload } = useAdminAccounts(allowed);
  const navigate = useNavigate();

  const stats = useMemo(() => {
    const byBucket = Object.fromEntries(BUCKET_ORDER.map((bucket) => [bucket, 0])) as Record<SubscriptionBucket, number>;
    for (const account of accounts) byBucket[subscriptionBucket(account)] += 1;
    const mrr = accounts.reduce((sum, account) => sum + monthlyRevenueCents(account), 0);
    const watch = accounts.filter((account) => {
      const bucket = subscriptionBucket(account);
      return bucket === "trial_expired" || bucket === "test_expired" || bucket === "at_risk" || !account.email_verified_at || !account.onboarding_completed_at;
    });
    return { byBucket, mrr, watch };
  }, [accounts]);

  if (!allowed) return <Navigate to={DASHBOARD_PATH} replace />;

  const total = accounts.length;
  const watchReason = (account: (typeof accounts)[number]) => {
    const bucket = subscriptionBucket(account);
    if (bucket === "trial_expired" || bucket === "test_expired" || bucket === "at_risk") return SUBSCRIPTION_BUCKET_LABELS[bucket];
    if (!account.email_verified_at) return "E-mail non confirmé";
    return "Onboarding non terminé";
  };

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        title="Vue d'ensemble"
        description="Tous les comptes clients du SaaS, leurs abonnements et ceux qui ont besoin d'un coup de main."
        actions={
          <>
            <Button variant="secondary" onClick={() => void reload()} disabled={isLoading}>
              <RefreshCwIcon className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} strokeWidth={2.5} />
              Actualiser
            </Button>
            <Link to={SUPER_ADMIN_USERS_PATH} className={ninaButtonClasses("primary")}>
              Tous les clients
            </Link>
          </>
        }
      />

      {error ? <div className="mb-4 rounded-[20px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">{error}</div> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard {...reveal()} tone="bordeaux" label="Comptes clients" value={total} hint="Inscrits sur la plateforme" />
        <KpiCard {...reveal()} label="Abonnements actifs" value={stats.byBucket.active} hint="Paiement Stripe à jour" />
        <KpiCard
          {...reveal()}
          label="En période d'essai"
          value={stats.byBucket.trial}
          hint={`${stats.byBucket.trial_expired} essai${stats.byBucket.trial_expired > 1 ? "s" : ""} expiré${stats.byBucket.trial_expired > 1 ? "s" : ""}`}
        />
        <KpiCard {...reveal()} label="Revenu mensuel estimé" value={<span className="text-[40px]">{formatEuros(stats.mrr)}</span>} hint="Abonnements actifs (annuels ramenés au mois)" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card {...reveal("lg:col-span-5")}>
          <CardTitle>Abonnements</CardTitle>
          <div className="flex flex-col gap-4">
            {BUCKET_ORDER.map((bucket) => (
              <div key={bucket} className="grid grid-cols-[150px_1fr_32px] items-center gap-3">
                <span className="text-[14px] font-bold">{SUBSCRIPTION_BUCKET_LABELS[bucket]}</span>
                <ProgressBar value={total ? stats.byBucket[bucket] / total : 0} barClassName={BUCKET_BAR[bucket]} height={12} />
                <span className="text-right font-display text-[18px]">{stats.byBucket[bucket]}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card {...reveal("lg:col-span-7")}>
          <CardTitle aside={<span className="text-[13px] font-semibold text-nina-muted">{stats.watch.length} compte(s)</span>}>
            À surveiller
          </CardTitle>
          {stats.watch.length === 0 ? (
            <EmptyState title="Rien à signaler" description="Aucun essai expiré, paiement en échec ou onboarding bloqué." />
          ) : (
            <div className="flex max-h-[320px] flex-col gap-2 overflow-y-auto">
              {stats.watch.slice(0, 20).map((account) => (
                <ListRow
                  key={account.id}
                  onClick={() => navigate(superAdminAccountPath(account.id))}
                  leading={<AccountAvatar account={account} />}
                  title={account.business_name || accountDisplayName(account)}
                  subtitle={account.email}
                  trailing={
                    <>
                      <span className="hidden items-center gap-1 text-[13px] font-bold text-nina-bordeaux sm:inline-flex">
                        <AlertTriangleIcon className="h-4 w-4" strokeWidth={2.5} />
                        {watchReason(account)}
                      </span>
                      <ChevronRightIcon className="h-5 w-5 text-nina-bordeaux" strokeWidth={2.75} />
                    </>
                  }
                />
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card {...reveal("mt-4")}>
        <CardTitle
          aside={
            <Link to={SUPER_ADMIN_USERS_PATH} className="text-[14px] font-bold text-nina-bordeaux underline underline-offset-4">
              Voir tout
            </Link>
          }
        >
          Dernières inscriptions
        </CardTitle>
        {isLoading && accounts.length === 0 ? <p className="text-[14px] text-nina-muted">Chargement…</p> : null}
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {accounts.slice(0, 6).map((account) => (
            <ListRow
              key={account.id}
              onClick={() => navigate(superAdminAccountPath(account.id))}
              leading={<AccountAvatar account={account} />}
              title={account.business_name || accountDisplayName(account)}
              subtitle={`${account.email} · ${formatAdminDate(account.created_at)}`}
              trailing={<SubscriptionTag account={account} />}
            />
          ))}
        </div>
      </Card>
    </NinaPage>
  );
}
