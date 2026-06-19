import { useEffect, useMemo, useState } from "react";
import { SearchIcon, RefreshCwIcon, TrophyIcon, UsersIcon, GiftIcon } from "lucide-react";
import { useTheme } from "../contexts/ThemeContext";
import { useAuth } from "../hooks/useAuth";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Spinner } from "../components/ui/spinner";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import {
  filterUsersWithGains,
  loadUsersWithGains,
  usersToCsv,
  type JoinedAtDateRange,
  type UserGainFilter,
  type UserWithGains,
} from "../lib/users";

const gainFilterOptions: Array<{ value: UserGainFilter; label: string }> = [
  { value: "all", label: "Tous les utilisateurs" },
  { value: "withGains", label: "Avec gains" },
  { value: "withoutGains", label: "Sans gain" },
  { value: "redeemed", label: "Gains remis" },
];

type JoinedAtPeriodPreset = "currentMonth" | "previousMonth" | "custom";

const joinedAtPeriodOptions: Array<{ value: JoinedAtPeriodPreset; label: string }> = [
  { value: "currentMonth", label: "Mois courant" },
  { value: "previousMonth", label: "Mois précédent" },
  { value: "custom", label: "Personnalisé" },
];

const USERS_PER_PAGE = 25;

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
 * Page utilisateurs : charge les joueurs de l'organisation, propose recherche/filtres et expose les gains Supabase.
 *
 * @returns {JSX.Element} Vue liste des utilisateurs enrichie par les gains.
 * @throws {Error} Si le composant est rendu hors `ThemeProvider` ou `AuthProvider`.
 * @example
 * <Users />
 */
export const Users = (): JSX.Element => {
  const { currentTheme } = useTheme();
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

  useEffect(() => {
    let isMounted = true;

    const fetchUsers = async () => {
      if (!user?.id) {
        if (!isMounted) return;
        setUsers([]);
        setIsLoading(false);
        setErrorMessage("Aucun utilisateur connecté.");
        return;
      }

      if (!isSupabaseConfigured || !supabase) {
        if (!isMounted) return;
        setUsers([]);
        setIsLoading(false);
        setErrorMessage("Connectez Supabase pour charger la liste des utilisateurs.");
        return;
      }

      if (isMounted) {
        setIsLoading(true);
        setErrorMessage(null);
      }

      try {
        const nextUsers = await loadUsersWithGains(supabase, user.id);
        if (!isMounted) return;
        setUsers(nextUsers);
      } catch (error) {
        if (!isMounted) return;
        setUsers([]);
        setErrorMessage(resolveSupabaseErrorMessage(error, "Impossible de charger les utilisateurs depuis Supabase."));
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    fetchUsers().catch(() => null);

    return () => {
      isMounted = false;
    };
  }, [user?.id]);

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

  return (
    <div
      className="w-full bg-theme-gradient rounded-[25px] shadow-xl p-6"
      style={{ background: currentTheme.colors.backgroundGradient }}
    >
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 mb-6">
        <div>
          <h2 className="text-[#2d2d2d] text-[20px] font-semibold">Mes utilisateurs</h2>
          <p className="text-[#6b7280] text-[12px] mt-1">
            Recherche, filtres et suivi des gains synchronisés depuis Supabase.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 self-start lg:self-auto">
          <Button
            variant="outline"
            className="rounded-[18px] h-auto px-4 py-2 text-[12px] text-[#2d2d2d]"
            onClick={() => {
              setIsLoading(true);
              setErrorMessage(null);
              if (!user?.id || !isSupabaseConfigured || !supabase) {
                setUsers([]);
                setIsLoading(false);
                setErrorMessage("Connectez Supabase pour charger la liste des utilisateurs.");
                return;
              }
              loadUsersWithGains(supabase, user.id)
                .then((nextUsers) => setUsers(nextUsers))
                .catch((error) => {
                  setUsers([]);
                  setErrorMessage(resolveSupabaseErrorMessage(error, "Impossible de charger les utilisateurs depuis Supabase."));
                })
                .finally(() => setIsLoading(false));
            }}
          >
            <RefreshCwIcon className="w-4 h-4 mr-2" />
            Actualiser
          </Button>

          <Button
            variant="outline"
            className="rounded-[18px] h-auto px-4 py-2 text-[12px] text-[#2d2d2d]"
            disabled={visibleUsers.length === 0}
            onClick={() => {
              const csv = usersToCsv(visibleUsers);
              const filename = `revyu-utilisateurs-${new Date().toISOString().slice(0, 10)}.csv`;
              downloadCsv(filename, csv);
            }}
          >
            Exporter CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="rounded-[18px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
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

        <Card className="rounded-[18px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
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

        <Card className="rounded-[18px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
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

      <Card className="rounded-[22px] border-0" style={{ backgroundColor: currentTheme.colors.cardBackground }}>
        <CardContent className="p-6">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between mb-5">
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
              <div className="flex flex-col sm:flex-row gap-2">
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

          {periodWarning ? <div className="text-[11px] text-[#9ca3af] -mt-3 mb-4">{periodWarning}</div> : null}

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
            <div className="overflow-x-auto">
              <table className="w-full text-left border border-gray-200 rounded-[18px] overflow-hidden bg-white">
                <thead className="bg-gray-50">
                  <tr className="text-[11px] text-[#6b7280]">
                    <th className="px-4 py-3 font-medium">Nom</th>
                    <th className="px-4 py-3 font-medium">Email</th>
                    <th className="px-4 py-3 font-medium">Téléphone</th>
                    <th className="px-4 py-3 font-medium">Gain (dernier)</th>
                    <th className="px-4 py-3 font-medium">Statut récupéré</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedUsers.map((entry) => (
                    <tr key={entry.id} className="border-t border-gray-100 text-[12px] text-[#2d2d2d]">
                      <td className="px-4 py-4">
                        <div className="font-semibold">{entry.displayName}</div>
                        <div className="text-[#6b7280] mt-1">Inscription : {formatDateLabel(entry.joinedAt)}</div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-[#6b7280]">{entry.email || "—"}</div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-[#6b7280]">{entry.phone || "—"}</div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-medium">{entry.lastGainLabel}</div>
                        <div className="text-[#6b7280] mt-1">{formatDateLabel(entry.lastGainAt)}</div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-medium">{entry.lastGainRedeemed ? "Oui" : "Non"}</div>
                        <div className="text-[#6b7280] mt-1">{formatDateLabel(entry.lastGainRedeemedAt)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
