// @ts-ignore Remote ESM import resolved by the Supabase Edge Functions runtime.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.107.0";
import { resolveRedeemRpcFailure } from "../_shared/hardening.ts";
import { buildCorsHeaders, extractBearerToken, isAllowedOrigin, readAllowedFrontendOrigins, safeTrim } from "../_shared/security.ts";

declare const Deno: {
  serve(handler: (req: Request) => Response | Promise<Response>): void;
  env: {
    get(name: string): string | undefined;
  };
};

type RedeemRequestBody = {
  token: string;
  /**
   * Mode d'appel :
   * - "read" : retourne les informations du gain sans authentification (consultation publique).
   * - "validate" : consomme le QR code. Requiert un membre authentifié de l'org.
   * Par défaut : "read" pour la sécurité (l'UI déclenche explicitement "validate" au clic).
   */
  action?: "read" | "validate";
};

function jsonResponse(status: number, body: unknown, req: Request): Response {
  const corsHeaders = buildCorsHeaders(req, readAllowedFrontendOrigins(Deno.env));
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

type RedemptionRow = {
  id: string;
  org_id: string;
  win_id: string;
  redeemed_at: string | null;
  issued_to_email: string | null;
  issued_to_full_name: string | null;
  issued_to_phone: string | null;
  win?: {
    status: string;
    redeemed_at: string | null;
    prize?: { label: string | null } | null;
    spin?: { game_id: string | null } | null;
  } | null;
};

type BusinessInfo = {
  name: string | null;
  logoDataUrl: string | null;
};

type MemberUser = {
  id: string;
  email?: string | null;
};

type RedeemWinTokenRow = {
  org_id: string;
  win_id: string;
  redeemed_at: string;
  already_redeemed: boolean;
};

/**
 * Charge les éléments de branding utiles à l'écran de remise public.
 *
 * @param {ReturnType<typeof createClient>} client Client Supabase service role.
 * @param {string} orgId Identifiant de l'organisation du gain.
 * @param {string | null} gameId Identifiant du jeu lié à la remise.
 * @returns {Promise<BusinessInfo>} Nom du commerce et logo éventuel.
 * @throws {never} Ne lève pas d'erreur ; retourne des champs `null` en cas d'absence de config.
 * @example
 * await resolveBusinessInfo(client, "org-123", "game-456");
 */
async function resolveBusinessInfo(
  client: ReturnType<typeof createClient>,
  orgId: string,
  gameId: string | null,
): Promise<BusinessInfo> {
  const latestOrgConfig = await client
    .from("configs")
    .select("data")
    .eq("org_id", orgId)
    .eq("key", "orgConfigs")
    .order("version", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ data?: Record<string, unknown> | null }>();

  const configPayload = isRecord(latestOrgConfig.data?.data) ? latestOrgConfig.data?.data : null;
  const configName = safeTrim(configPayload?.name);

  const orgResponse = configName
    ? { data: null, error: null }
    : await client.from("orgs").select("name").eq("id", orgId).maybeSingle<{ name?: string | null }>();

  const gameConfigResponse = gameId
    ? await client
        .from("configs")
        .select("data")
        .eq("game_id", gameId)
        .is("key", null)
        .order("version", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<{ data?: Record<string, unknown> | null }>()
    : { data: null, error: null };

  const gameConfig = isRecord(gameConfigResponse.data?.data) ? gameConfigResponse.data.data : null;
  const branding = isRecord(gameConfig?.branding) ? gameConfig.branding : null;

  return {
    name: configName ?? (orgResponse.error ? null : safeTrim(orgResponse.data?.name)),
    logoDataUrl: safeTrim(branding?.logoDataUrl),
  };
}

/**
 * Extrait les informations client transmises lors de l'émission du QR code.
 *
 * @param {RedemptionRow} redemption Ligne de remise trouvée par token.
 * @returns {{ fullName: string | null; email: string | null; phone: string | null }} Coordonnées client prêtes à exposer.
 * @throws {never} Ne lève pas d'erreur ; retourne simplement les valeurs normalisées ou `null`.
 * @example
 * buildClientInfo(redemption);
 */
function buildClientInfo(redemption: RedemptionRow): { fullName: string | null; email: string | null; phone: string | null } {
  return {
    fullName: redemption.issued_to_full_name ?? null,
    email: redemption.issued_to_email ?? null,
    phone: redemption.issued_to_phone ?? null,
  };
}

/**
 * Vérifie que le bearer token de la requête correspond à un utilisateur Supabase authentifié.
 *
 * Le contrôle d'appartenance à l'organisation (via la table `memberships`) est
 * désactivé par défaut pour fluidifier le parcours de validation côté commerçant ;
 * il peut être réactivé en définissant la variable d'environnement
 * `REDEEM_REQUIRE_MEMBERSHIP=true`. Cela permet d'autoriser tout utilisateur
 * authentifié à valider un gain, tout en gardant la porte ouverte pour un contrôle
 * fin par rôle.
 *
 * @param {ReturnType<typeof createClient>} client Client Supabase service role.
 * @param {Request} req Requête HTTP porteuse éventuelle d'un access token utilisateur.
 * @param {string} orgId Organisation propriétaire du token de remise (réservé pour le check optionnel).
 * @returns {Promise<MemberUser | null>} Utilisateur authentifié, ou `null` si pas d'auth.
 * @throws {Error} Propage les erreurs critiques de validation Auth/Supabase.
 * @example
 * await resolveRequestMember(client, req, "org-123");
 */
async function resolveRequestMember(
  client: ReturnType<typeof createClient>,
  req: Request,
  orgId: string,
): Promise<MemberUser | null> {
  const accessToken = extractBearerToken(req);
  if (!accessToken) return null;

  const authResponse = await client.auth.getUser(accessToken);
  if (authResponse.error || !authResponse.data.user?.id) return null;

  const user = authResponse.data.user;

  const requireMembership = (Deno.env.get("REDEEM_REQUIRE_MEMBERSHIP") ?? "").toLowerCase() === "true";
  if (requireMembership) {
    const membership = await client
      .from("memberships")
      .select("org_id")
      .eq("org_id", orgId)
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle<{ org_id: string }>();

    if (membership.error || !membership.data?.org_id) return null;
  }

  return { id: user.id, email: typeof user.email === "string" ? user.email : null };
}

Deno.serve(async (req: Request) => {
  const allowedOrigins = readAllowedFrontendOrigins(Deno.env);
  const corsHeaders = buildCorsHeaders(req, allowedOrigins);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse(405, { error: "Method not allowed" }, req);
  if (!isAllowedOrigin(req, allowedOrigins)) return jsonResponse(403, { error: "Origin not allowed" }, req);

  const supabaseUrl = safeTrim(Deno.env.get("SUPABASE_URL"));
  const serviceRoleKey = safeTrim(Deno.env.get("SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(500, {
      error: "Missing SUPABASE_URL or SERVICE_ROLE_KEY (fallback: SUPABASE_SERVICE_ROLE_KEY)",
    }, req);
  }

  let body: RedeemRequestBody;
  try {
    body = (await req.json()) as RedeemRequestBody;
  } catch {
    return jsonResponse(400, { error: "Invalid JSON body" }, req);
  }

  const token = safeTrim(body.token);
  if (!token) return jsonResponse(400, { error: "token is required" }, req);

  const action = body.action === "validate" ? "validate" : "read";

  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: redemption, error: redemptionError } = await client
    .from("win_redemptions")
    .select(
      "id, org_id, win_id, redeemed_at, issued_to_email, issued_to_full_name, issued_to_phone, win:wins(status, redeemed_at, prize:prizes(label), spin:spins(game_id))",
    )
    .eq("token", token)
    .maybeSingle<RedemptionRow>();

  if (redemptionError) return jsonResponse(500, { error: "Failed to lookup redemption", details: redemptionError.message }, req);
  if (!redemption) return jsonResponse(404, { error: "Redemption not found" }, req);

  const businessInfo = await resolveBusinessInfo(client, redemption.org_id, redemption.win?.spin?.game_id ?? null);
  const clientInfo = buildClientInfo(redemption);
  const prizeLabel = redemption.win?.prize?.label ?? null;
  const alreadyRedeemedAt = redemption.redeemed_at ?? redemption.win?.redeemed_at ?? null;

  if (action === "read") {
    return jsonResponse(200, {
      ok: true,
      mode: "read",
      status: alreadyRedeemedAt ? "redeemed" : "pending",
      redeemedAt: alreadyRedeemedAt,
      prizeLabel,
      businessName: businessInfo.name,
      logoDataUrl: businessInfo.logoDataUrl,
      client: clientInfo,
    }, req);
  }

  // action === "validate" : on exige au minimum un utilisateur Supabase authentifié.
  // Le check d'appartenance à l'org est désactivé par défaut (voir env REDEEM_REQUIRE_MEMBERSHIP).
  // Note: on utilise console.error (et pas console.log) pour que les logs passent
  // le filtre de sévérité par défaut du dashboard Supabase Edge Functions.
  console.error("[redeem] validate: incoming auth header", req.headers.get("authorization")?.slice(0, 40) ?? "<absent>");
  console.error("[redeem] validate: action/action token/org", { action, hasToken: Boolean(token), orgId: redemption.org_id });
  const member = await resolveRequestMember(client, req, redemption.org_id);
  if (!member) {
    console.error("[redeem] validate: member resolution failed", {
      authHeaderPresent: Boolean(req.headers.get("authorization")),
      authHeaderPrefix: req.headers.get("authorization")?.slice(0, 20) ?? "<absent>",
    });
    return jsonResponse(401, {
      error: "Vous devez être connecté au dashboard Nina pour valider ce gain.",
      prizeLabel,
      businessName: businessInfo.name,
      logoDataUrl: businessInfo.logoDataUrl,
      client: clientInfo,
    }, req);
  }
  console.error("[redeem] validate: member resolved", { userId: member.id, email: member.email });

  const requireMembership = (Deno.env.get("REDEEM_REQUIRE_MEMBERSHIP") ?? "").toLowerCase() === "true";

  const { data: redeemed, error: redeemError } = await client
    .rpc("redeem_win_token", {
      p_token: token,
      p_member_user_id: member.id,
      p_require_membership: requireMembership,
    })
    .single<RedeemWinTokenRow>();

  if (redeemError) {
    const mappedError = resolveRedeemRpcFailure(redeemError);
    if (mappedError?.status === 401) {
      return jsonResponse(401, {
        error: mappedError.error,
        prizeLabel,
        businessName: businessInfo.name,
        logoDataUrl: businessInfo.logoDataUrl,
        client: clientInfo,
      }, req);
    }
    if (mappedError) return jsonResponse(mappedError.status, { error: mappedError.error }, req);
    return jsonResponse(500, { error: "Failed to redeem token", details: redeemError.message }, req);
  }

  if (redeemed.already_redeemed) {
    return jsonResponse(409, {
      error: "Already redeemed",
      redeemedAt: redeemed.redeemed_at ?? alreadyRedeemedAt,
      prizeLabel,
      businessName: businessInfo.name,
      logoDataUrl: businessInfo.logoDataUrl,
      client: clientInfo,
    }, req);
  }

  return jsonResponse(200, {
    ok: true,
    mode: "validate",
    redeemedAt: redeemed.redeemed_at,
    prizeLabel,
    businessName: businessInfo.name,
    logoDataUrl: businessInfo.logoDataUrl,
    client: clientInfo,
  }, req);
});
