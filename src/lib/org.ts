import type { DbClient, AuthUser } from "./dbClient";

type MembershipRow = {
  org_id: string;
};

export type EnsureDefaultOrgResult = {
  orgId: string | null;
  created: boolean;
};

function inferOrgNameFromUser(user: AuthUser): string {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const candidates = [
    typeof meta.businessName === "string" ? meta.businessName : null,
    typeof meta.business_name === "string" ? meta.business_name : null,
    typeof meta.full_name === "string" ? meta.full_name : null,
    typeof user.email === "string" ? user.email.split("@")[0] : null,
  ].filter((value): value is string => Boolean(value && value.trim()));

  return candidates[0]?.trim() ?? "Mon organisation";
}

/**
 * S'assure qu'un utilisateur a au moins une organisation et retourne son org_id.
 *
 * Stratégie :
 * 1) cherche une membership existante ;
 * 2) sinon appelle la RPC `create_org(p_name)` côté la base MySQL (security definer) ;
 * 3) retourne l'`org_id` trouvé/créé.
 *
 * @param {DbClient} client Client de données initialisé (avec session).
 * @param {AuthUser} user Utilisateur authentifié.
 * @returns {Promise<string | null>} L'ID d'org, ou `null` si l'opération échoue (best-effort).
 * @example
 * const orgId = await ensureDefaultOrgForUser(db, user);
 */
export async function ensureDefaultOrgForUser(client: DbClient, user: AuthUser): Promise<string | null> {
  const result = await ensureDefaultOrgForUserDetailed(client, user);
  return result.orgId;
}

/**
 * Variante détaillée du bootstrap d'organisation, indiquant si l'org a été créée pendant l'appel.
 *
 * @param {DbClient} client Client de données initialisé (avec session).
 * @param {AuthUser} user Utilisateur authentifié.
 * @returns {Promise<EnsureDefaultOrgResult>} Identifiant d'org et indicateur de création.
 * @example
 * const { orgId, created } = await ensureDefaultOrgForUserDetailed(db, user);
 */
export async function ensureDefaultOrgForUserDetailed(
  client: DbClient,
  user: AuthUser,
): Promise<EnsureDefaultOrgResult> {
  try {
    const { data, error } = await client
      .from("memberships")
      .select("org_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle<MembershipRow>();

    if (!error && data?.org_id) return { orgId: data.org_id, created: false };

    const orgName = inferOrgNameFromUser(user);
    const rpc = await client.rpc<string>("create_org", { p_name: orgName });
    if (rpc.error) return { orgId: null, created: false };
    return { orgId: rpc.data ?? null, created: Boolean(rpc.data) };
  } catch {
    return { orgId: null, created: false };
  }
}
