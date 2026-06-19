// @ts-ignore Remote ESM import resolved by the Supabase Edge Functions runtime.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.107.0";

declare const Deno: {
  serve(handler: (req: Request) => Response | Promise<Response>): void;
  env: {
    get(name: string): string | undefined;
  };
};

type RedeemRequestBody = {
  token: string;
};

const corsHeaders: HeadersInit = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse(405, { error: "Method not allowed" });

  const supabaseUrl = safeTrim(Deno.env.get("SUPABASE_URL"));
  const serviceRoleKey = safeTrim(Deno.env.get("SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(500, {
      error: "Missing SUPABASE_URL or SERVICE_ROLE_KEY (fallback: SUPABASE_SERVICE_ROLE_KEY)",
    });
  }

  let body: RedeemRequestBody;
  try {
    body = (await req.json()) as RedeemRequestBody;
  } catch {
    return jsonResponse(400, { error: "Invalid JSON body" });
  }

  const token = safeTrim(body.token);
  if (!token) return jsonResponse(400, { error: "token is required" });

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

  if (redemptionError) return jsonResponse(500, { error: "Failed to lookup redemption", details: redemptionError.message });
  if (!redemption) return jsonResponse(404, { error: "Redemption not found" });

  const businessInfo = await resolveBusinessInfo(client, redemption.org_id, redemption.win?.spin?.game_id ?? null);
  const clientInfo = buildClientInfo(redemption);

  if (redemption.redeemed_at || redemption.win?.redeemed_at || redemption.win?.status === "redeemed") {
    return jsonResponse(409, {
      error: "Already redeemed",
      redeemedAt: redemption.redeemed_at ?? redemption.win?.redeemed_at ?? null,
      prizeLabel: redemption.win?.prize?.label ?? null,
      businessName: businessInfo.name,
      logoDataUrl: businessInfo.logoDataUrl,
      client: clientInfo,
    });
  }

  const nowIso = new Date().toISOString();

  const { data: updatedRedemptions, error: updateRedemptionError } = await client
    .from("win_redemptions")
    .update({ redeemed_at: nowIso })
    .eq("id", redemption.id)
    .is("redeemed_at", null)
    .select("id, redeemed_at");

  if (updateRedemptionError) {
    return jsonResponse(500, { error: "Failed to redeem token", details: updateRedemptionError.message });
  }

  if (!updatedRedemptions || updatedRedemptions.length === 0) {
    return jsonResponse(409, {
      error: "Already redeemed",
      redeemedAt: nowIso,
      prizeLabel: redemption.win?.prize?.label ?? null,
      businessName: businessInfo.name,
      logoDataUrl: businessInfo.logoDataUrl,
      client: clientInfo,
    });
  }

  const { error: updateWinError } = await client
    .from("wins")
    .update({ redeemed_at: nowIso, status: "redeemed" })
    .eq("id", redemption.win_id)
    .neq("status", "canceled")
    .is("redeemed_at", null);

  if (updateWinError) return jsonResponse(500, { error: "Failed to update win", details: updateWinError.message });

  return jsonResponse(200, {
    ok: true,
    redeemedAt: nowIso,
    prizeLabel: redemption.win?.prize?.label ?? null,
    businessName: businessInfo.name,
    logoDataUrl: businessInfo.logoDataUrl,
    client: clientInfo,
  });
});
