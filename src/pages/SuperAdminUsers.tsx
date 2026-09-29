import { useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { DownloadIcon, RefreshCwIcon, SearchIcon, UsersIcon } from "lucide-react";
import { Button, Card, EmptyState, NinaPage, PageHeader, Select, ninaInputClasses } from "../components/nina";
import {
  AccountAvatar,
  AdminAccountModal,
  ImpersonateButton,
  SubscriptionTag,
  accountDisplayName,
  useAdminAccounts,
} from "../components/admin/AdminShared";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { useAuth } from "../hooks/useAuth";
import { isSuperAdminUser } from "../lib/superAdmin";
import { DASHBOARD_PATH } from "../lib/routes";
import {
  accountStage,
  formatAdminDate,
  subscriptionBucket,
  SUBSCRIPTION_BUCKET_LABELS,
  type AdminAccount,
  type SubscriptionBucket,
} from "../lib/adminApi";

const csvCell = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;

function exportCsv(accounts: AdminAccount[]) {
  const header = ["Email", "Nom", "Téléphone", "Établissement", "Abonnement", "Formule", "Statut Stripe", "Fin de période", "Inscription", "Dernière connexion", "Joueurs", "Parties"];
  const rows = accounts.map((a) => [
    a.email,
    a.full_name || a.display_name,
    a.phone,
    a.business_name || a.org_name,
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
  const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" }));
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
  const [openAccountId, setOpenAccountId] = useState<string | null>(null);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return accounts.filter((account) => {
      if (bucket !== "all" && subscriptionBucket(account) !== bucket) return false;
      if (!term) return true;
      return [account.email, account.full_name, account.display_name, account.phone, account.business_name, account.org_name]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [accounts, bucket, search]);

  if (!allowed) return <Navigate to={DASHBOARD_PATH} replace />;

  const rowGrid = "lg:grid lg:grid-cols-[1.5fr_1.2fr_1.1fr_0.8fr_auto] lg:items-center lg:gap-4";

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        eyebrow="Super admin"
        title="Clients"
        description="Infos, établissement et abonnement de chaque compte. « Prendre la main » ouvre l'app comme le client pour déboguer."
        actions={
          <>
            <Button variant="secondary" onClick={() => void reload()} disabled={isLoading}>
              <RefreshCwIcon className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} strokeWidth={2.5} />
              Actualiser
            </Button>
            <Button onClick={() => exportCsv(visible)} disabled={visible.length === 0}>
              <DownloadIcon className="h-4 w-4" strokeWidth={2.5} />
              Exporter CSV
            </Button>
          </>
        }
      />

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
              <span>Établissement</span>
              <span>Abonnement</span>
              <span>Activité</span>
              <span className="sr-only">Actions</span>
            </div>
            <ul className="flex flex-col gap-2">
              {visible.map((account) => (
                <li
                  key={account.id}
                  onClick={() => setOpenAccountId(account.id)}
                  className={`${rowGrid} flex cursor-pointer flex-col gap-3 rounded-[20px] bg-nina-field p-4 transition-colors hover:bg-nina-sand`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <AccountAvatar account={account} />
                    <div className="min-w-0">
                      <div className="truncate text-[15px] font-bold">{accountDisplayName(account)}</div>
                      <div className="truncate text-[13px] text-nina-muted">{account.email}</div>
                    </div>
                  </div>
                  <div className="min-w-0 text-[14px]">
                    <div className="truncate font-bold">{account.business_name || account.org_name || "—"}</div>
                    <div className="truncate text-[13px] text-nina-muted">{accountStage(account)}</div>
                  </div>
                  <div className="min-w-0">
                    <SubscriptionTag account={account} />
                    <div className="mt-1 truncate text-[13px] text-nina-muted">
                      {account.plan_name ? `${account.plan_name} · ` : ""}
                      {account.current_period_end ? `jusqu'au ${formatAdminDate(account.current_period_end)}` : "—"}
                    </div>
                  </div>
                  <div className="text-[13px] text-nina-muted">
                    <div>
                      <span className="font-bold text-nina-ink">{account.players_count ?? 0}</span> joueurs ·{" "}
                      <span className="font-bold text-nina-ink">{account.spins_count ?? 0}</span> parties
                    </div>
                    <div>Connexion : {formatAdminDate(account.last_login_at)}</div>
                  </div>
                  <div className="flex justify-end">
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

      <AdminAccountModal accountId={openAccountId} onClose={() => setOpenAccountId(null)} />
    </NinaPage>
  );
}
