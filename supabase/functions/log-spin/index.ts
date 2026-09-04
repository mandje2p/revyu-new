import { createClient } from "https://esm.sh/@supabase/supabase-js@2.107.0";
import { resolveLogSpinRpcFailure, shouldSelectWinServerSide } from "../_shared/hardening.ts";
import { safeTrim } from "../_shared/security.ts";

declare const Deno: {
  env: {
    get(name: string): string | undefined;
  };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

type SpinPayload = {
  metadata?: Record<string, unknown> | null;
  win?: boolean | null;
  prizeLabel?: string | null;
  segmentIndex?: number | null;
  serverSelect?: boolean | null;
};

type LogSpinRequestBody = {
  gameId: string;
  externalId: string;
  email?: string | null;
  fullName?: string | null;
  phone?: string | null;
  metadata?: Record<string, unknown> | null;
  spin?: SpinPayload | null;
};

type LogPublicSpinRow = {
  game_id: string;
  org_id: string;
  player_id: string;
  spin_id: string | null;
  win_id: string | null;
  is_win: boolean;
  prize_id: string | null;
  prize_label: string | null;
};

function jsonResponse(status: number, body: unknown, _req: Request): Response {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json; charset=utf-8",
  };
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders,
  });
}

/**
 * Supabase Edge Function publique (verify_jwt=false) pour tracer/enrichir un spin.
 *
 * Le choix du gain gagnant est désormais effectué côté SQL via `public.log_public_spin`,
 * ce qui permet de garantir en une seule transaction :
 * - l'idempotence `(game_id, player_id)` ;
 * - la décrémentation atomique du stock ;
 * - le retour du même résultat pour les retries réseau.
 *
 * Variables d'environnement :
 * - SUPABASE_URL : URL du projet Supabase
 * - SERVICE_ROLE_KEY : service role key (secret user-defined, recommandé)
 * - SUPABASE_SERVICE_ROLE_KEY : fallback (legacy)
 *
 * Entrée (JSON) :
 * {
 *   "gameId": "<uuid>",
 *   "externalId": "ex_...",
 *   "email": "a@b.com",
 *   "fullName": "Alice",
 *   "phone": "0600000000",
 *   "metadata": { ... },
 *   "spin": { "serverSelect": true, "metadata": {...} }
 * }
 */
Deno.serve(async (req: Request) => {
  // Allow all origins for public game endpoint - CORS enabled
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "content-type, authorization, x-client-info, apikey",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Content-Type": "application/json",
  };

  if (req.method === "OPTIONS") return new Response(JSON.stringify({}), { status: 200, headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse(405, { error: "Method not allowed" }, req);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  // `SERVICE_ROLE_KEY` est un secret user-defined (recommandé).
  // Fallback : ancienne clé stockée dans `SUPABASE_SERVICE_ROLE_KEY`.
  const serviceRoleKey = Deno.env.get("SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(500, {
      error: "Missing SUPABASE_URL or SERVICE_ROLE_KEY (fallback: SUPABASE_SERVICE_ROLE_KEY)",
    }, req);
  }

  let body: LogSpinRequestBody;
  try {
    body = (await req.json()) as LogSpinRequestBody;
  } catch {
    return jsonResponse(400, { error: "Invalid JSON body" }, req);
  }

  const gameId = safeTrim(body.gameId);
  const externalId = safeTrim(body.externalId);
  if (!gameId) return jsonResponse(400, { error: "gameId is required" }, req);
  if (!externalId) return jsonResponse(400, { error: "externalId is required" }, req);

  const email = safeTrim(body.email);
  const fullName = safeTrim(body.fullName);
  const phone = safeTrim(body.phone);

  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const mergedMetadata: Record<string, unknown> = {
    ...(body.metadata && typeof body.metadata === "object" ? body.metadata : {}),
    user_agent: req.headers.get("user-agent") ?? null,
  };

  const shouldRequestSpin = shouldSelectWinServerSide(body.spin);
  const clientPrizeLabel = safeTrim(body.spin?.prizeLabel);
  console.log("[log-spin] gameId=", gameId, "externalId=", externalId, "prizeLabel=", JSON.stringify(clientPrizeLabel), "shouldRequestSpin=", shouldRequestSpin);
  const { data, error } = await client
    .rpc("log_public_spin", {
      p_game_id: gameId,
      p_external_id: externalId,
      p_email: email,
      p_full_name: fullName,
      p_phone: phone,
      p_metadata: mergedMetadata,
      p_request_spin: shouldRequestSpin,
      p_spin_metadata: body.spin?.metadata && typeof body.spin.metadata === "object" ? body.spin.metadata : {},
      p_prize_label: clientPrizeLabel,
    })
    .single<LogPublicSpinRow>();

  console.log("[log-spin] rpc_result=", JSON.stringify({ data, error: error ? { message: error.message, code: error.code } : null }));

  if (error) {
    const mappedError = resolveLogSpinRpcFailure(error);
    if (mappedError) {
      return jsonResponse(mappedError.status, { error: mappedError.error }, req);
    }
    return jsonResponse(500, { error: "Failed to log spin", details: error.message }, req);
  }

  return jsonResponse(200, {
    ok: true,
    gameId: data.game_id,
    orgId: data.org_id,
    playerId: data.player_id,
    spinId: data.spin_id,
    winId: data.win_id,
    spinResult: {
      win: Boolean(data.is_win),
      prizeId: data.prize_id,
      prizeLabel: data.prize_label,
    },
  }, req);
});
