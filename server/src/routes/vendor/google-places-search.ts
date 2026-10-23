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

type GooglePlacesSearchTextPayload = {
  places?: Array<{
    id?: string;
    displayName?: { text?: string };
    formattedAddress?: string;
  }>;
};

type SearchResult = {
  placeId: string;
  name: string;
  address: string | null;
};

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function resolveQuery(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  return safeTrim((body as Record<string, unknown>).query);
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

  const apiKey = safeTrim(process.env.GOOGLE_PLACES_API_KEY);
  if (!apiKey) {
    res.status(500).json({ error: "Missing GOOGLE_PLACES_API_KEY" });
    return;
  }

  const query = resolveQuery(req.body);
  if (!query) {
    res.status(400).json({ error: "Missing query" });
    return;
  }

  try {
    const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress",
      },
      body: JSON.stringify({
        textQuery: query,
        languageCode: "fr",
      }),
    });

    if (!response.ok) {
      // Remonte le message de Google (clé restreinte, API non activée…) pour faciliter le diagnostic.
      const detail = await response
        .json()
        .then((body: unknown) => {
            const message = (body as { error?: { message?: unknown } } | null)?.error?.message;
            return typeof message === "string" ? message : null;
          })
        .catch(() => null);
      console.error("❌ google-places-search:", response.status, detail);
      res.status(502).json({ error: `Google Places API error (HTTP ${response.status})${detail ? ` : ${detail}` : ""}` });
      return;
    }

    const payload = (await response.json()) as GooglePlacesSearchTextPayload;
    const results: SearchResult[] = (payload.places ?? [])
      .map((place) => {
        const placeId = safeTrim(place.id);
        const name = safeTrim(place.displayName?.text);
        const address = safeTrim(place.formattedAddress);
        if (!placeId || !name) return null;
        return { placeId, name, address };
      })
      .filter((value): value is SearchResult => Boolean(value));

    res.status(200).json(results);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Google Places search failed";
    res.status(502).json({ error: message });
  }
}
