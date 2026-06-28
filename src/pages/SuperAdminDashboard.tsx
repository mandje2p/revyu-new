import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowRightIcon,
  Building2Icon,
  FileSpreadsheetIcon,
  LogInIcon,
  PencilLineIcon,
  RefreshCwIcon,
  SaveIcon,
  SearchIcon,
  ShieldCheckIcon,
  UploadIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { PremiumHero, PremiumPage, PremiumStat } from "../components/PremiumPage";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { useTheme } from "../contexts/ThemeContext";
import { useAuth } from "../hooks/useAuth";
import {
  computeNextBillingDate,
  formatBillingAmount,
  formatBillingDateLabel,
  getBillingIntervalLabel,
  getBillingStatusLabel,
  getBillingStatusTone,
  getPlanBadge,
} from "../lib/billing";
import { ensureDefaultGameForOrg } from "../lib/gamesBootstrap";
import {
  DASHBOARD_PATH,
  SUPER_ADMIN_PATH,
  SUPER_ADMIN_PROSPECTION_PATH,
  SUPER_ADMIN_USERS_PATH,
} from "../lib/routes";
import {
  beginSuperAdminImpersonation,
  isSuperAdminUser,
  loadProspectImports,
  mergeProspectImports,
  readSuperAdminImpersonation,
  updateProspectImport,
  updateSuperAdminAccount,
  type SuperAdminDashboardAccount,
} from "../lib/superAdmin";
import {
  isAccountInKind,
  mergeSuperAdminAccounts,
  parseProspectCsv,
  summarizeCsvImport,
  type CsvImportSummary,
  type EnrichedSuperAdminAccount,
  type ProspectImportDraft,
  type ProspectImportRow,
} from "../lib/superAdminData";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";

export type SuperAdminSection = "overview" | "saas" | "prospects";

type AccountEditForm = {
  fullName: string;
  phone: string;
  role: "user" | "admin";
  orgName: string;
  company: string;
  notes: string;
};

const stageLabels: Record<SuperAdminDashboardAccount["lifecycle_stage"], string> = {
  active: "Actif",
  onboarding: "Onboarding",
  workspace_ready: "Workspace prêt",
  prospect: "Prospect",
};

const kindLabels: Record<SuperAdminDashboardAccount["account_kind"], string> = {
  saas_user: "Utilisateur SaaS",
  prospect: "Prospect",
};

const sourceLabels: Record<EnrichedSuperAdminAccount["source"], string> = {
  auth_user: "Auth",
  import_only: "CSV",
  merged: "Fusion",
};

const USERS_PER_PAGE = 25;

/**
 * Nettoie une valeur texte nullable pour les comparaisons et affichages.
 *
 * @param {unknown} value Valeur candidate.
 * @returns {string | null} Chaîne trimée ou `null` si vide/invalide.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * safeTrim("  Org 1  "); // "Org 1"
 */
function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/**
 * Formate un timestamp ISO en libellé FR lisible pour le cockpit super-admin.
 *
 * @param {string | null} value Horodatage ISO éventuel.
 * @returns {string} Date/heure localisée ou `—` si absente/invalide.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * formatDateTime("2026-06-24T10:00:00.000Z");
 */
function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * Formate un compteur numérique en notation locale française.
 *
 * @param {number} value Compteur brut.
 * @returns {string} Nombre formaté pour l'UI.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * formatCount(1234); // "1 234"
 */
function formatCount(value: number): string {
  return new Intl.NumberFormat("fr-FR").format(value);
}

/**
 * Retourne la classe Tailwind du badge billing selon le statut synchronisé.
 *
 * @param {string | null | undefined} status Statut Stripe brut ou absent.
 * @returns {string} Suite de classes CSS compatible avec le tableau super-admin.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getBillingBadgeClassName("active");
 */
function getBillingBadgeClassName(status: string | null | undefined): string {
  switch (getBillingStatusTone(status ?? "inactive")) {
    case "success":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "warning":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "danger":
      return "border-rose-200 bg-rose-50 text-rose-700";
    default:
      return "border-slate-200 bg-slate-50 text-slate-700";
  }
}

/**
 * Retourne la classe Tailwind d'une pastille de cycle de vie métier.
 *
 * @param {SuperAdminDashboardAccount["lifecycle_stage"]} stage Stade de vie du compte.
 * @returns {string} Classes CSS utilisées dans les tableaux et les synthèses admin.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getLifecycleBadgeClassName("active");
 */
function getLifecycleBadgeClassName(stage: SuperAdminDashboardAccount["lifecycle_stage"]): string {
  switch (stage) {
    case "active":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "onboarding":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "workspace_ready":
      return "border-sky-200 bg-sky-50 text-sky-700";
    default:
      return "border-violet-200 bg-violet-50 text-violet-700";
  }
}

/**
 * Retourne la classe Tailwind d'une pastille secondaire booléenne.
 *
 * @param {boolean} isActive Indique si l'état doit être présenté comme positif.
 * @returns {string} Classes CSS homogènes pour les statuts secondaires.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getBooleanBadgeClassName(true);
 */
function getBooleanBadgeClassName(isActive: boolean): string {
  return isActive
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : "border-slate-200 bg-slate-50 text-slate-600";
}

/**
 * Retourne la classe Tailwind du badge source CRM affiché dans la prospection.
 *
 * @param {EnrichedSuperAdminAccount["source"]} source Source de la ligne enrichie.
 * @returns {string} Classes CSS adaptées à la provenance des données.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * getSourceBadgeClassName("merged");
 */
function getSourceBadgeClassName(source: EnrichedSuperAdminAccount["source"]): string {
  switch (source) {
    case "merged":
      return "border-sky-200 bg-sky-50 text-sky-700";
    case "import_only":
      return "border-violet-200 bg-violet-50 text-violet-700";
    default:
      return "border-slate-200 bg-slate-50 text-slate-700";
  }
}

/**
 * Extrait un message d'erreur affichable pour le cockpit super-admin.
 *
 * @param {unknown} error Erreur capturée lors d'un appel Supabase/UI.
 * @returns {string} Message utilisateur sans exposer de détails sensibles.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * resolveDashboardErrorMessage(new Error("boom")); // "boom"
 */
function resolveDashboardErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message.trim();
  }
  return "Impossible de charger le cockpit administration.";
}

/**
 * Rend le cockpit super-admin dans l'une des sections dédiées : overview, utilisateurs SaaS ou prospection.
 *
 * @param {{ section: SuperAdminSection }} props Propriétés de composition de la page super-admin.
 * @param {SuperAdminSection} props.section Section à afficher.
 * @returns {JSX.Element} Page complète de supervision adaptée à la section courante.
 * @throws {Error} Si le composant est rendu hors `Router`, `ThemeProvider` ou `AuthProvider`.
 * @example
 * <SuperAdminWorkspace section="saas" />
 */
export const SuperAdminWorkspace = ({ section }: { section: SuperAdminSection }): JSX.Element => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { currentTheme } = useTheme();
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<SuperAdminDashboardAccount[]>([]);
  const [prospectImports, setProspectImports] = useState<ProspectImportRow[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isMergingCsv, setIsMergingCsv] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionErrorMessage, setActionErrorMessage] = useState<string | null>(null);
  const [impersonatingAccountId, setImpersonatingAccountId] = useState<string | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<EnrichedSuperAdminAccount | null>(null);
  const [editForm, setEditForm] = useState<AccountEditForm | null>(null);
  const [csvDrafts, setCsvDrafts] = useState<ProspectImportDraft[]>([]);
  const [csvSummary, setCsvSummary] = useState<CsvImportSummary | null>(null);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const isAllowed = isSuperAdminUser(user);
  const activeImpersonation =
    typeof window === "undefined" ? null : readSuperAdminImpersonation(window.localStorage);
  const isOverviewSection = section === "overview";
  const isUsersSection = section === "saas";
  const isProspectsSection = section === "prospects";

  useEffect(() => {
    if (!isOverviewSection) return;
    const legacyTab = searchParams.get("tab");
    if (legacyTab === "prospects") {
      navigate(SUPER_ADMIN_PROSPECTION_PATH, { replace: true });
      return;
    }
    if (legacyTab === "saas" || legacyTab === "users") {
      navigate(SUPER_ADMIN_USERS_PATH, { replace: true });
    }
  }, [isOverviewSection, navigate, searchParams]);

  const refreshAccounts = useCallback(async () => {
    if (!isAllowed) {
      setAccounts([]);
      setProspectImports([]);
      setErrorMessage("Accès réservé à l'administration Revyu.");
      setIsLoading(false);
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setAccounts([]);
      setProspectImports([]);
      setErrorMessage("Connectez Supabase pour charger les comptes SaaS et prospects.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const [{ data, error }, imports] = await Promise.all([
        supabase.rpc("super_admin_dashboard_accounts"),
        loadProspectImports(supabase),
      ]);
      if (error) throw error;
      setAccounts(Array.isArray(data) ? (data as SuperAdminDashboardAccount[]) : []);
      setProspectImports(imports);
    } catch (error) {
      setAccounts([]);
      setProspectImports([]);
      setErrorMessage(resolveDashboardErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [isAllowed]);

  useEffect(() => {
    refreshAccounts().catch(() => null);
  }, [refreshAccounts]);

  const enrichedAccounts = useMemo(
    () => mergeSuperAdminAccounts(accounts, prospectImports),
    [accounts, prospectImports],
  );

  const scopedAccounts = useMemo(() => {
    if (isUsersSection) {
      return enrichedAccounts.filter((account) => isAccountInKind(account, "saas_user"));
    }
    if (isProspectsSection) {
      return enrichedAccounts.filter((account) => isAccountInKind(account, "prospect"));
    }
    return enrichedAccounts;
  }, [enrichedAccounts, isProspectsSection, isUsersSection]);

  const filteredAccounts = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();
    return scopedAccounts.filter((account) => {
      if (!normalizedSearch) return true;
      return [
        account.email,
        account.full_name,
        account.org_name,
        account.primary_game_name,
        account.phone,
        account.company,
        account.notes,
        stageLabels[account.lifecycle_stage],
        kindLabels[account.account_kind],
        account.billing_plan_name,
        getBillingStatusLabel(account.billing_subscription_status ?? "inactive"),
      ].some((value) => safeTrim(value)?.toLowerCase().includes(normalizedSearch));
    });
  }, [scopedAccounts, searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, section]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(filteredAccounts.length / USERS_PER_PAGE)),
    [filteredAccounts.length],
  );

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, totalPages));
  }, [totalPages]);

  const paginatedAccounts = useMemo(() => {
    if (!isUsersSection) return filteredAccounts;
    const startIndex = (currentPage - 1) * USERS_PER_PAGE;
    return filteredAccounts.slice(startIndex, startIndex + USERS_PER_PAGE);
  }, [currentPage, filteredAccounts, isUsersSection]);

  const visiblePageNumbers = useMemo(() => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index + 1);
    if (currentPage <= 3) return [1, 2, 3, 4, 5];
    if (currentPage >= totalPages - 2) {
      return [totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [currentPage - 2, currentPage - 1, currentPage, currentPage + 1, currentPage + 2];
  }, [currentPage, totalPages]);

  const metrics = useMemo(() => {
    const saasUsers = enrichedAccounts.filter((account) => account.account_kind === "saas_user");
    const prospects = enrichedAccounts.filter((account) => account.account_kind === "prospect");
    const activeAccounts = enrichedAccounts.filter((account) => account.lifecycle_stage === "active");
    const onboardingAccounts = enrichedAccounts.filter((account) => account.lifecycle_stage === "onboarding");
    const workspaceReadyAccounts = enrichedAccounts.filter((account) => account.lifecycle_stage === "workspace_ready");
    const readyToImpersonate = enrichedAccounts.filter((account) => account.org_id && account.primary_game_id);
    const importedProspects = enrichedAccounts.filter((account) => account.source !== "auth_user");
    const contactedProspects = prospects.filter((account) => account.contacted);
    const activeSubscriptions = saasUsers.filter(
      (account) => getBillingStatusTone(account.billing_subscription_status ?? "inactive") === "success",
    );
    const subscriptionsAtRisk = saasUsers.filter((account) => {
      const tone = getBillingStatusTone(account.billing_subscription_status ?? "inactive");
      return tone === "warning" || tone === "danger";
    });

    return {
      saasUsers: saasUsers.length,
      prospects: prospects.length,
      activeAccounts: activeAccounts.length,
      onboardingAccounts: onboardingAccounts.length,
      workspaceReadyAccounts: workspaceReadyAccounts.length,
      readyToImpersonate: readyToImpersonate.length,
      importedProspects: importedProspects.length,
      contactedProspects: contactedProspects.length,
      activeSubscriptions: activeSubscriptions.length,
      subscriptionsAtRisk: subscriptionsAtRisk.length,
    };
  }, [enrichedAccounts]);

  const recentAccounts = useMemo(
    () =>
      [...enrichedAccounts]
        .sort((left, right) => {
          const rightDate = right.last_sign_in_at ?? right.created_at ?? "";
          const leftDate = left.last_sign_in_at ?? left.created_at ?? "";
          return rightDate.localeCompare(leftDate);
        })
        .slice(0, 6),
    [enrichedAccounts],
  );

  const handleImpersonation = useCallback(
    async (account: EnrichedSuperAdminAccount) => {
      if (typeof window === "undefined") return;
      if (!isSupabaseConfigured || !supabase) {
        setActionErrorMessage("Supabase est requis pour ouvrir une session client.");
        return;
      }
      const orgId = safeTrim(account.org_id);
      if (!orgId) {
        setActionErrorMessage("Aucune organisation n’est encore rattachée à ce compte.");
        return;
      }

      setActionErrorMessage(null);
      setImpersonatingAccountId(account.account_id);

      try {
        const gameId = safeTrim(account.primary_game_id) ?? (await ensureDefaultGameForOrg(supabase, orgId));
        if (!gameId) {
          throw new Error("Impossible de résoudre un jeu principal pour cette organisation.");
        }

        beginSuperAdminImpersonation(window.localStorage, {
          ...account,
          primary_game_id: gameId,
        });
        navigate(DASHBOARD_PATH);
      } catch (error) {
        setActionErrorMessage(resolveDashboardErrorMessage(error));
      } finally {
        setImpersonatingAccountId(null);
      }
    },
    [navigate],
  );

  const selectAccountForEdition = useCallback((account: EnrichedSuperAdminAccount) => {
    setSelectedAccount(account);
    setEditForm({
      fullName: account.full_name ?? "",
      phone: account.phone ?? "",
      role: account.role === "admin" ? "admin" : "user",
      orgName: account.org_name ?? "",
      company: account.company ?? "",
      notes: account.notes ?? "",
    });
  }, []);

  const toggleContacted = useCallback(
    async (account: EnrichedSuperAdminAccount) => {
      if (!supabase || !account.email) {
        setActionErrorMessage("Connectez Supabase pour mettre à jour la pastille CRM.");
        return;
      }
      if (!account.prospect_import_id && account.account_kind !== "prospect") {
        setActionErrorMessage("Cette pastille n'est disponible que pour les prospects.");
        return;
      }

      const nextContacted = !account.contacted;

      // Optimistic update sur la source de vérité (prospect_imports).
      setProspectImports((current) =>
        current.map((entry) =>
          entry.id === account.prospect_import_id ? { ...entry, contacted: nextContacted } : entry,
        ),
      );

      try {
        if (account.prospect_import_id) {
          await updateProspectImport(supabase, account.prospect_import_id, { contacted: nextContacted });
        } else {
          await refreshAccounts();
        }
      } catch (error) {
        // Rollback optimiste en cas d'échec Supabase.
        setProspectImports((current) =>
          current.map((entry) =>
            entry.id === account.prospect_import_id ? { ...entry, contacted: account.contacted } : entry,
          ),
        );
        setActionErrorMessage(resolveDashboardErrorMessage(error));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const handleSaveDetails = useCallback(async () => {
    if (!selectedAccount || !editForm || !supabase) return;

    setIsSaving(true);
    setActionErrorMessage(null);

    try {
      if (selectedAccount.source !== "import_only") {
        await updateSuperAdminAccount(supabase, {
          accountId: selectedAccount.account_id,
          fullName: editForm.fullName,
          phone: editForm.phone,
          role: editForm.role,
          orgId: selectedAccount.org_id,
          orgName: editForm.orgName,
        });
      }

      const shouldPersistProspectOverlay =
        Boolean(selectedAccount.prospect_import_id) ||
        selectedAccount.account_kind === "prospect" ||
        Boolean(editForm.company.trim()) ||
        Boolean(editForm.notes.trim());

      if (shouldPersistProspectOverlay && selectedAccount.email) {
        if (selectedAccount.prospect_import_id) {
          await updateProspectImport(supabase, selectedAccount.prospect_import_id, {
            full_name: editForm.fullName,
            phone: editForm.phone,
            company: editForm.company,
            notes: editForm.notes,
            merged_user_id: selectedAccount.source === "import_only" ? null : selectedAccount.account_id,
          });
        } else {
          await mergeProspectImports(supabase, [
            {
              email: selectedAccount.email,
              full_name: editForm.fullName,
              phone: editForm.phone,
              company: editForm.company,
              notes: editForm.notes,
              merged_user_id: selectedAccount.account_id,
            },
          ]);
        }
      }

      await refreshAccounts();
      setSelectedAccount(null);
      setEditForm(null);
    } catch (error) {
      setActionErrorMessage(resolveDashboardErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }, [editForm, refreshAccounts, selectedAccount]);

  const handleCsvSelection = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        const drafts = parseProspectCsv(text);
        setCsvDrafts(drafts);
        setCsvSummary(summarizeCsvImport(drafts, prospectImports, accounts));
        setCsvFileName(file.name);
        setActionErrorMessage(null);
      } catch (error) {
        setCsvDrafts([]);
        setCsvSummary(null);
        setCsvFileName(null);
        setActionErrorMessage(resolveDashboardErrorMessage(error));
      } finally {
        event.target.value = "";
      }
    },
    [accounts, prospectImports],
  );

  const handleMergeCsv = useCallback(async () => {
    if (!supabase || csvDrafts.length === 0) return;

    setIsMergingCsv(true);
    setActionErrorMessage(null);

    try {
      const accountsByEmail = new Map(
        accounts
          .filter((account) => Boolean(account.email))
          .map((account) => [account.email!.toLowerCase(), account]),
      );

      await mergeProspectImports(
        supabase,
        csvDrafts.map((draft) => ({
          ...draft,
          merged_user_id: accountsByEmail.get(draft.email)?.account_id ?? null,
        })),
      );

      setCsvDrafts([]);
      setCsvSummary(null);
      setCsvFileName(null);
      await refreshAccounts();
    } catch (error) {
      setActionErrorMessage(resolveDashboardErrorMessage(error));
    } finally {
      setIsMergingCsv(false);
    }
  }, [accounts, csvDrafts, refreshAccounts]);

  const sectionNavigation = [
    { label: "Tableau de bord", path: SUPER_ADMIN_PATH, active: isOverviewSection },
    { label: "Utilisateurs", path: SUPER_ADMIN_USERS_PATH, active: isUsersSection },
    { label: "Prospection", path: SUPER_ADMIN_PROSPECTION_PATH, active: isProspectsSection },
  ];

  const heroContent = isOverviewSection
    ? {
        title: "Tableau de bord admin",
        description:
          "Trois espaces séparés pilotent désormais la supervision Revyu : cockpit global, portefeuille utilisateurs SaaS et pipeline de prospection.",
      }
    : isUsersSection
      ? {
          title: "Utilisateurs SaaS",
          description:
            "Suivez les comptes clients actifs, leurs tenants, leur billing et l’accès direct au dashboard client sans mélanger la prospection.",
        }
      : {
          title: "Prospection",
          description:
            "Centralisez les leads importés, enrichissez les fiches CRM et rapprochez les prospects des comptes existants avant conversion.",
        };

  const heroStats = isOverviewSection
    ? [
        { label: "Utilisateurs SaaS", value: formatCount(metrics.saasUsers), hint: "Comptes avec accès produit ou tenant détecté" },
        { label: "Prospects", value: formatCount(metrics.prospects), hint: "Leads isolés ou importés depuis le CSV" },
        { label: "Abonnements actifs", value: formatCount(metrics.activeSubscriptions), hint: "Statut Stripe synchronisé comme actif" },
        { label: "Espaces prêts", value: formatCount(metrics.readyToImpersonate), hint: "Tenant + jeu principal disponibles" },
      ]
    : isUsersSection
      ? [
          { label: "Utilisateurs visibles", value: formatCount(filteredAccounts.length), hint: `Page ${currentPage}/${totalPages}` },
          { label: "Actifs", value: formatCount(metrics.activeAccounts), hint: "Onboarding finalisé côté produit" },
          { label: "Abonnements actifs", value: formatCount(metrics.activeSubscriptions), hint: "Billing actif ou trial" },
          { label: "Espaces prêts", value: formatCount(metrics.readyToImpersonate), hint: "Connexion client immédiate possible" },
        ]
      : [
          { label: "Prospects visibles", value: formatCount(filteredAccounts.length), hint: "Liste filtrée hors portefeuille SaaS" },
          { label: "Imports fusionnés", value: formatCount(metrics.importedProspects), hint: "CSV ou rapprochement manuel" },
          { label: "Prospects contactés", value: formatCount(metrics.contactedProspects), hint: "Pastille CRM activée" },
          { label: "À risque / à traiter", value: formatCount(metrics.subscriptionsAtRisk + metrics.prospects), hint: "Billing fragile ou lead à convertir" },
        ];

  return (
    <PremiumPage>
      <PremiumHero
        eyebrow="Administration Revyu"
        title={heroContent.title}
        description={heroContent.description}
        badge={activeImpersonation ? `Session client active : ${activeImpersonation.orgName ?? activeImpersonation.accountEmail ?? "tenant"}` : "Mode supervision"}
        actions={
          <Button
            variant="outline"
            className="rounded-full border-white/15 bg-white/10 px-4 py-2 text-[12px] text-white hover:bg-white/16 hover:text-white"
            onClick={() => refreshAccounts().catch(() => null)}
          >
            <RefreshCwIcon className="mr-2 h-4 w-4" />
            Actualiser
          </Button>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {heroStats.map((item) => (
            <PremiumStat key={item.label} label={item.label} value={item.value} hint={item.hint} />
          ))}
        </div>
      </PremiumHero>

      <div className="rounded-[28px] border border-white/70 bg-[#F4F4F4] p-4 sm:p-6">
        {actionErrorMessage ? <div className="mb-4 text-[12px] font-medium text-[#b42318]">{actionErrorMessage}</div> : null}

        {isOverviewSection ? (
          <>
            <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <h2 className="text-[20px] font-semibold text-[#2d2d2d]">Pages admin séparées</h2>
                <p className="mt-1 text-[12px] text-[#6b7280]">
                  Le cockpit super-admin distingue désormais la vue globale, la liste utilisateurs SaaS et la prospection pour éviter les mélanges de contexte.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" className="rounded-[18px] px-4 py-3 text-[12px]">
                  <Link to={SUPER_ADMIN_USERS_PATH}>
                    Ouvrir les utilisateurs
                    <ArrowRightIcon className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" className="rounded-[18px] px-4 py-3 text-[12px]">
                  <Link to={SUPER_ADMIN_PROSPECTION_PATH}>
                    Ouvrir la prospection
                    <ArrowRightIcon className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
              <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[12px] text-[#6b7280]">Pipeline comptes</div>
                      <div className="mt-2 text-[22px] font-semibold text-[#2d2d2d]">{formatCount(enrichedAccounts.length)}</div>
                    </div>
                    <UsersIcon className="h-5 w-5 text-[#6b7280]" />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getLifecycleBadgeClassName("active")}`}>Actifs · {formatCount(metrics.activeAccounts)}</span>
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getLifecycleBadgeClassName("onboarding")}`}>Onboarding · {formatCount(metrics.onboardingAccounts)}</span>
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getLifecycleBadgeClassName("workspace_ready")}`}>Workspace prêt · {formatCount(metrics.workspaceReadyAccounts)}</span>
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getLifecycleBadgeClassName("prospect")}`}>Prospects · {formatCount(metrics.prospects)}</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[12px] text-[#6b7280]">Billing</div>
                      <div className="mt-2 text-[22px] font-semibold text-[#2d2d2d]">{formatCount(metrics.activeSubscriptions)}</div>
                    </div>
                    <ShieldCheckIcon className="h-5 w-5 text-[#6b7280]" />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getBillingBadgeClassName("active")}`}>Actifs · {formatCount(metrics.activeSubscriptions)}</span>
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getBillingBadgeClassName("past_due")}`}>À risque · {formatCount(metrics.subscriptionsAtRisk)}</span>
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getBillingBadgeClassName("inactive")}`}>Espaces prêts · {formatCount(metrics.readyToImpersonate)}</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[12px] text-[#6b7280]">Prospection CRM</div>
                      <div className="mt-2 text-[22px] font-semibold text-[#2d2d2d]">{formatCount(metrics.contactedProspects)}</div>
                    </div>
                    <Building2Icon className="h-5 w-5 text-[#6b7280]" />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getBooleanBadgeClassName(true)}`}>Contactés · {formatCount(metrics.contactedProspects)}</span>
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getSourceBadgeClassName("merged")}`}>Imports fusionnés · {formatCount(metrics.importedProspects)}</span>
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getSourceBadgeClassName("import_only")}`}>Prospects purs · {formatCount(metrics.prospects)}</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-[14px] font-semibold text-[#2d2d2d]">Utilisateurs SaaS</div>
                      <p className="mt-1 text-[12px] text-[#6b7280]">Vue dédiée aux tenants, au billing, aux connexions récentes et au bouton Se connecter.</p>
                    </div>
                    <UsersIcon className="h-5 w-5 text-[#6b7280]" />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getLifecycleBadgeClassName("active")}`}>Actifs · {formatCount(metrics.activeAccounts)}</span>
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getBillingBadgeClassName("active")}`}>Billing ok · {formatCount(metrics.activeSubscriptions)}</span>
                  </div>
                  <Button asChild className="mt-5 rounded-[16px] bg-[#1f1838] px-4 py-2 text-[12px] text-white hover:bg-[#2b2252]">
                    <Link to={SUPER_ADMIN_USERS_PATH}>Voir les utilisateurs</Link>
                  </Button>
                </CardContent>
              </Card>

              <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-[14px] font-semibold text-[#2d2d2d]">Prospection</div>
                      <p className="mt-1 text-[12px] text-[#6b7280]">Vue dédiée au CSV, aux notes CRM et aux pastilles de suivi de conversion.</p>
                    </div>
                    <FileSpreadsheetIcon className="h-5 w-5 text-[#6b7280]" />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getSourceBadgeClassName("import_only")}`}>Leads · {formatCount(metrics.prospects)}</span>
                    <span className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getBooleanBadgeClassName(true)}`}>Contactés · {formatCount(metrics.contactedProspects)}</span>
                  </div>
                  <Button asChild className="mt-5 rounded-[16px] bg-[#1f1838] px-4 py-2 text-[12px] text-white hover:bg-[#2b2252]">
                    <Link to={SUPER_ADMIN_PROSPECTION_PATH}>Voir la prospection</Link>
                  </Button>
                </CardContent>
              </Card>
            </div>

            <Card className="mt-6 rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
              <CardContent className="p-4 sm:p-6">
                {isLoading ? (
                  <div className="flex min-h-[260px] items-center justify-center">
                    <div className="flex items-center gap-3 text-[12px] text-[#6b7280]">
                      <Spinner size="sm" />
                      Chargement des comptes…
                    </div>
                  </div>
                ) : errorMessage ? (
                  <div className="flex min-h-[260px] items-center justify-center">
                    <div className="text-center">
                      <div className="text-[14px] font-semibold text-[#2d2d2d]">Accès indisponible</div>
                      <p className="mt-2 text-[12px] text-[#6b7280]">{errorMessage}</p>
                    </div>
                  </div>
                ) : recentAccounts.length === 0 ? (
                  <div className="flex min-h-[260px] items-center justify-center">
                    <div className="text-center">
                      <div className="text-[14px] font-semibold text-[#2d2d2d]">Aucun compte trouvé</div>
                      <p className="mt-2 text-[12px] text-[#6b7280]">Ajoutez des comptes ou importez des prospects pour alimenter le cockpit.</p>
                    </div>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px] border border-gray-200 bg-white text-left">
                      <thead className="bg-gray-50">
                        <tr className="text-[11px] text-[#6b7280]">
                          <th className="px-4 py-3 font-medium">Compte</th>
                          <th className="px-4 py-3 font-medium">Segment</th>
                          <th className="px-4 py-3 font-medium">Statut</th>
                          <th className="px-4 py-3 font-medium">Billing</th>
                          <th className="px-4 py-3 font-medium text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentAccounts.map((account) => {
                          const billingStatus = account.billing_subscription_status ?? "inactive";
                          const canImpersonate = Boolean(account.org_id);
                          const isBusy = impersonatingAccountId === account.account_id;

                          return (
                            <tr key={account.account_id} className="border-t border-gray-100 text-[12px] text-[#2d2d2d]">
                              <td className="px-4 py-4 align-top">
                                <div className="font-semibold">{account.full_name ?? account.email ?? "Compte sans email"}</div>
                                <div className="mt-1 text-[#6b7280]">{account.email ?? "Email indisponible"}</div>
                                <div className="mt-1 text-[#6b7280]">Dernière activité : {formatDateTime(account.last_sign_in_at ?? account.created_at)}</div>
                              </td>
                              <td className="px-4 py-4 align-top">
                                <div className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getSourceBadgeClassName(account.source)}`}>
                                  {kindLabels[account.account_kind]}
                                </div>
                              </td>
                              <td className="px-4 py-4 align-top">
                                <div className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getLifecycleBadgeClassName(account.lifecycle_stage)}`}>
                                  {stageLabels[account.lifecycle_stage]}
                                </div>
                              </td>
                              <td className="px-4 py-4 align-top">
                                <div className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getBillingBadgeClassName(billingStatus)}`}>
                                  {getBillingStatusLabel(billingStatus)}
                                </div>
                              </td>
                              <td className="px-4 py-4 text-right align-top">
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="h-auto min-h-[38px] rounded-[14px] px-3 py-2 text-[12px] text-[#2d2d2d]"
                                  disabled={!canImpersonate || isBusy}
                                  onClick={() => handleImpersonation(account)}
                                  aria-label={`Se connecter à ${account.email ?? account.account_id}`}
                                >
                                  <LogInIcon className="mr-2 h-4 w-4" />
                                  {isBusy ? "Ouverture..." : "Se connecter"}
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        ) : (
          <>
            <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <h2 className="text-[20px] font-semibold text-[#2d2d2d]">{isUsersSection ? "Liste utilisateurs SaaS" : "Pipeline de prospection"}</h2>
                <p className="mt-1 text-[12px] text-[#6b7280]">
                  {isUsersSection
                    ? "Tableau dédié aux comptes clients existants avec billing, tenant et accès direct au dashboard client."
                    : "Tableau dédié aux leads et imports CSV, avec enrichissement CRM et statuts de suivi."}
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="inline-flex rounded-[18px] border border-gray-200 bg-white p-1">
                  {sectionNavigation.map((item) => (
                    <Link
                      key={item.path}
                      to={item.path}
                      className={`rounded-[14px] px-4 py-2 text-[12px] font-medium ${item.active ? "bg-[#1f1838] text-white" : "text-[#6b7280]"}`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>

                <div className="relative min-w-[280px]">
                  <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9ca3af]" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Rechercher par email, nom, org, jeu ou CRM"
                    className="w-full rounded-[18px] border border-gray-200 bg-white py-3 pl-10 pr-4 text-[12px] text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                  />
                </div>

                {isProspectsSection ? (
                  <>
                    <input
                      ref={csvInputRef}
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      onChange={handleCsvSelection}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-[18px] px-4 py-3 text-[12px]"
                      onClick={() => csvInputRef.current?.click()}
                    >
                      <UploadIcon className="mr-2 h-4 w-4" />
                      Importer un CSV
                    </Button>
                  </>
                ) : null}
              </div>
            </div>

            <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[12px] text-[#6b7280]">Segment courant</div>
                      <div className="mt-2 text-[22px] font-semibold text-[#2d2d2d]">{isUsersSection ? "Utilisateurs" : "Prospection"}</div>
                    </div>
                    <ShieldCheckIcon className="h-5 w-5 text-[#6b7280]" />
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[12px] text-[#6b7280]">Résultats visibles</div>
                      <div className="mt-2 text-[22px] font-semibold text-[#2d2d2d]">{formatCount(filteredAccounts.length)}</div>
                      <div className="mt-1 text-[12px] text-[#6b7280]">
                        {isUsersSection
                          ? `Page ${currentPage}/${totalPages} · ${formatCount((currentPage - 1) * USERS_PER_PAGE + 1)} à ${formatCount(
                              Math.min(filteredAccounts.length, currentPage * USERS_PER_PAGE),
                            )}`
                          : "Liste complète filtrée"}
                      </div>
                    </div>
                    <UsersIcon className="h-5 w-5 text-[#6b7280]" />
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[12px] text-[#6b7280]">{isUsersSection ? "Espaces prêts" : "Prospects contactés"}</div>
                      <div className="mt-2 text-[22px] font-semibold text-[#2d2d2d]">
                        {formatCount(isUsersSection ? metrics.readyToImpersonate : metrics.contactedProspects)}
                      </div>
                    </div>
                    <Building2Icon className="h-5 w-5 text-[#6b7280]" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {csvSummary && isProspectsSection ? (
              <Card className="mb-6 rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
                <CardContent className="p-5">
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-[14px] font-semibold text-[#2d2d2d]">
                        <FileSpreadsheetIcon className="h-4 w-4" />
                        Prévisualisation import CSV
                      </div>
                      <p className="mt-1 text-[12px] text-[#6b7280]">
                        {csvFileName ?? "Fichier CSV"} · {formatCount(csvSummary.totalRows)} lignes, {formatCount(csvSummary.newImports)} créations,{" "}
                        {formatCount(csvSummary.updates)} mises à jour, {formatCount(csvSummary.matchedExistingAccounts)} rapprochements avec des comptes existants.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="rounded-[16px] px-4 py-2 text-[12px]"
                        onClick={() => {
                          setCsvDrafts([]);
                          setCsvSummary(null);
                          setCsvFileName(null);
                        }}
                      >
                        <XIcon className="mr-2 h-4 w-4" />
                        Annuler
                      </Button>
                      <Button
                        type="button"
                        className="rounded-[16px] bg-[#1f1838] px-4 py-2 text-[12px] text-white hover:bg-[#2b2252]"
                        disabled={isMergingCsv}
                        onClick={() => handleMergeCsv().catch(() => null)}
                      >
                        {isMergingCsv ? <Spinner size="sm" /> : <UploadIcon className="mr-2 h-4 w-4" />}
                        Fusionner le CSV
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[720px] border border-gray-200 bg-white text-left text-[12px]">
                      <thead className="bg-gray-50 text-[11px] text-[#6b7280]">
                        <tr>
                          <th className="px-3 py-2 font-medium">Email</th>
                          <th className="px-3 py-2 font-medium">Nom</th>
                          <th className="px-3 py-2 font-medium">Téléphone</th>
                          <th className="px-3 py-2 font-medium">Entreprise</th>
                          <th className="px-3 py-2 font-medium">Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {csvDrafts.slice(0, 5).map((draft) => (
                          <tr key={draft.email} className="border-t border-gray-100">
                            <td className="px-3 py-2">{draft.email}</td>
                            <td className="px-3 py-2">{draft.full_name ?? "—"}</td>
                            <td className="px-3 py-2">{draft.phone ?? "—"}</td>
                            <td className="px-3 py-2">{draft.company ?? "—"}</td>
                            <td className="px-3 py-2">{draft.notes ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {selectedAccount && editForm ? (
              <Card className="mb-6 rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
                <CardContent className="p-5">
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div>
                      <div className="text-[14px] font-semibold text-[#2d2d2d]">
                        Édition détail compte — {selectedAccount.email ?? selectedAccount.account_id}
                      </div>
                      <p className="mt-1 text-[12px] text-[#6b7280]">
                        Source : {selectedAccount.source === "merged" ? "Compte + import fusionnés" : selectedAccount.source === "import_only" ? "Import CSV" : "Compte auth"}.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-9 w-9 rounded-full"
                      onClick={() => {
                        setSelectedAccount(null);
                        setEditForm(null);
                      }}
                      aria-label="Fermer l'édition"
                    >
                      <XIcon className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <label className="block text-[12px] text-[#6b7280]">
                      Nom complet
                      <input
                        value={editForm.fullName}
                        onChange={(event) => setEditForm((current) => (current ? { ...current, fullName: event.target.value } : current))}
                        className="mt-1 w-full rounded-[16px] border border-gray-200 bg-white px-4 py-3 text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                      />
                    </label>

                    <label className="block text-[12px] text-[#6b7280]">
                      Téléphone
                      <input
                        value={editForm.phone}
                        onChange={(event) => setEditForm((current) => (current ? { ...current, phone: event.target.value } : current))}
                        className="mt-1 w-full rounded-[16px] border border-gray-200 bg-white px-4 py-3 text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                      />
                    </label>

                    {selectedAccount.source !== "import_only" ? (
                      <>
                        <label className="block text-[12px] text-[#6b7280]">
                          Rôle app
                          <select
                            value={editForm.role}
                            onChange={(event) =>
                              setEditForm((current) =>
                                current ? { ...current, role: event.target.value === "admin" ? "admin" : "user" } : current,
                              )
                            }
                            className="mt-1 w-full rounded-[16px] border border-gray-200 bg-white px-4 py-3 text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                          >
                            <option value="user">user</option>
                            <option value="admin">admin</option>
                          </select>
                        </label>

                        <label className="block text-[12px] text-[#6b7280]">
                          Nom du tenant
                          <input
                            value={editForm.orgName}
                            onChange={(event) => setEditForm((current) => (current ? { ...current, orgName: event.target.value } : current))}
                            className="mt-1 w-full rounded-[16px] border border-gray-200 bg-white px-4 py-3 text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                          />
                        </label>
                      </>
                    ) : null}

                    <label className="block text-[12px] text-[#6b7280]">
                      Entreprise / signal CRM
                      <input
                        value={editForm.company}
                        onChange={(event) => setEditForm((current) => (current ? { ...current, company: event.target.value } : current))}
                        className="mt-1 w-full rounded-[16px] border border-gray-200 bg-white px-4 py-3 text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                      />
                    </label>

                    <label className="block text-[12px] text-[#6b7280] md:col-span-2">
                      Notes
                      <textarea
                        value={editForm.notes}
                        onChange={(event) => setEditForm((current) => (current ? { ...current, notes: event.target.value } : current))}
                        rows={4}
                        className="mt-1 w-full rounded-[16px] border border-gray-200 bg-white px-4 py-3 text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                      />
                    </label>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      className="rounded-[16px] bg-[#1f1838] px-4 py-2 text-[12px] text-white hover:bg-[#2b2252]"
                      disabled={isSaving}
                      onClick={() => handleSaveDetails().catch(() => null)}
                    >
                      {isSaving ? <Spinner size="sm" /> : <SaveIcon className="mr-2 h-4 w-4" />}
                      Enregistrer les changements
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-[16px] px-4 py-2 text-[12px]"
                      onClick={() => {
                        setSelectedAccount(null);
                        setEditForm(null);
                      }}
                    >
                      Annuler
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
              <CardContent className="p-4 sm:p-6">
                {isLoading ? (
                  <div className="flex min-h-[280px] items-center justify-center">
                    <div className="flex items-center gap-3 text-[12px] text-[#6b7280]">
                      <Spinner size="sm" />
                      Chargement des comptes…
                    </div>
                  </div>
                ) : errorMessage ? (
                  <div className="flex min-h-[280px] items-center justify-center">
                    <div className="text-center">
                      <div className="text-[14px] font-semibold text-[#2d2d2d]">Accès indisponible</div>
                      <p className="mt-2 text-[12px] text-[#6b7280]">{errorMessage}</p>
                    </div>
                  </div>
                ) : filteredAccounts.length === 0 ? (
                  <div className="flex min-h-[280px] items-center justify-center">
                    <div className="text-center">
                      <div className="text-[14px] font-semibold text-[#2d2d2d]">Aucun compte trouvé</div>
                      <p className="mt-2 text-[12px] text-[#6b7280]">Ajustez la recherche pour afficher un autre portefeuille.</p>
                    </div>
                  </div>
                ) : (
                  <div>
                    {isUsersSection ? (
                      <div className="mb-4 flex flex-col gap-3 rounded-[18px] border border-gray-200 bg-white px-4 py-3 text-[12px] text-[#6b7280] sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          Affichage de <span className="font-semibold text-[#2d2d2d]">{formatCount((currentPage - 1) * USERS_PER_PAGE + 1)}</span> à{" "}
                          <span className="font-semibold text-[#2d2d2d]">{formatCount(Math.min(currentPage * USERS_PER_PAGE, filteredAccounts.length))}</span> sur{" "}
                          <span className="font-semibold text-[#2d2d2d]">{formatCount(filteredAccounts.length)}</span> utilisateurs
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            className="rounded-[14px] px-3 py-2 text-[12px]"
                            disabled={currentPage === 1}
                            onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                          >
                            Précédent
                          </Button>
                          {visiblePageNumbers.map((pageNumber) => (
                            <Button
                              key={pageNumber}
                              type="button"
                              variant={pageNumber === currentPage ? "default" : "outline"}
                              className={`rounded-[14px] px-3 py-2 text-[12px] ${pageNumber === currentPage ? "bg-[#1f1838] text-white hover:bg-[#2b2252]" : ""}`}
                              onClick={() => setCurrentPage(pageNumber)}
                            >
                              {pageNumber}
                            </Button>
                          ))}
                          <Button
                            type="button"
                            variant="outline"
                            className="rounded-[14px] px-3 py-2 text-[12px]"
                            disabled={currentPage === totalPages}
                            onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                          >
                            Suivant
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[1180px] border border-gray-200 bg-white text-left">
                        <thead className="bg-gray-50">
                          <tr className="text-[11px] text-[#6b7280]">
                            <th className="px-4 py-3 font-medium">Compte</th>
                            <th className="px-4 py-3 font-medium">Statut</th>
                            <th className="px-4 py-3 font-medium">Tenant</th>
                            <th className="px-4 py-3 font-medium">Jeu principal</th>
                            <th className="px-4 py-3 font-medium">Billing</th>
                            <th className="px-4 py-3 font-medium">CRM</th>
                            <th className="px-4 py-3 font-medium">Dernière activité</th>
                            <th className="px-4 py-3 font-medium text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedAccounts.map((account) => {
                            const canImpersonate = Boolean(account.org_id);
                            const isBusy = impersonatingAccountId === account.account_id;
                            const billingStatus = account.billing_subscription_status ?? "inactive";
                            const planBadge = getPlanBadge({
                              subscriptionStatus: billingStatus,
                              billingInterval: account.billing_interval ?? null,
                            });
                            const nextBillingIso = computeNextBillingDate(
                              account.billing_next_billing_at ?? null,
                              account.billing_interval ?? null,
                            );

                            return (
                              <tr key={account.account_id} className="border-t border-gray-100 text-[12px] text-[#2d2d2d]">
                                <td className="px-4 py-4 align-top">
                                  <div className="font-semibold">{account.full_name ?? account.email ?? "Compte sans email"}</div>
                                  <div className="mt-1 text-[#6b7280]">{account.email ?? "Email indisponible"}</div>
                                  <div className="mt-2 inline-flex rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-700">
                                    {kindLabels[account.account_kind]}
                                  </div>
                                </td>

                                <td className="px-4 py-4 align-top">
                                  <div className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getLifecycleBadgeClassName(account.lifecycle_stage)}`}>
                                    {stageLabels[account.lifecycle_stage]}
                                  </div>
                                </td>

                                <td className="px-4 py-4 align-top">
                                  <div className="font-medium">{account.org_name ?? "Aucune organisation"}</div>
                                  <div className="mt-1 text-[#6b7280]">Rôle membership : {account.membership_role ?? "—"}</div>
                                </td>

                                <td className="px-4 py-4 align-top">
                                  <div className="font-medium">{account.primary_game_name ?? "Jeu par défaut à créer si besoin"}</div>
                                  <div className="mt-1 text-[#6b7280]">{account.primary_game_id ?? "Aucun jeu détecté"}</div>
                                </td>

                                <td className="px-4 py-4 align-top">
                                  {planBadge ? (
                                    <div className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${planBadge.className}`}>
                                      {planBadge.label}
                                    </div>
                                  ) : (
                                    <div className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium ${getBillingBadgeClassName(billingStatus)}`}>
                                      {getBillingStatusLabel(billingStatus)}
                                    </div>
                                  )}
                                  <div className="mt-1 text-[#6b7280]">
                                    {formatBillingAmount(account.billing_amount_cents ?? null, "eur")}
                                    {account.billing_interval ? ` · ${getBillingIntervalLabel(account.billing_interval)}` : ""}
                                  </div>
                                  <div className="mt-1 text-[#6b7280]">
                                    Prochaine échéance : {formatBillingDateLabel(nextBillingIso ?? account.billing_next_billing_at ?? null)}
                                  </div>
                                </td>

                                <td className="px-4 py-4 align-top">
                                  {isProspectsSection ? (
                                    <button
                                      type="button"
                                      onClick={() => void toggleContacted(account)}
                                      aria-pressed={account.contacted}
                                      aria-label={
                                        account.contacted
                                          ? `Marquer ${account.email ?? account.account_id} comme non contacté`
                                          : `Marquer ${account.email ?? account.account_id} comme contacté`
                                      }
                                      className={`inline-flex rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                                        account.contacted
                                          ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                      }`}
                                    >
                                      {account.contacted ? "Contacté" : "Non contacté"}
                                    </button>
                                  ) : (
                                    <span className="text-[12px] text-[#6b7280]">—</span>
                                  )}
                                </td>

                                <td className="px-4 py-4 align-top">
                                  <div className="font-medium">Connexion : {formatDateTime(account.last_sign_in_at)}</div>
                                  <div className="mt-1 text-[#6b7280]">Org créée : {formatDateTime(account.org_created_at)}</div>
                                </td>

                                <td className="px-4 py-4 text-right align-top">
                                  <div className="flex justify-end gap-2">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      className="h-9 w-9 rounded-[14px] p-0 text-[#2d2d2d]"
                                      onClick={() => selectAccountForEdition(account)}
                                      aria-label={`Modifier ${account.email ?? account.account_id}`}
                                      title={`Modifier ${account.email ?? account.account_id}`}
                                    >
                                      <PencilLineIcon className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      className="h-9 w-9 rounded-[14px] p-0 text-[#2d2d2d]"
                                      disabled={!canImpersonate || isBusy}
                                      onClick={() => handleImpersonation(account)}
                                      aria-label={`Se connecter à ${account.email ?? account.account_id}`}
                                      title={isBusy ? "Ouverture..." : `Se connecter à ${account.email ?? account.account_id}`}
                                    >
                                      <LogInIcon className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </PremiumPage>
  );
};

/**
 * Affiche le tableau de bord global du cockpit super-admin.
 *
 * @returns {JSX.Element} Vue overview séparée des listes utilisateurs et prospects.
 * @throws {Error} Si utilisé hors des providers requis.
 * @example
 * <SuperAdminDashboard />
 */
export const SuperAdminDashboard = (): JSX.Element => {
  return <SuperAdminWorkspace section="overview" />;
};
