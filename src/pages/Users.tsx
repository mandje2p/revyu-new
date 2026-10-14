import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type React from "react";
import { CheckIcon, DownloadIcon, SearchIcon, RefreshCwIcon, TrophyIcon, UsersIcon, GiftIcon, MessageCircleIcon, Trash2Icon } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import { useAuth } from "../hooks/useAuth";
import { Button, Card, EmptyState, Field, Input, Modal, NinaPage, PageHeader, Select, Tag, ninaInputClasses } from "../components/nina";
import { useStaggeredReveal } from "../hooks/useStaggeredReveal";
import { Spinner } from "../components/ui/spinner";
import { isDbConfigured, db } from "../lib/dbClient";
import { fetchWhatsAppConfig, sendGainReminder, type WhatsAppConfig } from "../lib/whatsapp";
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
 * @param {string | null} value Date ISO la base MySQL.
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
 * @param {string | null} value Date ISO la base MySQL.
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
 * Extrait un message d'erreur la base MySQL (ou générique) sans exposer d'informations sensibles.
 *
 * @param {unknown} error Erreur capturée lors d'un appel la base MySQL.
 * @param {string} fallback Message générique si aucun libellé exploitable n'est disponible.
 * @returns {string} Message safe à afficher à l'utilisateur.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * resolveDbErrorMessage({ message: "JWT expired" }, "Erreur"); // "JWT expired"
 */
const resolveDbErrorMessage = (error: unknown, fallback: string): string => {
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
  `Supprimer définitivement ${user.displayName} ? Cette action supprime le joueur de la base et laisse les cascades existantes nettoyer les données liées.`;

/**
 * Date locale `YYYY-MM-DD` (valeur d'un `<input type="date">`), décalée de `days` jours.
 *
 * @example
 * toDateInputValue(new Date(2026, 5, 1), 14); // "2026-06-15"
 */
const toDateInputValue = (from: Date, days: number): string => {
  const date = addDays(from, days);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

/** Raison pour laquelle le rappel WhatsApp est indisponible pour ce contact (`null` si l'envoi est possible). */
const whatsAppBlockReason = (entry: UserWithGains): string | null => {
  if (!entry.phone?.trim()) return "Pas de numéro de téléphone";
  if (!entry.whatsappConsent) return "Pas de consentement WhatsApp";
  if (entry.totalGains <= entry.redeemedGains) return "Aucun gain en attente de remise";
  return null;
};

/**
 * Page utilisateurs : charge les joueurs de l'organisation, propose recherche/filtres, suppression admin et expose les gains la base MySQL.
 *
 * @returns {JSX.Element} Vue liste des utilisateurs enrichie par les gains.
 * @throws {Error} Si le composant est rendu hors `ThemeProvider` ou `AuthProvider`.
 * @example
 * <Users />
 */
export const Users = (): JSX.Element => {
  const { t } = useLanguage();
  const reveal = useStaggeredReveal();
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
  const [whatsAppConfig, setWhatsAppConfig] = useState<WhatsAppConfig | null>(null);
  const [whatsAppTarget, setWhatsAppTarget] = useState<UserWithGains | null>(null);
  const [whatsAppDeadline, setWhatsAppDeadline] = useState("");
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [whatsAppError, setWhatsAppError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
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

      if (!isDbConfigured || !db) {
        if (!isMountedRef.current) return;
        setUsers([]);
        setIsLoading(false);
        setErrorMessage("Impossible de joindre la base de données.");
        return;
      }

      if (isMountedRef.current) {
        setIsLoading(true);
        setErrorMessage(null);
      }

      try {
        const nextUsers = await loadUsersWithGains(db, user.id);
        if (!isMountedRef.current) return;
        setUsers(nextUsers);
      } catch (error) {
        if (!isMountedRef.current) return;
        if (!preserveUsersOnError) setUsers([]);
        setErrorMessage(resolveDbErrorMessage(error, "Impossible de charger les utilisateurs."));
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
    // Le bouton WhatsApp n'apparaît que si le serveur est configuré (clé Sendwo + template).
    let cancelled = false;
    fetchWhatsAppConfig()
      .then((config) => {
        if (!cancelled) setWhatsAppConfig(config);
      })
      .catch(() => {
        if (!cancelled) setWhatsAppConfig(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
      if (!user?.id || !isDbConfigured || !db) {
        setActionErrorMessage("Impossible de joindre la base de données.");
        return;
      }

      const confirmed =
        typeof window === "undefined" ? false : window.confirm(buildDeletePlayerConfirmationMessage(entry));
      if (!confirmed) return;

      setActionErrorMessage(null);
      setDeletingPlayerId(entry.id);

      try {
        await deletePlayerForCurrentOrg(db, user.id, entry.id);
        if (!isMountedRef.current) return;
        setUsers((currentUsers) => currentUsers.filter((currentUser) => currentUser.id !== entry.id));
        await refreshUsers({ preserveUsersOnError: true });
      } catch (error) {
        if (!isMountedRef.current) return;
        setActionErrorMessage(resolveDbErrorMessage(error, "Impossible de supprimer cet utilisateur."));
      } finally {
        if (isMountedRef.current) setDeletingPlayerId(null);
      }
    },
    [refreshUsers, user?.id],
  );

  const kpiIcon = (icon: React.ReactNode) => (
    <span className="grid h-11 w-11 place-items-center rounded-full bg-nina-field text-nina-bordeaux">{icon}</span>
  );
  const rowGrid = "lg:grid lg:grid-cols-[1.3fr_1.4fr_1.2fr_1.2fr_96px] lg:items-center lg:gap-4";

  const openWhatsAppModal = useCallback((entry: UserWithGains) => {
    setWhatsAppError(null);
    setActionNotice(null);
    setWhatsAppDeadline(toDateInputValue(new Date(), 14));
    setWhatsAppTarget(entry);
  }, []);

  const closeWhatsAppModal = useCallback(() => {
    if (!isSendingWhatsApp) setWhatsAppTarget(null);
  }, [isSendingWhatsApp]);

  const handleSendWhatsApp = useCallback(async () => {
    if (!whatsAppTarget) return;
    setWhatsAppError(null);
    setIsSendingWhatsApp(true);
    try {
      await sendGainReminder(whatsAppTarget.id, whatsAppDeadline);
      if (!isMountedRef.current) return;
      setActionNotice(`Rappel WhatsApp envoyé à ${whatsAppTarget.displayName}.`);
      setWhatsAppTarget(null);
    } catch (error) {
      if (!isMountedRef.current) return;
      setWhatsAppError(resolveDbErrorMessage(error, "Impossible d'envoyer le message WhatsApp."));
    } finally {
      if (isMountedRef.current) setIsSendingWhatsApp(false);
    }
  }, [whatsAppDeadline, whatsAppTarget]);

  return (
    <NinaPage>
      <PageHeader
        {...reveal()}
        eyebrow="Base joueurs"
        title={t('users.title')}
        description={t('users.subtitle')}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setActionErrorMessage(null);
                refreshUsers().catch(() => null);
              }}
            >
              <RefreshCwIcon className="h-4 w-4" strokeWidth={2.5} />
              {t('users.refresh')}
            </Button>
            <Button
              disabled={visibleUsers.length === 0}
              onClick={() => {
                const csv = usersToCsv(visibleUsers);
                const filename = `revyu-utilisateurs-${new Date().toISOString().slice(0, 10)}.csv`;
                downloadCsv(filename, csv);
              }}
            >
              <DownloadIcon className="h-4 w-4" strokeWidth={2.5} />
              {t('users.export')}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: "Utilisateurs", value: metrics.totalUsers, icon: <UsersIcon className="h-5 w-5" strokeWidth={2.5} /> },
          { label: "Avec gains", value: metrics.usersWithGains, icon: <GiftIcon className="h-5 w-5" strokeWidth={2.5} /> },
          { label: "Gains remis", value: metrics.redeemedGains, icon: <TrophyIcon className="h-5 w-5" strokeWidth={2.5} /> },
        ].map((kpi) => (
          <Card key={kpi.label} {...reveal("flex items-start justify-between p-6")}>
            <div>
              <div className="text-[13px] font-bold text-nina-muted">{kpi.label}</div>
              <div className="mt-1 font-display text-[44px] leading-none">{kpi.value}</div>
            </div>
            {kpiIcon(kpi.icon)}
          </Card>
        ))}
      </div>

      <Card {...reveal("mt-4")}>
        <div className="mb-5 flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute left-5 top-1/2 h-4 w-4 -translate-y-1/2 text-nina-muted" strokeWidth={2.5} />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Rechercher par nom, e-mail, téléphone ou gain"
              className={`${ninaInputClasses()} pl-12`}
            />
          </div>
          <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:flex">
            <Select
              value={joinedAtPreset}
              onChange={(event) => setJoinedAtPreset(event.target.value as JoinedAtPeriodPreset)}
              aria-label="Filtrer par période d'inscription"
              className="lg:w-[190px]"
            >
              {joinedAtPeriodOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
            <Select
              value={gainFilter}
              onChange={(event) => setGainFilter(event.target.value as UserGainFilter)}
              aria-label="Filtrer les utilisateurs"
              className="lg:w-[220px]"
            >
              {gainFilterOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {joinedAtPreset === "custom" ? (
          <div className="mb-5 grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:max-w-[460px]">
            <Input type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} aria-label="Date de début" />
            <Input type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} aria-label="Date de fin" />
          </div>
        ) : null}

        {periodWarning ? <div className="-mt-2 mb-4 text-[13px] text-nina-muted">{periodWarning}</div> : null}
        {actionNotice ? (
          <div role="status" className="mb-4 rounded-[20px] bg-nina-field px-4 py-3 text-[14px] font-semibold text-nina-ink">{actionNotice}</div>
        ) : null}
        {actionErrorMessage ? (
          <div className="mb-4 rounded-[20px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">{actionErrorMessage}</div>
        ) : null}

        {isLoading ? (
          <div className="flex min-h-[200px] items-center justify-center gap-3 text-[14px] text-nina-muted">
            <Spinner size="sm" />
            Chargement des utilisateurs…
          </div>
        ) : errorMessage ? (
          <EmptyState icon={<UsersIcon className="h-5 w-5" strokeWidth={2.5} />} title="Connexion requise" description={errorMessage} />
        ) : visibleUsers.length === 0 ? (
          <EmptyState
            icon={<SearchIcon className="h-5 w-5" strokeWidth={2.5} />}
            title="Aucun utilisateur trouvé"
            description="Ajustez la recherche ou les filtres pour afficher un autre segment."
          />
        ) : (
          <>
            {isDesktopViewport ? (
              <div className={`${rowGrid} mb-2 px-4 text-[13px] font-bold text-nina-muted`}>
                <span>{t('users.name')}</span>
                <span>Contact</span>
                <span>{t('users.lastGain')}</span>
                <span>{t('users.recoveryStatus')}</span>
                <span className="sr-only">{t('users.actions')}</span>
              </div>
            ) : null}
            <ul className="flex flex-col gap-2">
              {paginatedUsers.map((entry) => (
                <li key={entry.id} className={`${rowGrid} flex flex-col gap-3 rounded-[20px] bg-nina-field p-4`}>
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-nina-bordeaux text-[15px] font-bold text-nina-card">
                      {(entry.displayName || "?").trim().charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[15px] font-bold">{entry.displayName}</div>
                      <div className="text-[13px] text-nina-muted">
                        {t('users.joinedAt')} {formatDateLabel(entry.joinedAt)}
                      </div>
                    </div>
                  </div>
                  <div className="min-w-0 text-[14px]">
                    <div className="truncate font-bold">{entry.email || "—"}</div>
                    <div className="truncate text-[13px] text-nina-muted">{entry.phone || "—"}</div>
                  </div>
                  <div className="min-w-0 text-[14px]">
                    <div className="truncate font-bold">{entry.lastGainLabel}</div>
                    <div className="text-[13px] text-nina-muted">{formatDateTimeLabel(entry.lastGainAt)}</div>
                  </div>
                  <div className="min-w-0">
                    {entry.lastGainRedeemed ? (
                      <Tag tone="sage" icon={<CheckIcon className="h-3.5 w-3.5" strokeWidth={3} />}>Récupéré</Tag>
                    ) : entry.totalGains > 0 ? (
                      <Tag tone="gold">Non récupéré</Tag>
                    ) : (
                      <Tag tone="neutral" className="bg-nina-card">Aucun gain</Tag>
                    )}
                    {entry.lastGainRedeemedAt ? (
                      <div className="mt-1 text-[13px] text-nina-muted">{formatDateTimeLabel(entry.lastGainRedeemedAt)}</div>
                    ) : null}
                  </div>
                  <div className="flex justify-end gap-2">
                    {whatsAppConfig?.configured ? (
                      <Button
                        variant="icon"
                        onClick={() => openWhatsAppModal(entry)}
                        disabled={whatsAppBlockReason(entry) !== null}
                        aria-label={`Envoyer un rappel WhatsApp à ${entry.displayName}`}
                        title={whatsAppBlockReason(entry) ?? "Envoyer un rappel WhatsApp"}
                      >
                        <MessageCircleIcon className="h-4 w-4" strokeWidth={2.5} />
                      </Button>
                    ) : null}
                    <Button
                      variant="icon"
                      onClick={() => handleDeletePlayer(entry)}
                      disabled={deletingPlayerId === entry.id}
                      aria-label={`Supprimer ${entry.displayName}`}
                      title={deletingPlayerId === entry.id ? "Suppression..." : "Supprimer"}
                    >
                      {deletingPlayerId === entry.id ? <Spinner size="sm" /> : <Trash2Icon className="h-4 w-4" strokeWidth={2.5} />}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>

            {visibleUsers.length > USERS_PER_PAGE ? (
              <div className="mt-4 flex items-center justify-end gap-2 text-[13px] font-semibold text-nina-muted">
                <span className="mr-1">
                  Page {Math.min(currentPage, totalPages)} / {totalPages}
                </span>
                <Button variant="secondary" size="sm" disabled={currentPage <= 1} onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}>
                  Précédent
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                >
                  Suivant
                </Button>
              </div>
            ) : null}
          </>
        )}
      </Card>

      <Modal
        open={whatsAppTarget !== null}
        onClose={closeWhatsAppModal}
        title="Rappel WhatsApp"
        description={whatsAppTarget ? `Rappeler son gain à ${whatsAppTarget.displayName} (${whatsAppTarget.phone ?? "—"}).` : undefined}
        footer={
          <>
            <Button variant="secondary" onClick={closeWhatsAppModal} disabled={isSendingWhatsApp}>
              Annuler
            </Button>
            <Button onClick={handleSendWhatsApp} disabled={isSendingWhatsApp || !whatsAppDeadline}>
              {isSendingWhatsApp ? <Spinner size="sm" /> : "Envoyer"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Date limite pour récupérer le gain" htmlFor="whatsapp-deadline">
            <Input
              id="whatsapp-deadline"
              type="date"
              value={whatsAppDeadline}
              min={toDateInputValue(new Date(), 0)}
              onChange={(event) => setWhatsAppDeadline(event.target.value)}
            />
          </Field>
          <p className="text-[13px] text-nina-muted">
            Message : « Bonjour {whatsAppTarget?.displayName.split(" ")[0] ?? ""}, vous avez gagné {whatsAppTarget?.lastGainLabel ?? "votre lot"} ! Présentez
            votre bon en caisse avant la date limite. » Envoyé avec le modèle WhatsApp approuvé, uniquement parce que ce contact a accepté d'en recevoir.
          </p>
          {whatsAppError ? (
            <div role="alert" className="rounded-[20px] bg-nina-tint px-4 py-3 text-[14px] font-semibold text-nina-bordeaux">
              {whatsAppError}
            </div>
          ) : null}
        </div>
      </Modal>
    </NinaPage>
  );
};
