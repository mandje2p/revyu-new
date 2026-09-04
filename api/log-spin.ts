type ApiRequest = {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
};

type ApiResponse = {
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponse;
  json(body: unknown): void;
  end(body?: string): void;
};

type LogSpinRequestBody = {
  gameId?: string | null;
  externalId?: string | null;
  email?: string | null;
  fullName?: string | null;
  phone?: string | null;
  metadata?: Record<string, unknown> | null;
  spin?: Record<string, unknown> | null;
};

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function readSupabaseConfig(): { url: string | null; anonKey: string | null } {
  return {
    url: safeTrim(process.env.SUPABASE_URL) ?? safeTrim(process.env.VITE_SUPABASE_URL),
    anonKey: safeTrim(process.env.SUPABASE_ANON_KEY) ?? safeTrim(process.env.VITE_SUPABASE_ANON_KEY),
  };
}

function readAppOrigin(): string | null {
  return safeTrim(process.env.APP_ORIGIN);
}

function setCorsHeaders(res: ApiResponse, origin: string | null): void {
  res.setHeader("Access-Control-Allow-Origin", origin ?? "*");
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Max-Age", "86400");
}

function resolveRequestOrigin(req: ApiRequest, allowlist: string[]): string | null {
  const headerOrigin = (() => {
    const raw = req.headers["origin"] ?? req.headers["Origin"];
    if (Array.isArray(raw)) return raw[0] ?? null;
    return safeTrim(raw);
  })();
  if (headerOrigin && allowlist.includes(headerOrigin)) return headerOrigin;
  return allowlist[0] ?? null;
}

function readAllowedAppOrigins(): string[] {
  const raw = process.env.APP_ORIGINS;
  const list: string[] = [];
  const primary = safeTrim(process.env.APP_ORIGIN);
  if (primary) list.push(primary);
  if (raw) {
    for (const item of raw.split(/[,\s]+/)) {
      const trimmed = safeTrim(item);
      if (trimmed && !list.includes(trimmed)) list.push(trimmed);
    }
  }
  return list;
}

function parseLogSpinBody(body: unknown): { ok: true; value: LogSpinRequestBody } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Corps JSON invalide." };
  const raw = body as LogSpinRequestBody;
  const gameId = safeTrim(raw.gameId);
  const externalId = safeTrim(raw.externalId);
  if (!gameId) return { ok: false, error: "gameId is required" };
  if (!externalId) return { ok: false, error: "externalId is required" };
  return {
    ok: true,
    value: {
      gameId,
      externalId,
      email: safeTrim(raw.email),
      fullName: safeTrim(raw.fullName),
      phone: safeTrim(raw.phone),
      metadata: raw.metadata && typeof raw.metadata === "object" ? raw.metadata : null,
      spin: raw.spin && typeof raw.spin === "object" ? raw.spin : null,
    },
  };
}

/**
 * Proxy Vercel server-to-server vers l'edge function Supabase `log-spin`.
 * Bypass la gateway CORS Supabase (qui n'autorise que l'origine Vercel legacy)
 * en relayant l'appel depuis le runtime Vercel.
 */
export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  const allowedOrigins = readAllowedAppOrigins();
  const appOrigin = readAppOrigin();
  const requestOrigin = resolveRequestOrigin(req, allowedOrigins) ?? appOrigin;
  setCorsHeaders(res, requestOrigin);

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const parsed = parseLogSpinBody(req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const { url: supabaseUrl, anonKey } = readSupabaseConfig();
  if (!supabaseUrl || !anonKey) {
    res.status(500).json({ error: "Missing SUPABASE_URL (or VITE_SUPABASE_URL) / SUPABASE_ANON_KEY (or VITE_SUPABASE_ANON_KEY)" });
    return;
  }

  // L'edge function `log-spin` déployée applique un check `isAllowedOrigin` qui
  // n'autorise qu'une liste blanche d'origines (typiquement la Vercel legacy).
  // On relaie l'appel server-to-server en spooferant l'Origin avec la valeur
  // configurée (par défaut `https://revyu-new.vercel.app`) pour contourner ce check
  // depuis le runtime Vercel.
  const upstreamOrigin = safeTrim(process.env.LOG_SPIN_FORWARD_ORIGIN) ?? "https://revyu-new.vercel.app";
  if (!upstreamOrigin) {
    res.status(500).json({ error: "Unable to resolve upstream origin" });
    return;
  }

  try {
    const upstream = await fetch(`${supabaseUrl.replace(/\/+$/, "")}/functions/v1/log-spin`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        Origin: upstreamOrigin,
        Referer: `${upstreamOrigin}/`,
      },
      body: JSON.stringify(parsed.value),
    });

    const text = await upstream.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = { error: text || "Invalid upstream response" };
    }

    res.status(upstream.status).json(payload ?? { error: "Empty upstream response" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to call log-spin edge function";
    res.status(502).json({ error: message });
  }
}
