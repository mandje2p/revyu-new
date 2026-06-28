type SpinPayload = {
  metadata?: Record<string, unknown> | null;
  win?: boolean | null;
  prizeLabel?: string | null;
  segmentIndex?: number | null;
  serverSelect?: boolean | null;
};

type LogSpinRequestBody = {
  gameId?: string | null;
  externalId?: string | null;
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

type ApiRequest = {
  method?: string;
  body?: unknown;
};

type ApiResponse = {
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponse;
  json(body: unknown): void;
  end(body?: string): void;
};

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function readSupabaseConfig(): { url: string | null; serverKey: string | null } {
  return {
    url: safeTrim(process.env.SUPABASE_URL) ?? safeTrim(process.env.VITE_SUPABASE_URL),
    serverKey: safeTrim(process.env.SERVICE_ROLE_KEY) ?? safeTrim(process.env.SUPABASE_SERVICE_ROLE_KEY),
  };
}

function shouldSelectWinServerSide(spin: { serverSelect?: boolean | null; win?: boolean | null } | null | undefined): boolean {
  if (!spin) return false;
  if (spin.serverSelect === true) return true;
  return typeof spin.win !== "boolean";
}

function resolveLogSpinRpcFailure(error: { code?: string | null; message?: string | null } | null | undefined): {
  status: number;
  error: string;
} | null {
  const code = safeTrim(error?.code);
  const message = safeTrim(error?.message);
  if (!message) return null;
  const lowerMessage = message.toLowerCase();

  if (
    code === "23505" &&
    (lowerMessage.includes("déjà") ||
      lowerMessage.includes("players_org_email_uidx") ||
      lowerMessage.includes("players_or_email_uidx") ||
      lowerMessage.includes("players_org_email_key"))
  ) {
    return { status: 409, error: message };
  }

  if (code === "P0002" || lowerMessage === "game not found") {
    return { status: 404, error: "Game not found" };
  }

  return null;
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  res.setHeader("Allow", "POST, OPTIONS");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method === "OPTIONS") {
    res.status(204);
    res.end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const { url: supabaseUrl, serverKey } = readSupabaseConfig();
  if (!supabaseUrl || !serverKey) {
    res.status(500).json({ error: "Missing SUPABASE_URL or SERVICE_ROLE_KEY" });
    return;
  }

  const body = (req.body && typeof req.body === "object" ? req.body : {}) as LogSpinRequestBody;
  const gameId = safeTrim(body.gameId);
  const externalId = safeTrim(body.externalId);
  if (!gameId) {
    res.status(400).json({ error: "gameId is required" });
    return;
  }
  if (!externalId) {
    res.status(400).json({ error: "externalId is required" });
    return;
  }

  const rpcResponse = await fetch(`${supabaseUrl.replace(/\/+$/, "")}/rest/v1/rpc/log_public_spin`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/vnd.pgrst.object+json",
      apikey: serverKey,
      Authorization: `Bearer ${serverKey}`,
    },
    body: JSON.stringify({
      p_game_id: gameId,
      p_external_id: externalId,
      p_email: safeTrim(body.email),
      p_full_name: safeTrim(body.fullName),
      p_phone: safeTrim(body.phone),
      p_metadata: body.metadata && typeof body.metadata === "object" ? body.metadata : {},
      p_request_spin: shouldSelectWinServerSide(body.spin),
      p_spin_metadata: body.spin?.metadata && typeof body.spin.metadata === "object" ? body.spin.metadata : {},
    }),
  });

  const rpcBody = (await rpcResponse.json().catch(() => null)) as (LogPublicSpinRow & { code?: string; message?: string }) | null;
  if (!rpcResponse.ok || !rpcBody) {
    const mappedError = resolveLogSpinRpcFailure(rpcBody);
    if (mappedError) {
      res.status(mappedError.status).json({ error: mappedError.error });
      return;
    }
    res.status(rpcResponse.status || 500).json({ error: "Failed to log spin" });
    return;
  }

  res.status(200).json({
    ok: true,
    gameId: rpcBody.game_id,
    orgId: rpcBody.org_id,
    playerId: rpcBody.player_id,
    spinId: rpcBody.spin_id,
    winId: rpcBody.win_id,
    spinResult: {
      win: Boolean(rpcBody.is_win),
      prizeId: rpcBody.prize_id,
      prizeLabel: rpcBody.prize_label,
    },
  });
}
