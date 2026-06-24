import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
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
import { useNavigate, useSearchParams } from "react-router-dom";
import { PremiumHero, PremiumPage, PremiumStat } from "../components/PremiumPage";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { Spinner } from "../components/ui/spinner";
import { useTheme } from "../contexts/ThemeContext";
import { useAuth } from "../hooks/useAuth";
import { ensureDefaultGameForOrg } from "../lib/gamesBootstrap";
import { DASHBOARD_PATH } from "../lib/routes";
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

type SuperAdminTab = "saas" | "prospects";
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
 * Affiche la vue super-admin des comptes SaaS/prospects et l’entrée d’impersonation org/jeu.
 *
 * @returns {JSX.Element} Cockpit réservé à `paul@revyu.co`.
 * @throws {Error} Si le composant est rendu hors `Router`, `ThemeProvider` ou `AuthProvider`.
 * @example
 * <SuperAdminDashboard />
 */
export const SuperAdminDashboard = (): JSX.Element => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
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
  const activeTab: SuperAdminTab = searchParams.get("tab") === "prospects" ? "prospects" : "saas";
  const activeImpersonation =
    typeof window === "undefined" ? null : readSuperAdminImpersonation(window.localStorage);

  const handleTabChange = useCallback(
    (tab: SuperAdminTab) => {
      const nextParams = new URLSearchParams(searchParams);
      if (tab === "prospects") {
        nextParams.set("tab", "prospects");
      } else {
        nextParams.delete("tab");
      }
      setSearchParams(nextParams, { replace: true });
    },
    [searchParams, setSearchParams],
  );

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

  const filteredAccounts = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();
    return enrichedAccounts.filter((account) => {
      const matchesTab = isAccountInKind(account, activeTab === "saas" ? "saas_user" : "prospect");
      if (!matchesTab) return false;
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
      ].some((value) => safeTrim(value)?.toLowerCase().includes(normalizedSearch));
    });
  }, [activeTab, enrichedAccounts, searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchTerm]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(filteredAccounts.length / USERS_PER_PAGE)),
    [filteredAccounts.length],
  );

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, totalPages));
  }, [totalPages]);

  const paginatedAccounts = useMemo(() => {
    const startIndex = (currentPage - 1) * USERS_PER_PAGE;
    return filteredAccounts.slice(startIndex, startIndex + USERS_PER_PAGE);
  }, [currentPage, filteredAccounts]);

  const visiblePageNumbers = useMemo(() => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index + 1);
    if (currentPage <= 3) return [1, 2, 3, 4, 5];
    if (currentPage >= totalPages - 2) return [totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    return [currentPage - 2, currentPage - 1, currentPage, currentPage + 1, currentPage + 2];
  }, [currentPage, totalPages]);

  const metrics = useMemo(() => {
    const saasUsers = enrichedAccounts.filter((account) => account.account_kind === "saas_user");
    const prospects = enrichedAccounts.filter((account) => account.account_kind === "prospect");
    const activeAccounts = enrichedAccounts.filter((account) => account.lifecycle_stage === "active");
    const readyToImpersonate = enrichedAccounts.filter((account) => account.org_id && account.primary_game_id);
    const importedProspects = enrichedAccounts.filter((account) => account.source !== "auth_user");

    return {
      saasUsers: saasUsers.length,
      prospects: prospects.length,
      activeAccounts: activeAccounts.length,
      readyToImpersonate: readyToImpersonate.length,
      importedProspects: importedProspects.length,
    };
  }, [enrichedAccounts]);

  const handleImpersonation = useCallback(
    async (account: EnrichedSuperAdminAccount) => {
      if (typeof window === "undefined") return;
      if (!isSupabaseConfigured || !supabase) {
        setActionErrorMessage("Supabase est requis pour ouvrir une impersonation.");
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
        handleTabChange("prospects");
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

  return (
    <PremiumPage>
      <PremiumHero
        eyebrow="Administration Revyu"
        title="Utilisateurs et prospection"
        description="Vue centralisée des comptes SaaS et prospects avec édition, recherche et entrée d’impersonation pour assister les clients."
        badge={activeImpersonation ? `Impersonation active : ${activeImpersonation.orgName ?? activeImpersonation.accountEmail ?? "tenant"}` : "Mode supervision"}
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
          <PremiumStat label="Utilisateurs" value={formatCount(metrics.saasUsers)} hint="Comptes avec organisation rattachée" />
          <PremiumStat label="Prospects" value={formatCount(metrics.prospects)} hint="Comptes encore sans tenant exploitable" />
          <PremiumStat label="Actifs" value={formatCount(metrics.activeAccounts)} hint="Onboarding finalisé" />
          <PremiumStat
            label="Imports fusionnés"
            value={formatCount(metrics.importedProspects)}
            hint="Prospects enrichis via import CSV ou merge manuel"
          />
        </div>
      </PremiumHero>

      <div className="rounded-[28px] border border-white/70 bg-[#F4F4F4] p-4 sm:p-6">
        <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h2 className="text-[20px] font-semibold text-[#2d2d2d]">Tableau de bord admin</h2>
            <p className="mt-1 text-[12px] text-[#6b7280]">
              La classification est calculée depuis les tables existantes `auth.users`, `profiles`, `memberships`, `orgs` et `games`.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="inline-flex rounded-[18px] border border-gray-200 bg-white p-1">
              <button
                type="button"
                className={`rounded-[14px] px-4 py-2 text-[12px] font-medium ${
                  activeTab === "saas" ? "bg-[#1f1838] text-white" : "text-[#6b7280]"
                }`}
                onClick={() => handleTabChange("saas")}
              >
                Utilisateurs
              </button>
              <button
                type="button"
                className={`rounded-[14px] px-4 py-2 text-[12px] font-medium ${
                  activeTab === "prospects" ? "bg-[#1f1838] text-white" : "text-[#6b7280]"
                }`}
                onClick={() => handleTabChange("prospects")}
              >
                Prospection
              </button>
            </div>

            <div className="relative min-w-[280px]">
              <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9ca3af]" />
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Rechercher par email, nom, org ou jeu"
                className="w-full rounded-[18px] border border-gray-200 bg-white py-3 pl-10 pr-4 text-[12px] text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
              />
            </div>

            {activeTab === "prospects" ? (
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
                  <div className="mt-2 text-[22px] font-semibold text-[#2d2d2d]">
                    {activeTab === "saas" ? "Utilisateurs" : "Prospection"}
                  </div>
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
                    {activeTab === "saas"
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
                  <div className="text-[12px] text-[#6b7280]">Espaces prêts</div>
                  <div className="mt-2 text-[22px] font-semibold text-[#2d2d2d]">{formatCount(metrics.readyToImpersonate)}</div>
                </div>
                <Building2Icon className="h-5 w-5 text-[#6b7280]" />
              </div>
            </CardContent>
          </Card>
        </div>

        {actionErrorMessage ? <div className="mb-4 text-[12px] font-medium text-[#b42318]">{actionErrorMessage}</div> : null}

        {csvSummary && activeTab === "prospects" ? (
          <Card className="mb-6 rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
            <CardContent className="p-5">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[#2d2d2d]">
                    <FileSpreadsheetIcon className="h-4 w-4" />
                    Prévisualisation import CSV
                  </div>
                  <p className="mt-1 text-[12px] text-[#6b7280]">
                    {csvFileName ?? "Fichier CSV"} · {formatCount(csvSummary.totalRows)} lignes, {formatCount(csvSummary.newImports)} créations,
                    {" "}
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
                    onChange={(event) => setEditForm((current) => current ? { ...current, fullName: event.target.value } : current)}
                    className="mt-1 w-full rounded-[16px] border border-gray-200 bg-white px-4 py-3 text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                  />
                </label>

                <label className="block text-[12px] text-[#6b7280]">
                  Téléphone
                  <input
                    value={editForm.phone}
                    onChange={(event) => setEditForm((current) => current ? { ...current, phone: event.target.value } : current)}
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
                        onChange={(event) => setEditForm((current) => current ? { ...current, orgName: event.target.value } : current)}
                        className="mt-1 w-full rounded-[16px] border border-gray-200 bg-white px-4 py-3 text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                      />
                    </label>
                  </>
                ) : null}

                <label className="block text-[12px] text-[#6b7280]">
                  Entreprise / signal CRM
                  <input
                    value={editForm.company}
                    onChange={(event) => setEditForm((current) => current ? { ...current, company: event.target.value } : current)}
                    className="mt-1 w-full rounded-[16px] border border-gray-200 bg-white px-4 py-3 text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                  />
                </label>

                <label className="block text-[12px] text-[#6b7280] md:col-span-2">
                  Notes
                  <textarea
                    value={editForm.notes}
                    onChange={(event) => setEditForm((current) => current ? { ...current, notes: event.target.value } : current)}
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
                  <p className="mt-2 text-[12px] text-[#6b7280]">
                    Ajustez la recherche ou changez de segment pour afficher un autre portefeuille.
                  </p>
                </div>
              </div>
            ) : (
              <div>
                {activeTab === "saas" ? (
                  <div className="mb-4 flex flex-col gap-3 rounded-[18px] border border-gray-200 bg-white px-4 py-3 text-[12px] text-[#6b7280] sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      Affichage de <span className="font-semibold text-[#2d2d2d]">{formatCount((currentPage - 1) * USERS_PER_PAGE + 1)}</span> à{" "}
                      <span className="font-semibold text-[#2d2d2d]">
                        {formatCount(Math.min(currentPage * USERS_PER_PAGE, filteredAccounts.length))}
                      </span>{" "}
                      sur <span className="font-semibold text-[#2d2d2d]">{formatCount(filteredAccounts.length)}</span> utilisateurs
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
                          className={`rounded-[14px] px-3 py-2 text-[12px] ${
                            pageNumber === currentPage ? "bg-[#1f1838] text-white hover:bg-[#2b2252]" : ""
                          }`}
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
                <table className="w-full min-w-[980px] border border-gray-200 bg-white text-left">
                  <thead className="bg-gray-50">
                    <tr className="text-[11px] text-[#6b7280]">
                      <th className="px-4 py-3 font-medium">Compte</th>
                      <th className="px-4 py-3 font-medium">Statut</th>
                      <th className="px-4 py-3 font-medium">Tenant</th>
                      <th className="px-4 py-3 font-medium">Jeu principal</th>
                      <th className="px-4 py-3 font-medium">CRM</th>
                      <th className="px-4 py-3 font-medium">Dernière activité</th>
                      <th className="px-4 py-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(activeTab === "saas" ? paginatedAccounts : filteredAccounts).map((account) => {
                      const canImpersonate = Boolean(account.org_id);
                      const isBusy = impersonatingAccountId === account.account_id;

                      return (
                        <tr key={account.account_id} className="border-t border-gray-100 text-[12px] text-[#2d2d2d]">
                          <td className="px-4 py-4 align-top">
                            <div className="font-semibold">{account.full_name ?? account.email ?? "Compte sans email"}</div>
                            <div className="mt-1 text-[#6b7280]">{account.email ?? "Email indisponible"}</div>
                            <div className="mt-2 text-[#6b7280]">
                              {kindLabels[account.account_kind]} · créé le {formatDateTime(account.created_at)}
                            </div>
                            <div className="mt-1 text-[#6b7280]">
                              Téléphone : {account.phone ?? "—"} · rôle : {account.role ?? "user"}
                            </div>
                          </td>

                          <td className="px-4 py-4 align-top">
                            <div className="font-medium">{stageLabels[account.lifecycle_stage]}</div>
                            <div className="mt-1 text-[#6b7280]">
                              Vérif. téléphone : {account.phone_verified_at ? "Oui" : "Non"}
                            </div>
                            <div className="mt-1 text-[#6b7280]">
                              Onboarding : {account.onboarding_completed_at ? "Terminé" : "À finaliser"}
                            </div>
                          </td>

                          <td className="px-4 py-4 align-top">
                            <div className="font-medium">{account.org_name ?? "Aucune organisation"}</div>
                            <div className="mt-1 text-[#6b7280]">Rôle membership : {account.membership_role ?? "—"}</div>
                            <div className="mt-1 text-[#6b7280]">
                              Players : {formatCount(account.players_count)} · Spins : {formatCount(account.spins_count)}
                            </div>
                          </td>

                          <td className="px-4 py-4 align-top">
                            <div className="font-medium">{account.primary_game_name ?? "Jeu par défaut à créer si besoin"}</div>
                            <div className="mt-1 text-[#6b7280]">{account.primary_game_id ?? "Aucun jeu détecté"}</div>
                          </td>

                          <td className="px-4 py-4 align-top">
                            <div className="font-medium">{account.company ?? "—"}</div>
                            <div className="mt-1 text-[#6b7280]">{account.notes ?? "Aucune note CRM"}</div>
                            <div className="mt-1 text-[#6b7280]">
                              Source : {account.source === "merged" ? "fusion" : account.source === "import_only" ? "csv" : "auth"}
                            </div>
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
                                className="h-auto min-h-[38px] rounded-[14px] px-3 py-2 text-[12px] text-[#2d2d2d]"
                                onClick={() => selectAccountForEdition(account)}
                                aria-label={`Modifier ${account.email ?? account.account_id}`}
                              >
                                <PencilLineIcon className="mr-2 h-4 w-4" />
                                Modifier
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                className="h-auto min-h-[38px] rounded-[14px] px-3 py-2 text-[12px] text-[#2d2d2d]"
                                disabled={!canImpersonate || isBusy}
                                onClick={() => handleImpersonation(account)}
                                aria-label={`Impersoner ${account.email ?? account.account_id}`}
                              >
                                <LogInIcon className="mr-2 h-4 w-4" />
                                {isBusy ? "Ouverture..." : "Impersoner"}
                              </Button>
                            </div>
                            {!canImpersonate ? (
                              <div className="mt-2 text-[11px] text-[#9ca3af]">Aucun tenant exploitable pour l’instant.</div>
                            ) : null}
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
      </div>
    </PremiumPage>
  );
};
