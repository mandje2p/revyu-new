import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SearchIcon, RefreshCwIcon, TrophyIcon, UsersIcon, GiftIcon, Trash2Icon } from "lucide-react";
import { useTheme } from "../contexts/ThemeContext";
import { useLanguage } from "../contexts/LanguageContext";
import { useAuth } from "../hooks/useAuth";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { PremiumHero, PremiumPage } from "../components/PremiumPage";
import { Spinner } from "../components/ui/spinner";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import {
  deletePlayerForCurrentOrg,
  filterUsersWithGains,
  loadUsersWithGains,
  usersToCsv,
  type JoinedAtDateRange,
  type UserGainFilter,
  type UserWithGains,
} from "../lib/users";

type JoinedAtPeriodPreset = "currentMonth" | "previousMonth" | "custom";

const USERS_PER_PAGE = 25;

/**
 * Détecte si l'UI doit afficher la variante desktop des filtres et du tableau utilisateurs.
 *
 * @returns {boolean} `true` à partir du breakpoint `lg` (1024px), sinon `false`.
 * @throws {never} Ne lève pas d'erreur ; retourne `true` côté SSR.
 * @example
 * const isDesktop = readIsDesktopViewport();
 */
const readIsDesktopViewport = (): boolean => {
  if (typeof window === "undefined") return true;
  if (typeof window.matchMedia === "function") return window.matchMedia("(min-width: 1024px)").matches;
  return window.innerWidth >= 1024;
};

/**
 * Ajoute un nombre de jours à une date (copie non mutante).
 *
 * @param {Date} date Date de référence.
 * @param {number} days Nombre de jours à ajouter (peut être négatif).
 * @returns {Date} Nouvelle date décalée.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * addDays(new Date("2026-06-01T00:00:00.000Z"), 1); // 2026-06-02...
 */
const addDays = (date: Date, days: number): Date => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

/**
 * Parse une valeur d'input type="date" (YYYY-MM-DD) en Date locale à minuit.
 *
 * @param {string} value Valeur brute de l'input.
 * @returns {Date | null} Date locale ou `null` si vide/invalide.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * parseDateInput("2026-06-19"); // Date locale 19/06/2026 00:00
 */
const parseDateInput = (value: string): Date | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const date = new Date(`${trimmed}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  return date;
};

/**
 * Télécharge un CSV en générant un Blob + URL locale et en simulant un clic sur un lien.
 *
 * @param {string} filename Nom de fichier proposé au téléchargement.
 * @param {string} csvContent Contenu CSV (UTF-8).
 * @returns {void}
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * downloadCsv("export.csv", "a,b\\r\\n1,2");
 */
const downloadCsv = (filename: string, csvContent: string): void => {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

/**
 * Formate une date ISO en libellé FR compact pour la page utilisateurs.
 *
 * @param {string | null} value Date ISO Supabase.
 * @returns {string} Libellé localisé ou fallback si absent.
 * @throws {never} Ne lève pas d'erreur ; retourne "—" si la valeur est absente/invalide.
 * @example
 * formatDateLabel("2026-06-16T10:00:00.000Z"); // "16 juin 2026"
 */
const formatDateLabel = (value: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(date);
};

/**
 * Formate une date ISO en libellé FR avec heure pour les événements de gain/remise.
 *
 * @param {string | null} value Date ISO Supabase.
 * @returns {string} Date + heure locale ou fallback si absent.
 * @throws {never} Ne lève pas d'erreur ; retourne "—" si la valeur est absente/invalide.
 * @example
 * formatDateTimeLabel("2026-06-16T10:05:00.000Z"); // "16 juin 2026 à 12:05"
 */
const formatDateTimeLabel = (value: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date).replace(",", " à");
};

/**
 * Extrait un message d'erreur Supabase (ou générique) sans exposer d'informations sensibles.
 *
 * @param {unknown} error Erreur capturée lors d'un appel Supabase.
 * @param {string} fallback Message générique si aucun libellé exploitable n'est disponible.
 * @returns {string} Message safe à afficher à l'utilisateur.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * resolveSupabaseErrorMessage({ message: "JWT expired" }, "Erreur"); // "JWT expired"
 */
const resolveSupabaseErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message.trim();
  }
  return fallback;
};

/**
 * Construit le texte de confirmation affiché avant une suppression définitive de joueur.
 *
 * @param {UserWithGains} user Joueur ciblé dans l'interface.
 * @returns {string} Message de confirmation explicite avec rappel de l'action irréversible.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * buildDeletePlayerConfirmationMessage({ id: "p1", displayName: "Marie", email: null, phone: null, joinedAt: "...", totalGains: 0, redeemedGains: 0, lastGainLabel: "Aucun gain", lastGainAt: null, lastGainRedeemed: false, lastGainRedeemedAt: null });
 */
const buildDeletePlayerConfirmationMessage = (user: UserWithGains): string =>
  `Supprimer définitivement ${user.displayName} ? Cette action supprime le joueur de Supabase et laisse les cascades existantes nettoyer les données liées.`;

/**
 * Page utilisateurs : charge les joueurs de l'organisation, propose recherche/filtres, suppression admin et expose les gains Supabase.
 *
 * @returns {JSX.Element} Vue liste des utilisateurs enrichie par les gains.
 * @throws {Error} Si le composant est rendu hors `ThemeProvider` ou `AuthProvider`.
 * @example
 * <Users />
 */
export const Users = (): JSX.Element => {
  const { currentTheme } = useTheme();
  const { t } = useLanguage();
  const { user } = useAuth();
  const [users, setUsers] = useState<UserWithGains[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [gainFilter, setGainFilter] = useState<UserGainFilter>("all");
  const [joinedAtPreset, setJoinedAtPreset] = useState<JoinedAtPeriodPreset>("currentMonth");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionErrorMessage, setActionErrorMessage] = useState<string | null>(null);
  const [deletingPlayerId, setDeletingPlayerId] = useState<string | null>(null);
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() => readIsDesktopViewport());
  const isMountedRef = useRef(true);

  const refreshUsers = useCallback(
    async (options?: { preserveUsersOnError?: boolean }) => {
      const preserveUsersOnError = options?.preserveUsersOnError ?? false;

      if (!user?.id) {
        if (!isMountedRef.current) return;
        setUsers([]);
        setIsLoading(false);
        setErrorMessage("Aucun utilisateur connecté.");
        return;
      }

      if (!isSupabaseConfigured || !supabase) {
        if (!isMountedRef.current) return;
        setUsers([]);
        setIsLoading(false);
        setErrorMessage("Connectez Supabase pour charger la liste des utilisateurs.");
        return;
      }

      if (isMountedRef.current) {
        setIsLoading(true);
        setErrorMessage(null);
      }

      try {
        const nextUsers = await loadUsersWithGains(supabase, user.id);
        if (!isMountedRef.current) return;
        setUsers(nextUsers);
      } catch (error) {
        if (!isMountedRef.current) return;
        if (!preserveUsersOnError) setUsers([]);
        setErrorMessage(resolveSupabaseErrorMessage(error, "Impossible de charger les utilisateurs depuis Supabase."));
      } finally {
        if (isMountedRef.current) setIsLoading(false);
      }
    },
    [user?.id],
  );

  useEffect(() => {
    isMountedRef.current = true;
    refreshUsers().catch(() => null);

    return () => {
      isMountedRef.current = false;
    };
  }, [refreshUsers]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const updateViewport = () => setIsDesktopViewport(readIsDesktopViewport());
    updateViewport();

    if (typeof window.matchMedia === "function") {
      const mediaQuery = window.matchMedia("(min-width: 1024px)");
      const handleChange = () => updateViewport();
      mediaQuery.addEventListener?.("change", handleChange);
      window.addEventListener("resize", handleChange);
      return () => {
        mediaQuery.removeEventListener?.("change", handleChange);
        window.removeEventListener("resize", handleChange);
      };
    }

    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  const gainFilterOptions = useMemo(
    () => [
      { value: "all" as const, label: t('users.filterAll') },
      { value: "withGains" as const, label: t('users.filterWithGains') },
      { value: "withoutGains" as const, label: t('users.filterWithoutGains') },
      { value: "redeemed" as const, label: t('users.filterRedeemed') },
    ],
    [t]
  );

  const joinedAtPeriodOptions = useMemo(
    () => [
      { value: "currentMonth" as const, label: t('users.periodCurrent') },
      { value: "previousMonth" as const, label: t('users.periodPrevious') },
      { value: "custom" as const, label: t('users.periodCustom') },
    ],
    [t]
  );

  const joinedAtRange = useMemo<JoinedAtDateRange | null>(() => {
    const now = new Date();
    if (joinedAtPreset === "currentMonth") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      const endExclusive = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0);
      return { start, endExclusive };
    }

    if (joinedAtPreset === "previousMonth") {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      const endExclusive = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      return { start, endExclusive };
    }

    const start = parseDateInput(customStart);
    const end = parseDateInput(customEnd);
    if (!start || !end) return null;
    if (start > end) return null;
    return { start, endExclusive: addDays(end, 1) };
  }, [customEnd, customStart, joinedAtPreset]);

  const periodWarning = useMemo(() => {
    if (joinedAtPreset !== "custom") return null;
    if (!customStart.trim() || !customEnd.trim()) return "Sélectionnez une date de début et une date de fin.";
    const start = parseDateInput(customStart);
    const end = parseDateInput(customEnd);
    if (!start || !end) return "Dates invalides.";
    if (start > end) return "La date de début doit être antérieure à la date de fin.";
    return null;
  }, [customEnd, customStart, joinedAtPreset]);

  const visibleUsers = useMemo(
    () => filterUsersWithGains(users, searchTerm, gainFilter, joinedAtRange),
    [users, searchTerm, gainFilter, joinedAtRange],
  );
  const totalPages = Math.max(1, Math.ceil(visibleUsers.length / USERS_PER_PAGE));
  const paginatedUsers = useMemo(() => {
    const page = Math.min(currentPage, totalPages);
    const start = (page - 1) * USERS_PER_PAGE;
    return visibleUsers.slice(start, start + USERS_PER_PAGE);
  }, [currentPage, totalPages, visibleUsers]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, gainFilter, joinedAtPreset, customStart, customEnd]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const metrics = useMemo(
    () => ({
      totalUsers: visibleUsers.length,
      usersWithGains: visibleUsers.filter((entry) => entry.totalGains > 0).length,
      redeemedGains: visibleUsers.reduce((total, entry) => total + entry.redeemedGains, 0),
    }),
    [visibleUsers],
  );

  const handleDeletePlayer = useCallback(
    async (entry: UserWithGains) => {
      if (!user?.id || !isSupabaseConfigured || !supabase) {
        setActionErrorMessage("Connectez Supabase pour supprimer cet utilisateur.");
        return;
      }

      const confirmed =
        typeof window === "undefined" ? false : window.confirm(buildDeletePlayerConfirmationMessage(entry));
      if (!confirmed) return;

      setActionErrorMessage(null);
      setDeletingPlayerId(entry.id);

      try {
        await deletePlayerForCurrentOrg(supabase, user.id, entry.id);
        if (!isMountedRef.current) return;
        setUsers((currentUsers) => currentUsers.filter((currentUser) => currentUser.id !== entry.id));
        await refreshUsers({ preserveUsersOnError: true });
      } catch (error) {
        if (!isMountedRef.current) return;
        setActionErrorMessage(resolveSupabaseErrorMessage(error, "Impossible de supprimer cet utilisateur depuis Supabase."));
      } finally {
        if (isMountedRef.current) setDeletingPlayerId(null);
      }
    },
    [refreshUsers, user?.id],
  );

  return (
    <PremiumPage>
      <PremiumHero
        title={t('users.title')}
        description={t('users.subtitle')}
      />

      <div className="rounded-[28px] bg-[#fdf1e5] p-4 sm:p-6">
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-[18px] font-semibold text-[#2d2d2d] sm:text-[20px]">{t('users.title')}</h2>
          <p className="text-[#6b7280] text-[12px] mt-1">
            {t('users.subtitle')}
          </p>
        </div>

        <div className="grid w-full grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:flex lg:w-auto lg:items-center lg:gap-3">
          <Button
            variant="outline"
            className="h-auto min-h-[42px] rounded-[18px] px-4 py-2 text-[12px]"
            onClick={() => {
              setActionErrorMessage(null);
              refreshUsers().catch(() => null);
            }}
          >
            <RefreshCwIcon className="w-4 h-4 mr-2" />
            {t('users.refresh')}
          </Button>

          <Button
            variant="outline"
            className="h-auto min-h-[42px] rounded-[18px] px-4 py-2 text-[12px]"
            disabled={visibleUsers.length === 0}
            onClick={() => {
              const csv = usersToCsv(visibleUsers);
              const filename = `revyu-utilisateurs-${new Date().toISOString().slice(0, 10)}.csv`;
              downloadCsv(filename, csv);
            }}
          >
            {t('users.export')}
          </Button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 md:grid-cols-3">
        <Card style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[12px] text-[#6b7280]">Utilisateurs</div>
                <div className="mt-2 text-[22px] font-semibold text-[#2d2d2d]">{metrics.totalUsers}</div>
              </div>
              <UsersIcon className="w-5 h-5 text-[#6b7280]" />
            </div>
          </CardContent>
        </Card>

        <Card style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[12px] text-[#6b7280]">Avec gains</div>
                <div className="mt-2 text-[22px] font-semibold text-[#2d2d2d]">{metrics.usersWithGains}</div>
              </div>
              <GiftIcon className="w-5 h-5 text-[#6b7280]" />
            </div>
          </CardContent>
        </Card>

        <Card className="min-[420px]:col-span-2 md:col-span-1" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[12px] text-[#6b7280]">Gains remis</div>
                <div className="mt-2 text-[22px] font-semibold text-[#2d2d2d]">{metrics.redeemedGains}</div>
              </div>
              <TrophyIcon className="w-5 h-5 text-[#6b7280]" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card style={{ backgroundColor: currentTheme.colors.cardBackground }}>
        <CardContent className="p-4 sm:p-6">
          {!isDesktopViewport ? (
            <div className="mb-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">
              <div className="relative min-[420px]:col-span-2">
                <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "#791f1d" }} />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Rechercher par nom, email, téléphone ou gain"
                  className="w-full rounded-[18px] border border-gray-200 bg-white pl-10 pr-4 py-3 text-[12px] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)] placeholder:text-[#000000]"
                  style={{ borderWidth: "1px", borderStyle: "solid", borderColor: "#791f1d", color: "#000000" }}
                />
              </div>

              <select
                value={joinedAtPreset}
                onChange={(event) => setJoinedAtPreset(event.target.value as JoinedAtPeriodPreset)}
                className="rounded-[18px] border border-gray-200 bg-white px-4 py-3 text-[12px] text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                aria-label="Filtrer par période d'inscription"
              >
                {joinedAtPeriodOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              <select
                value={gainFilter}
                onChange={(event) => setGainFilter(event.target.value as UserGainFilter)}
                className="rounded-[18px] border border-gray-200 bg-white px-4 py-3 text-[12px] text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                aria-label="Filtrer les utilisateurs"
                style={{ borderWidth: "1px", borderStyle: "solid", borderColor: "#791f1d" }}
              >
                {gainFilterOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              {joinedAtPreset === "custom" ? (
                <div className="grid grid-cols-1 gap-2 min-[420px]:col-span-2 min-[420px]:grid-cols-2">
                  <input
                    type="date"
                    value={customStart}
                    onChange={(event) => setCustomStart(event.target.value)}
                    className="rounded-[18px] border border-gray-200 bg-white px-4 py-3 text-[12px] text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                    aria-label="Date de début"
                  />
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(event) => setCustomEnd(event.target.value)}
                    className="rounded-[18px] border border-gray-200 bg-white px-4 py-3 text-[12px] text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                    aria-label="Date de fin"
                  />
                </div>
              ) : null}
            </div>
          ) : (
            <div className="mb-5 flex flex-row items-center justify-between gap-3">
              <div className="relative flex-1">
                <SearchIcon className="w-4 h-4 text-[#9ca3af] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Rechercher par nom, email, téléphone ou gain"
                  className="w-full rounded-[18px] border border-gray-200 bg-white pl-10 pr-4 py-3 text-[12px] text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                />
              </div>

              <select
                value={joinedAtPreset}
                onChange={(event) => setJoinedAtPreset(event.target.value as JoinedAtPeriodPreset)}
                className="rounded-[18px] border border-gray-200 bg-white px-4 py-3 text-[12px] text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                aria-label="Filtrer par période d'inscription"
              >
                {joinedAtPeriodOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              {joinedAtPreset === "custom" ? (
                <div className="flex flex-col gap-2 xl:flex-row">
                  <input
                    type="date"
                    value={customStart}
                    onChange={(event) => setCustomStart(event.target.value)}
                    className="rounded-[18px] border border-gray-200 bg-white px-4 py-3 text-[12px] text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                    aria-label="Date de début"
                  />
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(event) => setCustomEnd(event.target.value)}
                    className="rounded-[18px] border border-gray-200 bg-white px-4 py-3 text-[12px] text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                    aria-label="Date de fin"
                  />
                </div>
              ) : null}

              <select
                value={gainFilter}
                onChange={(event) => setGainFilter(event.target.value as UserGainFilter)}
                className="rounded-[18px] border border-gray-200 bg-white px-4 py-3 text-[12px] text-[#2d2d2d] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]"
                aria-label="Filtrer les utilisateurs"
              >
                {gainFilterOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {periodWarning ? <div className="text-[14px] text-[#9ca3af] -mt-3 mb-4">{periodWarning}</div> : null}
          {actionErrorMessage ? <div className="mb-4 text-[12px] font-medium text-[#b42318]">{actionErrorMessage}</div> : null}

          {isLoading ? (
            <div className="min-h-[220px] flex items-center justify-center">
              <div className="flex items-center gap-3 text-[12px] text-[#6b7280]">
                <Spinner size="sm" />
                Chargement des utilisateurs…
              </div>
            </div>
          ) : errorMessage ? (
            <div className="min-h-[220px] flex items-center justify-center">
              <div className="text-center">
                <div className="text-[14px] font-semibold text-[#2d2d2d]">Connexion requise</div>
                <p className="text-[12px] text-[#6b7280] mt-2">{errorMessage}</p>
              </div>
            </div>
          ) : visibleUsers.length === 0 ? (
            <div className="min-h-[220px] flex items-center justify-center">
              <div className="text-center">
                <div className="text-[14px] font-semibold text-[#2d2d2d]">Aucun utilisateur trouvé</div>
                <p className="text-[12px] text-[#6b7280] mt-2">
                  Ajustez la recherche ou les filtres pour afficher un autre segment.
                </p>
              </div>
            </div>
          ) : (
            <>
              {!isDesktopViewport ? (
                <div className="overflow-hidden rounded-[18px] border border-gray-200 bg-white">
                  <table className="w-full table-fixed text-left">
                    <thead className="bg-gray-50">
                      <tr className="text-[14px] text-[#6b7280]">
                        <th className="w-1/2 px-3 py-3 font-medium sm:px-4">Utilisateur</th>
                        <th className="w-1/2 px-3 py-3 font-medium sm:px-4">Dernier gain</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedUsers.map((entry) => (
                        <tr key={entry.id} className="border-t border-gray-100 text-[12px] text-[#2d2d2d]">
                          <td className="px-3 py-4 align-top sm:px-4">
                            <div className="font-semibold">{entry.displayName}</div>
                            <div className="text-[#6b7280] mt-1">Inscription : {formatDateLabel(entry.joinedAt)}</div>
                            <div className="mt-2 space-y-1 text-[#6b7280]">
                              <div>{entry.email || "—"}</div>
                              <div>{entry.phone || "—"}</div>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              className="mt-3 h-auto min-h-[36px] rounded-[14px] px-2 py-2 text-[11px] text-[#FDF1E6] hover:text-[#f5e8d8] flex items-center gap-1 whitespace-normal"
                              onClick={() => handleDeletePlayer(entry)}
                              disabled={deletingPlayerId === entry.id}
                              aria-label={`Supprimer ${entry.displayName}`}
                            >
                              <Trash2Icon className="h-4 w-4 flex-shrink-0" />
                              <span>{deletingPlayerId === entry.id ? "Suppression..." : "Supprimer"}</span>
                            </Button>
                          </td>
                          <td className="px-3 py-4 align-top sm:px-4">
                            <div className="font-medium">{entry.lastGainLabel}</div>
                            <div className="mt-1 text-[#6b7280]">{formatDateTimeLabel(entry.lastGainAt)}</div>
                            <div className="mt-2 font-medium">{entry.lastGainRedeemed ? "Récupéré : Oui" : "Récupéré : Non"}</div>
                            <div className="mt-1 text-[#6b7280]">{formatDateTimeLabel(entry.lastGainRedeemedAt)}</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border border-gray-200 rounded-[18px] overflow-hidden bg-white">
                    <thead className="bg-gray-50">
                      <tr className="text-[14px] text-[#6b7280]">
                        <th className="px-4 py-3 font-medium">{t('users.name')}</th>
                        <th className="px-4 py-3 font-medium">{t('users.email')}</th>
                        <th className="px-4 py-3 font-medium">{t('users.phone')}</th>
                        <th className="px-4 py-3 font-medium">{t('users.lastGain')}</th>
                        <th className="px-4 py-3 font-medium">{t('users.recoveryStatus')}</th>
                        <th className="px-4 py-3 font-medium text-right">{t('users.actions')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedUsers.map((entry) => (
                        <tr key={entry.id} className="border-t border-gray-100 text-[12px] text-[#2d2d2d]">
                          <td className="px-4 py-4">
                            <div className="font-semibold">{entry.displayName}</div>
                            <div className="text-[#6b7280] mt-1">{t('users.joinedAt')} {formatDateLabel(entry.joinedAt)}</div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="text-[#6b7280]">{entry.email || "—"}</div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="text-[#6b7280]">{entry.phone || "—"}</div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="font-medium">{entry.lastGainLabel}</div>
                            <div className="text-[#6b7280] mt-1">{formatDateTimeLabel(entry.lastGainAt)}</div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="font-medium">{entry.lastGainRedeemed ? "Oui" : "Non"}</div>
                            <div className="text-[#6b7280] mt-1">{formatDateTimeLabel(entry.lastGainRedeemedAt)}</div>
                          </td>
                          <td className="px-4 py-4 text-right">
                            <Button
                              type="button"
                              variant="outline"
                              className="h-auto min-h-[36px] rounded-[14px] px-3 py-2 text-[12px] text-[#FDF1E6] hover:text-[#f5e8d8]"
                              onClick={() => handleDeletePlayer(entry)}
                              disabled={deletingPlayerId === entry.id}
                              aria-label={`Supprimer ${entry.displayName}`}
                            >
                              <Trash2Icon className="mr-2 h-4 w-4" />
                              {deletingPlayerId === entry.id ? "Suppression..." : "Supprimer"}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {visibleUsers.length > USERS_PER_PAGE ? (
                <div className="mt-4 flex items-center justify-end gap-3 text-[12px] text-[#6b7280]">
                  <span>
                    Page {Math.min(currentPage, totalPages)} / {totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-[14px] px-3 py-1 h-auto text-[12px]"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  >
                    Précédent
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-[14px] px-3 py-1 h-auto text-[12px]"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                  >
                    Suivant
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
      </div>
    </PremiumPage>
  );
};
