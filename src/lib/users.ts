import type { SupabaseClient } from "@supabase/supabase-js";

export type PlayerRow = {
  id: string;
  display_name: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  created_at: string;
};

export type SpinRow = {
  id: string;
  player_id: string;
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

export type UserWithGains = {
  id: string;
  displayName: string;
  email: string | null;
  phone: string | null;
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

const normalizeValue = (value: string | null | undefined): string => value?.trim().toLowerCase() ?? "";

/**
 * Agrège les données joueurs/spins/gains en une vue exploitable par l'interface utilisateurs.
 *
 * @param {PlayerRow[]} players Joueurs Supabase de l'organisation courante.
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
  const spinPlayerMap = new Map(spins.map((spin) => [spin.id, spin.player_id]));
  const prizeNameMap = new Map(prizes.map((prize) => [prize.id, prize.label]));
  const gainsByPlayerId = new Map<
    string,
    Array<{ createdAt: string; redeemed: boolean; redeemedAt: string | null; label: string }>
  >();

  for (const win of wins) {
    if (win.status === "canceled") continue;
    const playerId = spinPlayerMap.get(win.spin_id);
    if (!playerId) continue;

    const current = gainsByPlayerId.get(playerId) ?? [];
    const redeemed = win.status === "redeemed" || Boolean(win.redeemed_at);
    current.push({
      createdAt: win.created_at,
      redeemed,
      redeemedAt: redeemed ? win.redeemed_at ?? null : null,
      label: win.prize_id ? prizeNameMap.get(win.prize_id) ?? "Gain sans lot" : "Gain sans lot",
    });
    gainsByPlayerId.set(playerId, current);
  }

  return [...players]
    .map((player) => {
      const playerGains = (gainsByPlayerId.get(player.id) ?? []).sort((left, right) =>
        right.createdAt.localeCompare(left.createdAt),
      );
      const totalGains = playerGains.length;
      const redeemedGains = playerGains.filter((gain) => gain.redeemed).length;
      const lastGain = playerGains[0] ?? null;
      const displayName =
        player.full_name?.trim() ||
        player.display_name?.trim() ||
        player.email?.trim() ||
        player.phone?.trim() ||
        "Utilisateur sans nom";

      return {
        id: player.id,
        displayName,
        email: player.email,
        phone: player.phone,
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
 * @returns {UserWithGains[]} Liste filtrée prête à afficher.
 * @throws {never} Ne lève pas d'erreur ; un terme vide retourne simplement la liste correspondante au filtre.
 * @example
 * const visibleUsers = filterUsersWithGains(users, "marie", "withGains");
 */
export function filterUsersWithGains(
  users: UserWithGains[],
  searchTerm: string,
  gainFilter: UserGainFilter,
): UserWithGains[] {
  const normalizedSearch = searchTerm.trim().toLowerCase();

  return users.filter((user) => {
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

async function resolveCurrentOrgId(client: SupabaseClient, userId: string): Promise<string | null> {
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
 * Charge depuis Supabase la liste des utilisateurs de l'organisation courante avec leurs gains.
 *
 * @param {SupabaseClient} client Client Supabase initialisé côté application.
 * @param {string} userId Identifiant de l'utilisateur authentifié.
 * @returns {Promise<UserWithGains[]>} Utilisateurs enrichis et triés.
 * @throws {Error | unknown} Propage les erreurs Supabase de lecture.
 * @example
 * const users = await loadUsersWithGains(supabase, currentUser.id);
 */
export async function loadUsersWithGains(client: SupabaseClient, userId: string): Promise<UserWithGains[]> {
  const orgId = await resolveCurrentOrgId(client, userId);
  if (!orgId) return [];

  const [playersResult, spinsResult, winsResult, prizesResult] = await Promise.all([
    client.from("players").select("id, display_name, full_name, email, phone, created_at").eq("org_id", orgId),
    client.from("spins").select("id, player_id").eq("org_id", orgId),
    client.from("wins").select("id, spin_id, prize_id, status, created_at, redeemed_at").eq("org_id", orgId),
    client.from("prizes").select("id, label").eq("org_id", orgId),
  ]);

  if (playersResult.error) throw playersResult.error;
  if (spinsResult.error) throw spinsResult.error;
  if (winsResult.error) throw winsResult.error;
  if (prizesResult.error) throw prizesResult.error;

  return buildUsersWithGains(
    (playersResult.data ?? []) as PlayerRow[],
    (spinsResult.data ?? []) as SpinRow[],
    (winsResult.data ?? []) as WinRow[],
    (prizesResult.data ?? []) as PrizeRow[],
  );
}
