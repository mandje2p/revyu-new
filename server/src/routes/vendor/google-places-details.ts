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

type GooglePlacesDetailsResponse = {
  status?: string;
  error_message?: string;
  result?: {
    place_id?: string;
    name?: string;
    url?: string;
    rating?: number;
    user_ratings_total?: number;
    reviews?: Array<{
      author_name?: string;
      rating?: number;
      text?: string;
      time?: number;
    }>;
  };
};

type NormalizedReview = {
  id: string;
  author: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  createdAt: string | null;
};

/**
 * Trim sûr : convertit une valeur inconnue en string non vide.
 *
 * @param {unknown} value Valeur brute (souvent env ou input JSON).
 * @returns {string | null} String trimée ou `null` si vide/invalide.
 * @throws {never}
 * @example
 * safeTrim("  a "); // "a"
 */
const MAX_REVIEWS = 8;

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/**
 * Résout le `placeId` depuis le body (prioritaire) ou une valeur de fallback.
 *
 * @param {unknown} body Body JSON reçu (optionnel).
 * @param {string | null} fallback Fallback (ex: env `GOOGLE_PLACES_PLACE_ID`).
 * @returns {string | null} PlaceId résolu ou `null` si introuvable.
 * @throws {never}
 * @example
 * resolvePlaceId({ placeId: "ChIJ..." }, null); // "ChIJ..."
 */
function resolvePlaceId(body: unknown, fallback: string | null): string | null {
  if (body && typeof body === "object") {
    const placeId = safeTrim((body as Record<string, unknown>).placeId) ?? safeTrim((body as Record<string, unknown>).place_id);
    if (placeId) return placeId;
  }
  return safeTrim(fallback);
}

/**
 * Normalise une note en entier borné sur [1..5].
 *
 * @param {unknown} value Note brute (ex: `4.6`, `5`, `null`).
 * @returns {1|2|3|4|5} Note normalisée.
 * @throws {never}
 * @example
 * normalizeRating(4.6); // 5
 */
function normalizeRating(value: unknown): 1 | 2 | 3 | 4 | 5 {
  const rating = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : 5;
  if (rating <= 1) return 1;
  if (rating === 2) return 2;
  if (rating === 3) return 3;
  if (rating === 4) return 4;
  return 5;
}

/**
 * Convertit un timestamp UNIX (secondes) en date ISO.
 *
 * @param {unknown} value Timestamp en secondes (ex: `1718620000`).
 * @returns {string | null} ISO string, ou `null` si invalide.
 * @throws {never}
 * @example
 * toIsoDate(1718620000); // "2024-06-..."
 */
function toIsoDate(value: unknown): string | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const date = new Date(value * 1000);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

/**
 * API Vercel (Plan B) : récupère la note + les avis publics via Google Places Details (legacy).
 *
 * Endpoint utilisé (legacy) : `GET https://maps.googleapis.com/maps/api/place/details/json`.
 * Variables d'env attendues : `GOOGLE_PLACES_API_KEY` et (`GOOGLE_PLACES_PLACE_ID` ou `placeId` dans le body).
 *
 * @param {ApiRequest} req Requête Vercel/Node (POST JSON).
 * @param {ApiResponse} res Réponse Vercel/Node.
 * @returns {Promise<void>} Réponse JSON écrite dans `res`.
 * @throws {never} Ne lève pas d'exception : répond en JSON avec un status HTTP adapté.
 * @example
 * // POST /api/google-places-details
 * // Body optionnel: { "placeId": "ChIJ..." }
 */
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

  const placeId = resolvePlaceId(req.body, process.env.GOOGLE_PLACES_PLACE_ID ?? null);
  if (!placeId) {
    res.status(400).json({ error: "Missing placeId (body.placeId or GOOGLE_PLACES_PLACE_ID)" });
    return;
  }

  try {
    // L'API ne renvoie que 5 avis par requête : on combine « plus récents » et « plus pertinents » pour en afficher 8.
    const fetchDetails = async (sort: "newest" | "most_relevant") => {
      const query = new URLSearchParams({
        key: apiKey,
        place_id: placeId,
        fields: "place_id,name,url,rating,user_ratings_total,reviews",
        language: "fr",
        reviews_sort: sort,
      });
      const response = await fetch(`https://maps.googleapis.com/maps/api/place/details/json?${query.toString()}`, {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`Google Places API error (HTTP ${response.status})`);
      return (await response.json()) as GooglePlacesDetailsResponse;
    };

    const [payload, relevantPayload] = await Promise.all([
      fetchDetails("newest"),
      fetchDetails("most_relevant").catch(() => null),
    ]);
    const status = safeTrim(payload.status) ?? "UNKNOWN";
    if (status !== "OK") {
      const message = safeTrim(payload.error_message) ?? `Google Places status: ${status}`;
      console.error("❌ google-places-details:", status, message);
      res.status(502).json({ error: message });
      return;
    }

    const result = payload.result ?? {};
    const rawReviews = [...(result.reviews ?? []), ...(relevantPayload?.status === "OK" ? relevantPayload.result?.reviews ?? [] : [])];
    const seen = new Set<string>();
    const uniqueReviews = rawReviews
      .filter((review) => {
        const key = `${review.time ?? ""}:${review.author_name ?? ""}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => (b.time ?? 0) - (a.time ?? 0))
      .slice(0, MAX_REVIEWS);
    const reviews: NormalizedReview[] = uniqueReviews.map((review, index) => {
      const author = safeTrim(review.author_name) ?? "Client";
      const createdAt = toIsoDate(review.time);
      const id = `${placeId}:${review.time ?? index}:${author}`;

      return {
        id,
        author,
        rating: normalizeRating(review.rating),
        comment: typeof review.text === "string" ? review.text : "",
        createdAt,
      };
    });

    res.status(200).json({
      averageRating: typeof result.rating === "number" ? result.rating : null,
      totalReviewCount: typeof result.user_ratings_total === "number" ? result.user_ratings_total : null,
      placeId: safeTrim(result.place_id) ?? placeId,
      placeName: safeTrim(result.name),
      url: safeTrim(result.url),
      reviews,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Google Places sync failed";
    res.status(502).json({ error: message });
  }
}

/** Avis Google les plus récents d'un établissement (mêmes identifiants que la synchronisation de la page Avis). */
export async function fetchLatestPlaceReviews(
  apiKey: string,
  placeId: string,
): Promise<{ placeName: string | null; rating: number | null; totalCount: number | null; url: string | null; reviews: NormalizedReview[] }> {
  const query = new URLSearchParams({
    key: apiKey,
    place_id: placeId,
    fields: "name,url,rating,user_ratings_total,reviews",
    language: "fr",
    reviews_sort: "newest",
  });
  const response = await fetch(`https://maps.googleapis.com/maps/api/place/details/json?${query.toString()}`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`Google Places API error (HTTP ${response.status})`);
  const payload = (await response.json()) as GooglePlacesDetailsResponse;
  if (payload.status !== "OK") throw new Error(safeTrim(payload.error_message) ?? `Google Places status: ${payload.status}`);
  const reviews = (payload.result?.reviews ?? []).map((review, index) => {
    const author = safeTrim(review.author_name) ?? "Client";
    return {
      id: `${placeId}:${review.time ?? index}:${author}`,
      author,
      rating: normalizeRating(review.rating),
      comment: typeof review.text === "string" ? review.text : "",
      createdAt: toIsoDate(review.time),
    };
  });
  const result = payload.result ?? {};
  return {
    placeName: safeTrim(result.name),
    rating: typeof result.rating === "number" ? result.rating : null,
    totalCount: typeof result.user_ratings_total === "number" ? result.user_ratings_total : null,
    url: safeTrim(result.url),
    reviews,
  };
}
