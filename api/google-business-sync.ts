type ApiRequest = {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
};

type ApiResponse = {
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponse;
  json(body: unknown): void;
  end(body?: string): void;
};

type GoogleAccountsResponse = {
  accounts?: Array<{ name?: string }>;
};

type GoogleLocationsResponse = {
  locations?: Array<{
    name?: string;
    title?: string;
    metadata?: {
      averageRating?: number;
      totalReviewCount?: number;
    };
  }>;
};

type GoogleReviewsResponse = {
  reviews?: Array<{
    reviewId?: string;
    reviewer?: { displayName?: string };
    starRating?: "ONE" | "TWO" | "THREE" | "FOUR" | "FIVE";
    comment?: string;
    createTime?: string;
  }>;
};

const starRatingMap: Record<NonNullable<GoogleReviewsResponse["reviews"]>[number]["starRating"], 1 | 2 | 3 | 4 | 5> = {
  ONE: 1,
  TWO: 2,
  THREE: 3,
  FOUR: 4,
  FIVE: 5,
};

function readHeaderValue(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const trimmed = typeof item === "string" ? item.trim() : "";
      if (trimmed) return trimmed;
    }
    return null;
  }
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/**
 * Extrait un token "Bearer <token>" depuis les headers HTTP.
 *
 * @param {Record<string, string | string[] | undefined>} headers Headers de la requête API.
 * @returns {string | null} Token Google ou `null` si absent/invalide.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * parseBearerToken({ authorization: "Bearer abc" }); // "abc"
 */
export function parseBearerToken(headers: Record<string, string | string[] | undefined>): string | null {
  const raw = readHeaderValue(headers.authorization ?? headers.Authorization);
  if (!raw) return null;
  const match = raw.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const token = match[1]?.trim();
  return token ? token : null;
}

async function fetchGoogleJson<T>(url: string, accessToken: string): Promise<T> {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    const message =
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof (payload as any).error === "object" &&
      (payload as any).error !== null &&
      "message" in (payload as any).error &&
      typeof (payload as any).error.message === "string"
        ? (payload as any).error.message
        : `Google API error (HTTP ${response.status})`;

    throw new Error(message);
  }

  return (await response.json()) as T;
}

async function resolveFirstLocation(accessToken: string): Promise<{
  locationName: string;
  averageRating: number | null;
  totalReviewCount: number | null;
}> {
  const accounts = await fetchGoogleJson<GoogleAccountsResponse>(
    "https://mybusinessaccountmanagement.googleapis.com/v1/accounts",
    accessToken,
  );

  const accountName = accounts.accounts?.[0]?.name ?? null;
  if (!accountName) {
    throw new Error("Aucun compte Google Business trouvé.");
  }

  const locations = await fetchGoogleJson<GoogleLocationsResponse>(
    `https://mybusinessbusinessinformation.googleapis.com/v1/${accountName}/locations?readMask=name,title,metadata`,
    accessToken,
  );

  const firstLocation = locations.locations?.[0] ?? null;
  const locationName = firstLocation?.name ?? null;
  if (!locationName) {
    throw new Error("Aucun établissement Google Business trouvé.");
  }

  return {
    locationName,
    averageRating: typeof firstLocation?.metadata?.averageRating === "number" ? firstLocation.metadata.averageRating : null,
    totalReviewCount:
      typeof firstLocation?.metadata?.totalReviewCount === "number" ? firstLocation.metadata.totalReviewCount : null,
  };
}

async function fetchLatestReviews(accessToken: string, locationName: string) {
  const reviews = await fetchGoogleJson<GoogleReviewsResponse>(
    `https://mybusiness.googleapis.com/v4/${locationName}/reviews?pageSize=20&orderBy=updateTime desc`,
    accessToken,
  );

  return (reviews.reviews ?? [])
    .map((review) => {
      const rating =
        review.starRating && review.starRating in starRatingMap ? starRatingMap[review.starRating] : (5 as const);
      return {
        id: review.reviewId ?? `${locationName}:${review.createTime ?? Math.random()}`,
        author: review.reviewer?.displayName ?? "Client",
        rating,
        comment: review.comment ?? "",
        createdAt: review.createTime ?? null,
      };
    })
    .filter((review) => Boolean(review.id));
}

/**
 * API Vercel : synchronise la note Google Business et les derniers avis via un token OAuth.
 *
 * Token attendu : header `Authorization: Bearer <google_access_token>`.
 *
 * @param {ApiRequest} req Requête Vercel.
 * @param {ApiResponse} res Réponse Vercel.
 * @returns {Promise<void>}
 * @throws {never} Ne lève pas d'erreur : répond en JSON avec un status HTTP adapté.
 * @example
 * // POST /api/google-business-sync (depuis le front)
 */
export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const accessToken = parseBearerToken(req.headers);
  if (!accessToken) {
    res.status(401).json({ error: "Missing Google access token" });
    return;
  }

  try {
    const location = await resolveFirstLocation(accessToken);
    const reviews = await fetchLatestReviews(accessToken, location.locationName);

    res.status(200).json({
      averageRating: location.averageRating,
      totalReviewCount: location.totalReviewCount,
      locationName: location.locationName,
      reviews,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Google sync failed";
    res.status(502).json({ error: message });
  }
}

