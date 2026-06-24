type ApiRequest = {
  method?: string;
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

function readPublicSupabaseConfig(): { url: string | null; anonKey: string | null } {
  return {
    url: safeTrim(process.env.SUPABASE_URL) ?? safeTrim(process.env.VITE_SUPABASE_URL),
    anonKey: safeTrim(process.env.SUPABASE_ANON_KEY) ?? safeTrim(process.env.VITE_SUPABASE_ANON_KEY),
  };
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  res.setHeader("Allow", "GET, OPTIONS");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=300");

  if (req.method === "OPTIONS") {
    res.status(204);
    res.end();
    return;
  }

  if (req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const config = readPublicSupabaseConfig();
  if (!config.url || !config.anonKey) {
    res.status(500).json({ error: "Missing public Supabase runtime" });
    return;
  }

  res.status(200).json({
    ok: true,
    url: config.url,
    anonKey: config.anonKey,
  });
}
