import type { SupabaseClient, User } from "@supabase/supabase-js";

type MembershipRow = {
  org_id: string;
};

function inferOrgNameFromUser(user: User): string {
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
 * 2) sinon appelle la RPC `create_org(p_name)` côté Supabase (security definer) ;
 * 3) retourne l'`org_id` trouvé/créé.
 *
 * @param {SupabaseClient} client Client Supabase initialisé (avec session).
 * @param {User} user Utilisateur authentifié.
 * @returns {Promise<string | null>} L'ID d'org, ou `null` si l'opération échoue (best-effort).
 * @example
 * const orgId = await ensureDefaultOrgForUser(supabase, user);
 */
export async function ensureDefaultOrgForUser(client: SupabaseClient, user: User): Promise<string | null> {
  try {
    const { data, error } = await client
      .from("memberships")
      .select("org_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle<MembershipRow>();

    if (!error && data?.org_id) return data.org_id;

    const orgName = inferOrgNameFromUser(user);
    const rpc = await client.rpc<string>("create_org", { p_name: orgName });
    if (rpc.error) return null;
    return rpc.data ?? null;
  } catch {
    return null;
  }
}

