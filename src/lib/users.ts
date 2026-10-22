import type { DbClient } from "./dbClient";
import { getSuperAdminImpersonatedOrgId } from "./superAdmin";

export type PlayerRow = {
  id: string;
  email: string | null;
  external_id?: string | null;
  /**
   * Prénom du joueur (schéma legacy "prenom/nom").
   * Certains environnements utilisent à la place `full_name` / `display_name`.
   */
  prenom?: string | null;
  /**
   * Nom du joueur (schéma legacy "prenom/nom").
   * Certains environnements utilisent à la place `full_name` / `display_name`.
   */
  nom?: string | null;
  /**
   * Téléphone du joueur (schéma legacy "tel").
   * Certains environnements utilisent à la place `phone`.
   */
  tel?: string | null;
  /**
   * Nom complet (schéma alternatif) : certains environnements disposent de `full_name`.
   */
  full_name?: string | null;
  /**
   * Nom d'affichage (schéma alternatif) : certains environnements disposent de `display_name`.
   */
  display_name?: string | null;
  /**
   * Téléphone (schéma alternatif) : certains environnements disposent de `phone`.
   */
  phone?: string | null;
  /** Date du consentement WhatsApp (case cochée sur la roue), `null` si absent. */
  whatsapp_consent_at?: string | null;
  created_at: string;
};

export type SpinRow = {
  id: string;
  player_id: string;
  metadata?: Record<string, unknown> | null;
};

export type WinRow = {
  id: string;
  spin_id: string;
  prize_id: string | null;
  status: "won" | "redeemed" | "canceled";
  created_at: string;
  redeemed_at: string | null;
};

export type PrizeRow = {
  id: string;
  label: string;
};

export type UserGainFilter = "all" | "withGains" | "withoutGains" | "redeemed";

export type JoinedAtDateRange = {
  start: Date;
  endExclusive: Date;
};

export type UserWithGains = {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  /** `true` si le joueur a accepté de recevoir des messages WhatsApp. */
  whatsappConsent?: boolean;
  joinedAt: string;
  totalGains: number;
  redeemedGains: number;
  lastGainLabel: string;
  lastGainAt: string | null;
  lastGainRedeemed: boolean;
  lastGainRedeemedAt: string | null;
};

type ProfileOrgRow = {
  default_org_id: string | null;
};

type MembershipOrgRow = {
  org_id: string;
};

/**
 * Normalise une chaîne pour les comparaisons texte insensibles à la casse.
 *
 * @param {string | null | undefined} value Valeur à nettoyer.
 * @returns {string} Chaîne trimmée en minuscules, ou chaîne vide si absente.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * normalizeValue("  Alice "); // "alice"
 */
const normalizeValue = (value: string | null | undefined): string => value?.trim().toLowerCase() ?? "";

/**
 * Émet un événement navigateur de debug pour tracer les chargements utilisateurs sans polluer la console.
 *
 * @param {string} type Type d'événement métier émis.
 * @param {Record<string, unknown>} detail Données sérialisables associées à l'événement.
 * @returns {void}
 * @throws {never} Ne lève pas d'erreur ; ignore silencieusement les environnements sans `window`/`CustomEvent`.
 * @example
 * emitUsersDebug("load-users", { count: 12 });
 */
function emitUsersDebug(type: string, detail: Record<string, unknown>): void {
  try {
    if (typeof window === "undefined" || typeof window.dispatchEvent !== "function" || typeof CustomEvent !== "function") return;
    window.dispatchEvent(
      new CustomEvent("revyu:users-debug", {
        detail: {
          type,
          detail,
        },
      }),
    );
  } catch {
    // ignore
  }
}

/**
 * Construit un nom complet à partir des colonnes `prenom` + `nom`.
 *
 * @param {PlayerRow} player Ligne player (peut contenir `prenom` / `nom`).
 * @returns {string} Nom complet (trim) ou chaîne vide si aucune information n'est disponible.
 * @example
 * buildPlayerFullName({ id: "p1", email: null, prenom: "Marie", nom: "Dupont", created_at: "..." }); // "Marie Dupont"
 */
const buildPlayerFullName = (player: PlayerRow): string => {
  const firstName = player.prenom?.trim() ?? "";
  const lastName = player.nom?.trim() ?? "";
  return [firstName, lastName].filter(Boolean).join(" ").trim();
};

/**
 * Agrège les données joueurs/spins/gains en une vue exploitable par l'interface utilisateurs.
 *
 * @param {PlayerRow[]} players Joueurs la base MySQL de l'organisation courante.
 * @param {SpinRow[]} spins Spins liés aux joueurs.
 * @param {WinRow[]} wins Gains issus des spins.
 * @param {PrizeRow[]} prizes Catalogue de lots.
 * @returns {UserWithGains[]} Liste enrichie avec totaux, dernier gain, statut de remise et fallback de nom.
 * @throws {never} Ne lève pas d'erreur ; ignore les gains incohérents (spin/prize introuvable).
 * @example
 * const users = buildUsersWithGains(players, spins, wins, prizes);
 */
export function buildUsersWithGains(
  players: PlayerRow[],
  spins: SpinRow[],
  wins: WinRow[],
  prizes: PrizeRow[],
): UserWithGains[] {
  const spinMap = new Map(spins.map((spin) => [spin.id, spin]));
  const prizeNameMap = new Map(prizes.map((prize) => [prize.id, prize.label]));
  const gainsByPlayerId = new Map<
    string,
    Array<{ createdAt: string; redeemed: boolean; redeemedAt: string | null; label: string }>
  >();

  for (const win of wins) {
    if (win.status === "canceled") continue;
    const spin = spinMap.get(win.spin_id);
    const playerId = spin?.player_id;
    if (!playerId) continue;

    const spinMetadata = spin?.metadata;
    const metadataPrizeLabel =
      spinMetadata && typeof spinMetadata === "object" && "prize_label" in spinMetadata
        ? String(spinMetadata.prize_label ?? "").trim()
        : "";
    const prizeLabelFromMap = win.prize_id ? prizeNameMap.get(win.prize_id) ?? null : null;
    const resolvedLabel = prizeLabelFromMap || metadataPrizeLabel || "Gain sans lot";

    const current = gainsByPlayerId.get(playerId) ?? [];
    const redeemed = win.status === "redeemed" || Boolean(win.redeemed_at);
    current.push({
      createdAt: win.created_at,
      redeemed,
      redeemedAt: redeemed ? win.redeemed_at ?? null : null,
      label: resolvedLabel,
    });
    gainsByPlayerId.set(playerId, current);
  }

  // Une partie abandonnée avant la saisie des coordonnées laisse un joueur anonyme : ce n'est
  // pas un contact, il n'apparaît pas dans le CRM.
  const hasContact = (player: (typeof players)[number]) =>
    Boolean(
      buildPlayerFullName(player) ||
        player.full_name?.trim() ||
        player.display_name?.trim() ||
        player.email?.trim() ||
        (player.tel ?? player.phone ?? "").trim(),
    );

  return [...players]
    .filter(hasContact)
    .map((player) => {
      const playerGains = (gainsByPlayerId.get(player.id) ?? []).sort((left, right) =>
        right.createdAt.localeCompare(left.createdAt),
      );
      const totalGains = playerGains.length;
      const redeemedGains = playerGains.filter((gain) => gain.redeemed).length;
      const lastGain = playerGains[0] ?? null;
      const combinedFullName = buildPlayerFullName(player);
      const phoneValue = player.tel ?? player.phone ?? null;
      const displayName =
        combinedFullName ||
        player.full_name?.trim() ||
        player.display_name?.trim() ||
        player.email?.trim() ||
        phoneValue?.trim() ||
        "Utilisateur sans nom";

      return {
        id: player.id,
        displayName,
        email: player.email,
        phone: phoneValue,
        whatsappConsent: Boolean(player.whatsapp_consent_at),
        joinedAt: player.created_at,
        totalGains,
        redeemedGains,
        lastGainLabel: lastGain?.label ?? "Aucun gain",
        lastGainAt: lastGain?.createdAt ?? null,
        lastGainRedeemed: lastGain?.redeemed ?? false,
        lastGainRedeemedAt: lastGain?.redeemedAt ?? null,
      };
    })
    .sort((left, right) => {
      if (right.totalGains !== left.totalGains) return right.totalGains - left.totalGains;
      return right.joinedAt.localeCompare(left.joinedAt);
    });
}

/**
 * Filtre une liste d'utilisateurs selon une recherche texte et un filtre de gains.
 *
 * @param {UserWithGains[]} users Liste enrichie des utilisateurs.
 * @param {string} searchTerm Recherche libre sur nom, email, téléphone et dernier gain.
 * @param {UserGainFilter} gainFilter Filtre métier appliqué aux gains.
 * @param {JoinedAtDateRange | null | undefined} joinedAtRange Filtre optionnel appliqué à la date d'inscription.
 * @returns {UserWithGains[]} Liste filtrée prête à afficher.
 * @throws {never} Ne lève pas d'erreur ; un terme vide retourne simplement la liste correspondante au filtre.
 * @example
 * const visibleUsers = filterUsersWithGains(users, "marie", "withGains", {
 *   start: new Date("2026-06-01T00:00:00.000Z"),
 *   endExclusive: new Date("2026-07-01T00:00:00.000Z"),
 * });
 */
export function filterUsersWithGains(
  users: UserWithGains[],
  searchTerm: string,
  gainFilter: UserGainFilter,
  joinedAtRange?: JoinedAtDateRange | null,
): UserWithGains[] {
  const normalizedSearch = searchTerm.trim().toLowerCase();

  return users.filter((user) => {
    if (joinedAtRange) {
      const joinedAtDate = new Date(user.joinedAt);
      if (Number.isNaN(joinedAtDate.getTime())) return false;
      if (joinedAtDate < joinedAtRange.start || joinedAtDate >= joinedAtRange.endExclusive) return false;
    }

    const matchesFilter =
      gainFilter === "all" ||
      (gainFilter === "withGains" && user.totalGains > 0) ||
      (gainFilter === "withoutGains" && user.totalGains === 0) ||
      (gainFilter === "redeemed" && user.redeemedGains > 0);

    if (!matchesFilter) return false;
    if (!normalizedSearch) return true;

    return [
      user.displayName,
      user.email,
      user.phone,
      user.lastGainLabel,
    ].some((value) => normalizeValue(value).includes(normalizedSearch));
  });
}

/**
 * Échappe une cellule CSV en doublant les guillemets et en encapsulant la valeur.
 *
 * @param {string} value Valeur brute à sérialiser dans le CSV.
 * @returns {string} Cellule CSV correctement échappée.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * escapeCsvCell('Jean "JR"'); // "\"Jean \"\"JR\"\"\""
 */
const escapeCsvCell = (value: string): string => `"${value.split('"').join('""')}"`;

/**
 * Transforme une liste d'utilisateurs en CSV (UTF-8) pour export.
 *
 * @param {UserWithGains[]} users Résultats filtrés à exporter (tous, sans pagination).
 * @returns {string} Contenu CSV (en-têtes inclus) prêt à être placé dans un Blob.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const csv = usersToCsv(users);
 */
export function usersToCsv(users: UserWithGains[]): string {
  const header = [
    "id",
    "displayName",
    "email",
    "phone",
    "joinedAt",
    "totalGains",
    "redeemedGains",
    "lastGainLabel",
    "lastGainAt",
    "lastGainRedeemed",
    "lastGainRedeemedAt",
  ];

  const rows = users.map((user) =>
    [
      user.id,
      user.displayName,
      user.email ?? "",
      user.phone ?? "",
      user.joinedAt,
      String(user.totalGains),
      String(user.redeemedGains),
      user.lastGainLabel,
      user.lastGainAt ?? "",
      user.lastGainRedeemed ? "true" : "false",
      user.lastGainRedeemedAt ?? "",
    ]
      .map(escapeCsvCell)
      .join(","),
  );

  return [header.map(escapeCsvCell).join(","), ...rows].join("\r\n");
}

/**
 * Résout l'organisation courante d'un utilisateur via l'impersonation super-admin,
 * l'adhésion explicite puis le profil par défaut.
 *
 * @param {DbClient} client Client de données déjà initialisé.
 * @param {string} userId Identifiant de l'utilisateur authentifié.
 * @returns {Promise<string | null>} Identifiant d'organisation ou `null` si aucun accès n'est disponible.
 * @throws {unknown} Propage les erreurs la base MySQL hors cas toléré `permission denied` sur le profil.
 * @example
 * const orgId = await resolveCurrentOrgId(db, currentUser.id);
 */
async function resolveCurrentOrgId(client: DbClient, userId: string): Promise<string | null> {
  if (typeof window !== "undefined") {
    const impersonatedOrgId = getSuperAdminImpersonatedOrgId(window.localStorage);
    if (impersonatedOrgId) return impersonatedOrgId;
  }

  const { data: membership, error: membershipError } = await client
    .from("memberships")
    .select("org_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle<MembershipOrgRow>();

  if (membershipError) throw membershipError;
  if (membership?.org_id) return membership.org_id;

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("default_org_id")
    .eq("id", userId)
    .maybeSingle<ProfileOrgRow>();

  if (profileError) {
    const message =
      profileError instanceof Error
        ? profileError.message
        : typeof profileError === "object" && profileError !== null && "message" in profileError
          ? String((profileError as { message?: unknown }).message ?? "")
          : "";
    if (message.toLowerCase().includes("permission denied")) {
      return null;
    }
    throw profileError;
  }

  return profile?.default_org_id ?? null;
}

/**
 * Charge les joueurs d'une organisation en s'adaptant au schéma SQL réellement disponible.
 *
 * Contexte : certains environnements ont un schéma `players(prenom, nom, tel, ...)`, tandis que d'autres
 * utilisent `players(full_name, display_name, phone, ...)`. PostgREST renvoie une erreur 400 si la sélection
 * contient une colonne absente : on tente donc d'abord le schéma "prenom/nom/tel", puis on bascule sur
 * l'alternative si nécessaire.
 *
 * @param {DbClient} client Client de données.
 * @param {string} orgId Organisation ciblée.
 * @returns {Promise<PlayerRow[]>} Liste brute des joueurs.
 * @throws {unknown} Propage l'erreur la base MySQL si aucun schéma n'est compatible.
 * @example
 * const players = await loadPlayersForOrg(db, orgId);
 */
async function loadPlayersForOrg(client: DbClient, orgId: string): Promise<PlayerRow[]> {
  const firstAttempt = await client
    .from("players")
    .select("id, display_name, full_name, email, phone, whatsapp_consent_at, external_id, created_at")
    .eq("org_id", orgId);

  if (!firstAttempt.error) {
    // #region debug-point users-players-schema
    emitUsersDebug("load-players:first-attempt-success", {
      orgId,
      count: Array.isArray(firstAttempt.data) ? firstAttempt.data.length : 0,
      fields: "id, display_name, full_name, email, phone, whatsapp_consent_at, external_id, created_at",
    });
    // #endregion
    return (firstAttempt.data ?? []) as PlayerRow[];
  }

  const errorMessage =
    firstAttempt.error instanceof Error
      ? firstAttempt.error.message
      : typeof firstAttempt.error === "object" && firstAttempt.error !== null && "message" in firstAttempt.error
        ? String((firstAttempt.error as { message?: unknown }).message ?? "")
        : "";

  if (!errorMessage.toLowerCase().includes("does not exist")) {
    // #region debug-point users-players-schema
    emitUsersDebug("load-players:first-attempt-error", {
      orgId,
      error: errorMessage,
    });
    // #endregion
    throw firstAttempt.error;
  }

  const fallbackAttempt = await client
    .from("players")
    .select("id, display_name, email, external_id, created_at")
    .eq("org_id", orgId);

  if (!fallbackAttempt.error) {
    // #region debug-point users-players-schema
    emitUsersDebug("load-players:fallback-success", {
      orgId,
      count: Array.isArray(fallbackAttempt.data) ? fallbackAttempt.data.length : 0,
      fields: "id, display_name, email, external_id, created_at",
    });
    // #endregion
    return (fallbackAttempt.data ?? []) as PlayerRow[];
  }

  const finalAttempt = await client
    .from("players")
    .select("id, prenom, nom, email, tel, created_at")
    .eq("org_id", orgId);

  if (finalAttempt.error) {
    // #region debug-point users-players-schema
    emitUsersDebug("load-players:final-error", {
      orgId,
      error:
        typeof finalAttempt.error === "object" && finalAttempt.error !== null && "message" in finalAttempt.error
          ? String((finalAttempt.error as { message?: unknown }).message ?? "")
          : null,
    });
    // #endregion
    throw finalAttempt.error;
  }
  // #region debug-point users-players-schema
  emitUsersDebug("load-players:final-success", {
    orgId,
    count: Array.isArray(finalAttempt.data) ? finalAttempt.data.length : 0,
    fields: "id, prenom, nom, email, tel, created_at",
  });
  // #endregion
  return (finalAttempt.data ?? []) as PlayerRow[];
}

/**
 * Charge depuis la base MySQL la liste des utilisateurs de l'organisation courante avec leurs gains.
 *
 * @param {DbClient} client Client de données initialisé côté application.
 * @param {string} userId Identifiant de l'utilisateur authentifié.
 * @returns {Promise<UserWithGains[]>} Utilisateurs enrichis et triés.
 * @throws {Error | unknown} Propage les erreurs la base MySQL de lecture.
 * @example
 * const users = await loadUsersWithGains(db, currentUser.id);
 */
export async function loadUsersWithGains(client: DbClient, userId: string): Promise<UserWithGains[]> {
  const orgId = await resolveCurrentOrgId(client, userId);
  if (!orgId) return [];

  const [players, spinsResult, winsResult, prizesResult] = await Promise.all([
    loadPlayersForOrg(client, orgId),
    client.from("spins").select("id, player_id, metadata").eq("org_id", orgId),
    client.from("wins").select("id, spin_id, prize_id, status, created_at, redeemed_at").eq("org_id", orgId),
    client.from("prizes").select("id, label").eq("org_id", orgId),
  ]);

  if (spinsResult.error) throw spinsResult.error;
  if (winsResult.error) throw winsResult.error;
  if (prizesResult.error) throw prizesResult.error;

  const users = buildUsersWithGains(
    players,
    (spinsResult.data ?? []) as SpinRow[],
    (winsResult.data ?? []) as WinRow[],
    (prizesResult.data ?? []) as PrizeRow[],
  );
  // #region debug-point users-summary
  emitUsersDebug("load-users-with-gains:success", {
    userId,
    orgId,
    playersCount: players.length,
    spinsCount: Array.isArray(spinsResult.data) ? spinsResult.data.length : 0,
    winsCount: Array.isArray(winsResult.data) ? winsResult.data.length : 0,
    prizesCount: Array.isArray(prizesResult.data) ? prizesResult.data.length : 0,
    usersCount: users.length,
    firstUser: users[0]
      ? {
          displayName: users[0].displayName,
          email: users[0].email,
          phone: users[0].phone,
          lastGainLabel: users[0].lastGainLabel,
        }
      : null,
  });
  // #endregion
  return users;
}

/**
 * Supprime un joueur de l'organisation courante via la base MySQL en laissant les politiques/cascades SQL faire le ménage lié.
 *
 * @param {DbClient} client Client de données initialisé côté application.
 * @param {string} userId Identifiant de l'utilisateur authentifié qui déclenche la suppression.
 * @param {string} playerId Identifiant du joueur à supprimer.
 * @returns {Promise<void>}
 * @throws {Error} Si aucune organisation active n'est résolue pour l'utilisateur courant.
 * @throws {unknown} Propage l'erreur la base MySQL si la suppression SQL échoue.
 * @example
 * await deletePlayerForCurrentOrg(db, currentUser.id, "player-123");
 */
export async function deletePlayerForCurrentOrg(
  client: DbClient,
  userId: string,
  playerId: string,
): Promise<void> {
  const orgId = await resolveCurrentOrgId(client, userId);
  if (!orgId) {
    throw new Error("Aucune organisation active n'est disponible pour supprimer ce joueur.");
  }

  const { error } = await client.from("players").delete().eq("org_id", orgId).eq("id", playerId);
  if (error) throw error;
}
