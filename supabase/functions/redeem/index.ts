import { createClient } from "https://esm.sh/@supabase/supabase-js@2.107.0";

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

type RedemptionRow = {
  id: string;
  org_id: string;
  win_id: string;
  redeemed_at: string | null;
  issued_to_email: string | null;
  win?: { status: string; redeemed_at: string | null; prize?: { label: string | null } | null } | null;
};

Deno.serve(async (req) => {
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
    .select("id, org_id, win_id, redeemed_at, issued_to_email, win:wins(status, redeemed_at, prize:prizes(label))")
    .eq("token", token)
    .maybeSingle<RedemptionRow>();

  if (redemptionError) return jsonResponse(500, { error: "Failed to lookup redemption", details: redemptionError.message });
  if (!redemption) return jsonResponse(404, { error: "Redemption not found" });

  if (redemption.redeemed_at || redemption.win?.redeemed_at || redemption.win?.status === "redeemed") {
    return jsonResponse(409, {
      error: "Already redeemed",
      redeemedAt: redemption.redeemed_at ?? redemption.win?.redeemed_at ?? null,
      prizeLabel: redemption.win?.prize?.label ?? null,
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
    email: redemption.issued_to_email ?? null,
  });
});
