import { useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { DownloadIcon, RefreshCwIcon, SearchIcon, UserPlusIcon, UsersIcon } from "lucide-react";
import { Button, Card, EmptyState, NinaPage, PageHeader, Select, ninaInputClasses } from "../components/nina";
import {
  AccountAvatar,
  ImpersonateButton,
  ReminderButton,
  StageBadge,
  SubscriptionTag,
  accountDisplayName,
  useAdminAccounts,
} from "../components/admin/AdminShared";
import { CreateAccountModal } from "../components/admin/CreateAccountModal";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { useAuth } from "../hooks/useAuth";
import { isSuperAdminUser } from "../lib/superAdmin";
import { DASHBOARD_PATH, superAdminAccountPath } from "../lib/routes";
import {
  ACCOUNT_STAGES,
  accountStage,
  accountStageKey,
  formatAdminDate,
  subscriptionBucket,
  SUBSCRIPTION_BUCKET_LABELS,
  type AccountStageKey,
  type AdminAccount,
  type SubscriptionBucket,
} from "../lib/adminApi";

/** « Test · jusqu'au 12 nov. 2026 », « Test expiré le … » ou « Starter · jusqu'au … ». */
function subscriptionPeriodLabel(account: AdminAccount): string {
  const bucket = subscriptionBucket(account);
  const end = account.current_period_end ? formatAdminDate(account.current_period_end) : null;
  if (bucket === "test") return end ? `Test · jusqu'au ${end}` : "Test";
  if (bucket === "test_expired") return end ? `Test expiré le ${end}` : "Test expiré";
  return `${account.plan_name ? `${account.plan_name} · ` : ""}${end ? `jusqu'au ${end}` : "—"}`;
}

const csvCell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;

function exportCsv(accounts: AdminAccount[]) {
  const header = ["Email", "Nom", "Téléphone", "Établissement", "Étape", "Abonnement", "Formule", "Statut Stripe", "Fin de période", "Inscription", "Dernière connexion", "Joueurs", "Parties"];
  const rows = accounts.map((a) => [
    a.email,
    a.full_name || a.display_name,
    a.phone,
    a.business_name || a.org_name,
    accountStage(a),
    SUBSCRIPTION_BUCKET_LABELS[subscriptionBucket(a)],
    a.plan_name,
    a.subscription_status,
    a.current_period_end,
    a.created_at,
    a.last_login_at,
    a.players_count,
    a.spins_count,
  ]);
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(";")).join("\n");
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `nina-clients-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Liste de tous les comptes clients avec recherche, filtre d'abonnement et prise en main. */
export function SuperAdminUsers(): JSX.Element {
  const { user } = useAuth();
  const reveal = useStaggeredReveal();
  const allowed = isSuperAdminUser(user);
  const { accounts, isLoading, error, reload } = useAdminAccounts(allowed);
  const [search, setSearch] = useState("");
  const [bucket, setBucket] = useState<SubscriptionBucket | "all">("all");
  const [stage, setStage] = useState<AccountStageKey | "all">("all");
  const [showCreate, setShowCreate] = useState(false);

  // Entonnoir : nombre de comptes par étape (sur tous les comptes, indépendamment des filtres).
  const stageCounts = useMemo(() => {
    const counts: Record<AccountStageKey, number> = { signup: 0, onboarding: 0, payment: 0, complete: 0, live: 0 };
    accounts.forEach((account) => {
      counts[accountStageKey(account)] += 1;
    });
    return counts;
  }, [accounts]);
  const navigate = useNavigate();

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return accounts.filter((account) => {
      if (bucket !== "all" && subscriptionBucket(account) !== bucket) return false;
      if (stage !== "all" && accountStageKey(account) !== stage) return false;
      if (!term) return true;
      return [account.email, account.full_name, account.display_name, account.phone, account.business_name, account.org_name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [accounts, bucket, stage, search]);

  if (!allowed) return <Navigate to={DASHBOARD_PATH} replace />;

  const rowGrid = "lg:grid lg:grid-cols-[1.4fr_1.2fr_1.1fr_1fr_0.9fr_auto] lg:items-center lg:gap-4";

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        title="Clients"
        description="Infos, établissement et abonnement de chaque compte. « Prendre la main » ouvre l'app comme le client pour déboguer."
        actions={
          <>
            <Button variant="secondary" onClick={() => void reload()} disabled={isLoading}>
              <RefreshCwIcon className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} strokeWidth={2.5} />
              Actualiser
            </Button>
            <Button variant="secondary" onClick={() => exportCsv(visible)} disabled={visible.length === 0}>
              <DownloadIcon className="h-4 w-4" strokeWidth={2.5} />
              Exporter CSV
            </Button>
            <Button onClick={() => setShowCreate(true)}>
              <UserPlusIcon className="h-4 w-4" strokeWidth={2.5} />
              Créer un utilisateur
            </Button>
          </>
        }
      />

      {/* Entonnoir d'inscription : cliquer sur une étape filtre la liste. */}
      <div {...reveal("mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5")}>
        {ACCOUNT_STAGES.map((item, index) => {
          const count = stageCounts[item.key];
          // Part des comptes ayant atteint au moins cette étape.
          const reached = ACCOUNT_STAGES.slice(index).reduce((sum, next) => sum + stageCounts[next.key], 0);
          const share = accounts.length ? Math.round((reached / accounts.length) * 100) : 0;
          const isActive = stage === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setStage(isActive ? "all" : item.key)}
              aria-pressed={isActive}
              title={item.hint}
              className={`rounded-[28px] p-5 text-left transition-colors ${isActive ? "bg-nina-bordeaux text-nina-card" : "bg-nina-card hover:bg-nina-field"}`}
            >
              <div className={`flex items-center gap-2 text-[13px] font-bold ${isActive ? "text-nina-tint" : "text-nina-bordeaux"}`}>
                <span className={`grid h-6 w-6 place-items-center rounded-full text-[12px] ${isActive ? "bg-nina-card text-nina-bordeaux" : "bg-nina-bordeaux text-nina-card"}`}>
                  {index + 1}
                </span>
                {item.short}
              </div>
              <div className="mt-2 font-display text-[36px] leading-none">{count}</div>
              <div className={`mt-3 h-1.5 overflow-hidden rounded-full ${isActive ? "bg-nina-card/20" : "bg-nina-track"}`}>
                <div className={`h-full rounded-full ${isActive ? "bg-nina-card" : "bg-nina-bordeaux"}`} style={{ width: `${share}%` }} />
              </div>
              <div className={`mt-1.5 text-[12px] font-semibold ${isActive ? "text-nina-tint" : "text-nina-muted"}`}>
                {share} % ont atteint cette étape
              </div>
            </button>
          );
        })}
      </div>

      <Card {...reveal()}>
        <div className="mb-5 flex flex-col gap-2 lg:flex-row">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-nina-muted" strokeWidth={2.5} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher par e-mail, nom, téléphone ou établissement"
              className={`${ninaInputClasses()} pl-12`}
            />
          </div>
          <Select
            value={bucket}
            onChange={(event) => setBucket(event.target.value as SubscriptionBucket | "all")}
            aria-label="Filtrer par abonnement"
            className="lg:w-[240px]"
          >
            <option value="all">Tous les abonnements</option>
            {(Object.keys(SUBSCRIPTION_BUCKET_LABELS) as SubscriptionBucket[]).map((key) => (
              <option key={key} value={key}>
                {SUBSCRIPTION_BUCKET_LABELS[key]}
              </option>
            ))}
          </Select>
          <Select
            value={stage}
            onChange={(event) => setStage(event.target.value as AccountStageKey | "all")}
            aria-label="Filtrer par étape"
            className="lg:w-[240px]"
          >
            <option value="all">Toutes les étapes</option>
            {ACCOUNT_STAGES.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </Select>
        </div>

        {error ? <div className="mb-4 rounded-[20px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">{error}</div> : null}

        {isLoading && accounts.length === 0 ? (
          <p className="py-10 text-center text-[14px] text-nina-muted">Chargement des comptes…</p>
        ) : visible.length === 0 ? (
          <EmptyState icon={<UsersIcon className="h-5 w-5" strokeWidth={2.5} />} title="Aucun compte trouvé" description="Modifiez la recherche ou le filtre." />
        ) : (
          <>
            <div className={`${rowGrid} mb-2 hidden px-4 text-[13px] font-bold text-nina-muted lg:grid`}>
              <span>Client</span>
              <span>Étape</span>
              <span>Établissement</span>
              <span>Abonnement</span>
              <span>Activité</span>
              <span className="sr-only">Actions</span>
            </div>
            <ul className="flex flex-col gap-2">
              {visible.map((account) => (
                <li
                  key={account.id}
                  onClick={() => navigate(superAdminAccountPath(account.id))}
                  className={`${rowGrid} flex cursor-pointer flex-col gap-3 rounded-[20px] bg-nina-field p-4 transition-colors hover:bg-nina-sand`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <AccountAvatar account={account} />
                    <div className="min-w-0">
                      <div className="truncate text-[15px] font-bold">{accountDisplayName(account)}</div>
                      <div className="truncate text-[13px] text-nina-muted">{account.email}</div>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <StageBadge account={account} />
                    <div className="mt-1 text-[12px] text-nina-muted">Inscrit le {formatAdminDate(account.created_at)}</div>
                  </div>
                  <div className="min-w-0 text-[14px]">
                    <div className="truncate font-bold">{account.business_name || account.org_name || "—"}</div>
                  </div>
                  <div className="min-w-0">
                    <SubscriptionTag account={account} />
                    <div className="mt-1 truncate text-[13px] text-nina-muted">
                      {subscriptionPeriodLabel(account)}
                    </div>
                  </div>
                  <div className="text-[13px] text-nina-muted">
                    <div>
                      <span className="font-bold text-nina-ink">{account.players_count ?? 0}</span> joueurs ·{" "}
                      <span className="font-bold text-nina-ink">{account.spins_count ?? 0}</span> parties
                    </div>
                    <div>Connexion : {formatAdminDate(account.last_login_at)}</div>
                    {account.last_reminder_at ? <div>Relancé : {formatAdminDate(account.last_reminder_at)}</div> : null}
                  </div>
                  <div className="flex items-start justify-end gap-2">
                    <ReminderButton account={account} size="sm" onSent={reload} />
                    <ImpersonateButton account={account} size="sm" />
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-right text-[13px] font-semibold text-nina-muted">
              {visible.length} compte{visible.length > 1 ? "s" : ""}
            </p>
          </>
        )}
      </Card>
      <CreateAccountModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={() => void reload()}
        onOpenAccount={(userId) => navigate(superAdminAccountPath(userId))}
      />
    </NinaPage>
  );
}
