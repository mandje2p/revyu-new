import { createClient } from "https://esm.sh/@supabase/supabase-js@2.107.0";
import { buildCorsHeaders, isAllowedOrigin, readAllowedFrontendOrigins, safeTrim } from "../_shared/security.ts";

declare const Deno: {
  env: {
    get(name: string): string | undefined;
  };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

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

function jsonResponse(status: number, body: unknown, req: Request): Response {
  const corsHeaders = buildCorsHeaders(req, readAllowedFrontendOrigins(Deno.env));
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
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
    .eq("is_active", true)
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
    .eq("is_active", true)
    .ilike("label", prizeLabel)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle<{ id: string }>();

  if (insensitiveMatch.error) return null;
  return insensitiveMatch.data?.id ?? null;
}

/**
 * Retrouve une tentative déjà persistée pour éviter qu'un même `externalId` ne génère plusieurs spins/wins.
 *
 * @param {ReturnType<typeof createClient>} client Client Supabase service role.
 * @param {string} gameId Identifiant du jeu concerné.
 * @param {string} playerId Identifiant du joueur résolu.
 * @returns {Promise<{ spinId: string; winId: string | null } | null>} Dernier spin connu et son win éventuel.
 * @throws {Error} Propage les erreurs Supabase lors de la lecture de l'historique.
 * @example
 * await resolveExistingSpinAttempt(client, "game-123", "player-456");
 */
async function resolveExistingSpinAttempt(
  client: ReturnType<typeof createClient>,
  gameId: string,
  playerId: string,
): Promise<{ spinId: string; winId: string | null } | null> {
  const { data, error } = await client
    .from("spins")
    .select("id, wins(id)")
    .eq("game_id", gameId)
    .eq("player_id", playerId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string; wins?: Array<{ id: string }> | null }>();

  if (error) throw error;
  if (!data?.id) return null;

  return {
    spinId: data.id,
    winId: Array.isArray(data.wins) && data.wins[0]?.id ? data.wins[0].id : null,
  };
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
Deno.serve(async (req: Request) => {
  const allowedOrigins = readAllowedFrontendOrigins(Deno.env);
  const corsHeaders = buildCorsHeaders(req, allowedOrigins);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse(405, { error: "Method not allowed" }, req);
  if (!isAllowedOrigin(req, allowedOrigins)) return jsonResponse(403, { error: "Origin not allowed" }, req);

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

  const { data: game, error: gameError } = await client
    .from("games")
    .select("id, org_id, is_active")
    .eq("id", gameId)
    .maybeSingle();

  if (gameError) return jsonResponse(500, { error: "Failed to load game", details: gameError.message }, req);
  if (!game) return jsonResponse(404, { error: "Game not found" }, req);
  if (!(game as { is_active?: boolean }).is_active) return jsonResponse(403, { error: "Game is not active" }, req);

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
      return jsonResponse(500, { error: "Failed to upsert player", details: upsertError.message }, req);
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

    if (lookupError) return jsonResponse(500, { error: "Failed to lookup player by email", details: lookupError.message }, req);
    if (!existingByEmail) return jsonResponse(409, { error: "Email already exists" }, req);

    const { data: existingWins, error: winsLookupError } = await client
      .from("spins")
      .select("id, wins!inner(id)")
      .eq("game_id", gameId)
      .eq("player_id", (existingByEmail as { id: string }).id)
      .limit(1);

    if (winsLookupError) {
      return jsonResponse(500, { error: "Failed to lookup existing wins", details: winsLookupError.message }, req);
    }

    if (Array.isArray(existingWins) && existingWins.length > 0) {
      return jsonResponse(409, { error: "Déjà joué et gagné avec cet email." }, req);
    }

    return jsonResponse(409, { error: "Cet email a déjà été utilisé." }, req);
  } else {
    playerId = (upserted as { id: string }).id;
  }

  if (!playerId) return jsonResponse(500, { error: "Unable to resolve player" }, req);

  const mergedMetadata: Record<string, unknown> = {
    ...(body.metadata && typeof body.metadata === "object" ? body.metadata : {}),
    user_agent: req.headers.get("user-agent") ?? null,
  };

  let spinId: string | null = null;
  let winId: string | null = null;

  if (body.spin) {
    const existingAttempt = await resolveExistingSpinAttempt(client, gameId, playerId);
    if (existingAttempt) {
      return jsonResponse(200, {
        ok: true,
        gameId,
        orgId,
        playerId,
        spinId: existingAttempt.spinId,
        winId: existingAttempt.winId,
      }, req);
    }

    const spin: SpinPayload = body.spin;
    let prizeId: string | null = null;
    if (spin.win) {
      const prizeLabel = safeTrim(spin.prizeLabel);
      if (!prizeLabel) return jsonResponse(400, { error: "Winning spins require a valid prizeLabel" }, req);

      prizeId = await resolvePrizeId(client, orgId, gameId, prizeLabel);
      if (!prizeId) return jsonResponse(400, { error: "Winning spins require an existing active prize" }, req);
    }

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

    if (spinError) return jsonResponse(500, { error: "Failed to insert spin", details: spinError.message }, req);
    spinId = (insertedSpin as { id: string }).id;

    if (spin.win) {
      const { data: insertedWin, error: winError } = await client
        .from("wins")
        .insert({ org_id: orgId, spin_id: spinId, prize_id: prizeId })
        .select("id")
        .single();

      if (winError) return jsonResponse(500, { error: "Failed to insert win", details: winError.message }, req);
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
  }, req);
});
