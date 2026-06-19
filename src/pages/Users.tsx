import { useEffect, useMemo, useState } from "react";
import { SearchIcon, RefreshCwIcon, TrophyIcon, UsersIcon, GiftIcon } from "lucide-react";
import { useTheme } from "../contexts/ThemeContext";
import { useAuth } from "../hooks/useAuth";
import { Card, CardContent } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Spinner } from "../components/ui/spinner";
import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import { filterUsersWithGains, loadUsersWithGains, type UserGainFilter, type UserWithGains } from "../lib/users";

const gainFilterOptions: Array<{ value: UserGainFilter; label: string }> = [
  { value: "all", label: "Tous les utilisateurs" },
  { value: "withGains", label: "Avec gains" },
  { value: "withoutGains", label: "Sans gain" },
  { value: "redeemed", label: "Gains remis" },
];
const USERS_PER_PAGE = 25;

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

  const visibleUsers = useMemo(() => filterUsersWithGains(users, searchTerm, gainFilter), [users, searchTerm, gainFilter]);
  const totalPages = Math.max(1, Math.ceil(visibleUsers.length / USERS_PER_PAGE));
  const paginatedUsers = useMemo(() => {
    const page = Math.min(currentPage, totalPages);
    const start = (page - 1) * USERS_PER_PAGE;
    return visibleUsers.slice(start, start + USERS_PER_PAGE);
  }, [currentPage, totalPages, visibleUsers]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, gainFilter]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const metrics = useMemo(
    () => ({
      totalUsers: users.length,
      usersWithGains: users.filter((entry) => entry.totalGains > 0).length,
      redeemedGains: users.reduce((total, entry) => total + entry.redeemedGains, 0),
    }),
    [users],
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
