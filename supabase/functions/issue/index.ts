  import { createClient } from "https://esm.sh/@supabase/supabase-js@2.107.0";
  import QRCode from "https://esm.sh/qrcode@1.5.4";
  import {
    buildCorsHeaders,
    hasExpectedInternalSecret,
    isAllowedOrigin,
    readAllowedFrontendOrigins,
    safeTrim,
  } from "../_shared/security.ts";

  declare const Deno: {
    env: {
      get(name: string): string | undefined;
    };
    serve(handler: (req: Request) => Response | Promise<Response>): void;
  };

  type IssueRequestBody = {
    winId?: string | null;
    gameId?: string | null;
    externalId?: string | null;
    email: string;
    fullName?: string | null;
    phone?: string | null;
    frontendOrigin?: string | null;
  };

  function jsonResponse(status: number, body: unknown, req: Request): Response {
    const corsHeaders = buildCorsHeaders(req, readAllowedFrontendOrigins(Deno.env));
    return new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
    });
  }

  function isWinActiveRedemptionViolation(error: unknown): boolean {
    const e = error as { code?: string; message?: string } | null;
    return Boolean(
      e &&
        e.code === "23505" &&
        typeof e.message === "string" &&
        (e.message.includes("win_redemptions_win_active_uidx") || e.message.includes("win_redemptions_token_uidx")),
    );
  }

  type WinLookup = {
    id: string;
    org_id: string;
    status: string;
    redeemed_at: string | null;
    prize?: { label: string | null } | null;
    spin?: { game_id: string; player_id: string; metadata?: Record<string, unknown> | null } | null;
  };

  type PlayerLookup = {
    id: string;
    external_id: string | null;
    email: string | null;
  };

  async function resolveWinById(client: ReturnType<typeof createClient>, winId: string): Promise<WinLookup | null> {
    const { data, error } = await client
      .from("wins")
      .select("id, org_id, status, redeemed_at, prize:prizes(label), spin:spins(game_id, player_id, metadata)")
      .eq("id", winId)
      .maybeSingle<WinLookup>();

    if (error) throw error;
    return data ?? null;
  }

  async function resolveBusinessName(client: ReturnType<typeof createClient>, orgId: string): Promise<string | null> {
    const latestConfig = await client
      .from("configs")
      .select("data")
      .eq("org_id", orgId)
      .eq("key", "orgConfigs")
      .order("version", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ data?: Record<string, unknown> | null }>();

    const configName =
      latestConfig.error || !latestConfig.data?.data || typeof latestConfig.data.data !== "object"
        ? null
        : safeTrim((latestConfig.data.data as Record<string, unknown>).name);
    if (configName) return configName;

    const orgResponse = await client.from("orgs").select("name").eq("id", orgId).maybeSingle<{ name?: string | null }>();
    if (orgResponse.error) return null;
    return safeTrim(orgResponse.data?.name);
  }

  /**
   * Charge l'identité minimale du joueur lié à un gain afin de vérifier l'appartenance email/externalId.
   *
   * @param {ReturnType<typeof createClient>} client Client Supabase service role.
   * @param {string} playerId Identifiant du joueur à relire.
   * @returns {Promise<PlayerLookup | null>} Joueur trouvé avec email/externalId normalisés, sinon `null`.
   * @throws {Error} Propage les erreurs Supabase rencontrées pendant la lecture.
   * @example
   * await resolvePlayerById(client, "player-123");
   */
  async function resolvePlayerById(
    client: ReturnType<typeof createClient>,
    playerId: string,
  ): Promise<PlayerLookup | null> {
    const { data, error } = await client
      .from("players")
      .select("id, external_id, email")
      .eq("id", playerId)
      .maybeSingle<PlayerLookup>();

    if (error) throw error;
    return data ?? null;
  }

  async function resolveLatestWinByGameAndExternalId(
    client: ReturnType<typeof createClient>,
    gameId: string,
    externalId: string,
  ): Promise<WinLookup | null> {
    const { data: game, error: gameError } = await client.from("games").select("id, org_id").eq("id", gameId).maybeSingle();
    if (gameError) throw gameError;
    if (!game) return null;

    const orgId = (game as { org_id: string }).org_id;

    const { data: player, error: playerError } = await client
      .from("players")
      .select("id")
      .eq("org_id", orgId)
      .eq("external_id", externalId)
      .maybeSingle();

    if (playerError) throw playerError;
    if (!player) return null;

    const playerId = (player as { id: string }).id;

    const { data, error } = await client
      .from("wins")
      .select("id, org_id, status, redeemed_at, prize:prizes(label), spin:spins(game_id, player_id, metadata)")
      .eq("org_id", orgId)
      .eq("spin.game_id", gameId)
      .eq("spin.player_id", playerId)
      .eq("status", "won")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<WinLookup>();

    if (error) throw error;
    return data ?? null;
  }

  /**
   * Supabase Edge Function publique (verify_jwt=false) pour "émettre" un token/QR code de remise.
   *
   * Variables d'environnement :
   * - SUPABASE_URL : URL du projet Supabase
   * - SERVICE_ROLE_KEY : service role key (secret user-defined, recommandé)
   * - SUPABASE_SERVICE_ROLE_KEY : fallback (legacy)
   * - APP_ORIGIN : origine frontend primaire autorisée
   * - APP_ORIGINS : liste complémentaire d'origines frontend autorisées (séparées par virgule ou espace)
   */
  Deno.serve(async (req: Request) => {
    const allowedOrigins = readAllowedFrontendOrigins(Deno.env);
    const corsHeaders = buildCorsHeaders(req, allowedOrigins);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    if (req.method !== "POST") return jsonResponse(405, { error: "Method not allowed" }, req);
    if (!isAllowedOrigin(req, allowedOrigins)) return jsonResponse(403, { error: "Origin not allowed" }, req);
    if (!hasExpectedInternalSecret(req, Deno.env)) {
      return jsonResponse(401, { error: "Missing or invalid internal secret" }, req);
    }

    try {
      const supabaseUrl = safeTrim(Deno.env.get("SUPABASE_URL"));
      const serviceRoleKey = safeTrim(Deno.env.get("SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
      if (!supabaseUrl || !serviceRoleKey) {
        return jsonResponse(500, {
          error: "Missing SUPABASE_URL or SERVICE_ROLE_KEY (fallback: SUPABASE_SERVICE_ROLE_KEY)",
        }, req);
      }

      let body: IssueRequestBody;
      try {
        body = (await req.json()) as IssueRequestBody;
      } catch {
        return jsonResponse(400, { error: "Invalid JSON body" }, req);
      }

      const email = safeTrim(body.email);
      if (!email) return jsonResponse(400, { error: "email is required" }, req);

      const client = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const winId = safeTrim(body.winId);
      const gameId = safeTrim(body.gameId);
      const externalId = safeTrim(body.externalId);

      const win =
        winId !== null
          ? await resolveWinById(client, winId)
          : gameId && externalId
            ? await resolveLatestWinByGameAndExternalId(client, gameId, externalId)
            : null;

      if (!win) return jsonResponse(404, { error: "Win not found" }, req);
      if (win.status !== "won" || win.redeemed_at) return jsonResponse(409, { error: "Win already redeemed" }, req);
      if (!win.spin?.player_id) return jsonResponse(500, { error: "Win is missing player context" }, req);

      const player = await resolvePlayerById(client, win.spin.player_id);
      if (!player) return jsonResponse(404, { error: "Player not found for this win" }, req);

      const requestedExternalId = safeTrim(body.externalId);
      const requestedEmail = email.toLowerCase();
      const playerEmail = safeTrim(player.email)?.toLowerCase() ?? null;
      const playerExternalId = safeTrim(player.external_id);

      if (requestedExternalId && playerExternalId && requestedExternalId !== playerExternalId) {
        return jsonResponse(403, { error: "Win does not belong to the provided externalId" }, req);
      }
      if (playerEmail && playerEmail !== requestedEmail) {
        return jsonResponse(403, { error: "Win does not belong to the provided email" }, req);
      }

      let token = crypto.randomUUID();

      const { error: insertError } = await client.from("win_redemptions").insert({
        org_id: win.org_id,
        win_id: win.id,
        token,
        issued_to_email: email,
        issued_to_full_name: safeTrim(body.fullName),
        issued_to_phone: safeTrim(body.phone),
      });

      if (insertError) {
        if (!isWinActiveRedemptionViolation(insertError)) {
          return jsonResponse(500, { error: "Failed to create redemption", details: insertError.message }, req);
        }

        const { data: existing, error: existingError } = await client
          .from("win_redemptions")
          .select("token")
          .eq("win_id", win.id)
          .is("redeemed_at", null)
          .order("issued_at", { ascending: false })
          .limit(1)
          .maybeSingle<{ token: string }>();

        if (existingError) return jsonResponse(500, { error: "Failed to lookup existing redemption", details: existingError.message }, req);
        if (!existing?.token) return jsonResponse(500, { error: "Failed to resolve existing redemption" }, req);
        token = existing.token;
      }

      const origin = safeTrim(body.frontendOrigin) && allowedOrigins.includes(String(safeTrim(body.frontendOrigin)))
        ? String(safeTrim(body.frontendOrigin))
        : allowedOrigins[0] ?? null;
      if (!origin) return jsonResponse(500, { error: "Unable to resolve a safe frontend origin (APP_ORIGIN/APP_ORIGINS)" }, req);
      const redeemUrl = `${origin}/redeem?token=${encodeURIComponent(token)}`;

      const qrDataUrl = await QRCode.toDataURL(redeemUrl, {
        errorCorrectionLevel: "M",
        margin: 1,
        width: 360,
      });

      const spinPrizeLabel =
        win.spin?.metadata && typeof win.spin.metadata === "object" && "prize_label" in win.spin.metadata
          ? String(win.spin.metadata.prize_label ?? "").trim()
          : "";
      const prizeLabel = win.prize?.label?.trim() ? String(win.prize?.label) : spinPrizeLabel || "Votre gain";
      const businessName = await resolveBusinessName(client, win.org_id);

      return jsonResponse(200, {
        ok: true,
        winId: win.id,
        token,
        redeemUrl,
        qrDataUrl,
        prizeLabel,
        businessName,
      }, req);
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : "Unexpected issue failure";
      return jsonResponse(500, { error: "Failed to issue redemption", details: message }, req);
    }
  });
