import { createClient } from "https://esm.sh/@supabase/supabase-js@2.107.0";

type SpinPayload = {
  win: boolean;
  prizeLabel?: string | null;
  segmentIndex?: number | null;
  metadata?: Record<string, unknown> | null;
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

function isUniqueEmailViolation(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null;
  return Boolean(
    e &&
      e.code === "23505" &&
      typeof e.message === "string" &&
      // Index/constraint name défini par la migration du repo.
      (e.message.includes("players_org_email_uidx") || e.message.includes("players_org_email_key")),
  );
}

async function resolvePrizeId(
  client: ReturnType<typeof createClient>,
  orgId: string,
  gameId: string,
  prizeLabel: string,
): Promise<string | null> {
  const exactMatch = await client
    .from("prizes")
    .select("id")
    .eq("org_id", orgId)
    .eq("game_id", gameId)
    .eq("label", prizeLabel)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle<{ id: string }>();

  if (!exactMatch.error && exactMatch.data?.id) return exactMatch.data.id;

  const insensitiveMatch = await client
    .from("prizes")
    .select("id")
    .eq("org_id", orgId)
    .eq("game_id", gameId)
    .ilike("label", prizeLabel)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle<{ id: string }>();

  if (insensitiveMatch.error) return null;
  return insensitiveMatch.data?.id ?? null;
}

/**
 * Supabase Edge Function publique (verify_jwt=false) pour tracer un spin :
 * - upsert d'un player via (org_id, external_id) ; l'email est optionnel
 * - insertion d'un spin et, si `spin.win=true`, insertion d'un win (avec résolution optionnelle de `prize_id` via `prizeLabel`)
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
 *   "spin": { "win": true, "prizeLabel": "BOISSON", "segmentIndex": 3, "metadata": {...} }
 * }
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse(405, { error: "Method not allowed" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  // `SERVICE_ROLE_KEY` est un secret user-defined (recommandé).
  // Fallback : ancienne clé stockée dans `SUPABASE_SERVICE_ROLE_KEY`.
  const serviceRoleKey = Deno.env.get("SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(500, {
      error: "Missing SUPABASE_URL or SERVICE_ROLE_KEY (fallback: SUPABASE_SERVICE_ROLE_KEY)",
    });
  }

  let body: LogSpinRequestBody;
  try {
    body = (await req.json()) as LogSpinRequestBody;
  } catch {
    return jsonResponse(400, { error: "Invalid JSON body" });
  }

  const gameId = safeTrim(body.gameId);
  const externalId = safeTrim(body.externalId);
  if (!gameId) return jsonResponse(400, { error: "gameId is required" });
  if (!externalId) return jsonResponse(400, { error: "externalId is required" });

  const email = safeTrim(body.email);
  const fullName = safeTrim(body.fullName);
  const phone = safeTrim(body.phone);

  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: game, error: gameError } = await client
    .from("games")
    .select("id, org_id")
    .eq("id", gameId)
    .maybeSingle();

  if (gameError) return jsonResponse(500, { error: "Failed to load game", details: gameError.message });
  if (!game) return jsonResponse(404, { error: "Game not found" });

  const orgId = (game as { org_id: string }).org_id;

  const playerPayload: Record<string, unknown> = {
    org_id: orgId,
    external_id: externalId,
  };
  if (email) playerPayload.email = email;
  if (fullName) {
    // Compat : display_name existe déjà dans la DB.
    playerPayload.full_name = fullName;
    playerPayload.display_name = fullName;
  }
  if (phone) playerPayload.phone = phone;

  let playerId: string | null = null;

  const { data: upserted, error: upsertError } = await client
    .from("players")
    .upsert(playerPayload, { onConflict: "org_id,external_id" })
    .select("id")
    .single();

  if (upsertError) {
    if (!email || !isUniqueEmailViolation(upsertError)) {
      return jsonResponse(500, { error: "Failed to upsert player", details: upsertError.message });
    }

    // Conflit sur email unique : on récupère le player existant sur (org_id, email) pour bloquer
    // la réutilisation d'un email déjà gagnant au lieu d'écraser l'ancien joueur.
    const { data: existingByEmail, error: lookupError } = await client
      .from("players")
      .select("id")
      .eq("org_id", orgId)
      .eq("email", email)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (lookupError) return jsonResponse(500, { error: "Failed to lookup player by email", details: lookupError.message });
    if (!existingByEmail) return jsonResponse(409, { error: "Email already exists" });

    const { data: existingWins, error: winsLookupError } = await client
      .from("spins")
      .select("id, wins!inner(id)")
      .eq("game_id", gameId)
      .eq("player_id", (existingByEmail as { id: string }).id)
      .limit(1);

    if (winsLookupError) {
      return jsonResponse(500, { error: "Failed to lookup existing wins", details: winsLookupError.message });
    }

    if (Array.isArray(existingWins) && existingWins.length > 0) {
      return jsonResponse(409, { error: "Déjà joué et gagné avec cet email." });
    }

    return jsonResponse(409, { error: "Cet email a déjà été utilisé." });
  } else {
    playerId = (upserted as { id: string }).id;
  }

  if (!playerId) return jsonResponse(500, { error: "Unable to resolve player" });

  const mergedMetadata: Record<string, unknown> = {
    ...(body.metadata && typeof body.metadata === "object" ? body.metadata : {}),
    user_agent: req.headers.get("user-agent") ?? null,
  };

  let spinId: string | null = null;
  let winId: string | null = null;

  if (body.spin) {
    const spin: SpinPayload = body.spin;
    const spinMeta = {
      ...mergedMetadata,
      ...(spin.metadata && typeof spin.metadata === "object" ? spin.metadata : {}),
      win: Boolean(spin.win),
      prize_label: typeof spin.prizeLabel === "string" ? spin.prizeLabel : null,
      segment_index: typeof spin.segmentIndex === "number" ? spin.segmentIndex : null,
    };

    const { data: insertedSpin, error: spinError } = await client
      .from("spins")
      .insert({ org_id: orgId, game_id: gameId, player_id: playerId, metadata: spinMeta })
      .select("id")
      .single();

    if (spinError) return jsonResponse(500, { error: "Failed to insert spin", details: spinError.message });
    spinId = (insertedSpin as { id: string }).id;

    if (spin.win) {
      let prizeId: string | null = null;
      const prizeLabel = safeTrim(spin.prizeLabel);
      if (prizeLabel) {
        prizeId = await resolvePrizeId(client, orgId, gameId, prizeLabel);
      }

      const { data: insertedWin, error: winError } = await client
        .from("wins")
        .insert({ org_id: orgId, spin_id: spinId, prize_id: prizeId })
        .select("id")
        .single();

      if (winError) return jsonResponse(500, { error: "Failed to insert win", details: winError.message });
      winId = (insertedWin as { id: string }).id;
    }
  }

  return jsonResponse(200, {
    ok: true,
    gameId,
    orgId,
    playerId,
    spinId,
    winId,
  });
});
