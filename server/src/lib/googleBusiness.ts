import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import { query, queryOne } from "./db.js";

/**
 * API Google Business Profile : connexion de la fiche du commerçant (OAuth, scope `business.manage`),
 * lecture des avis et publication des réponses.
 *
 * Désactivée tant que Google n'a pas accordé l'accès à l'API au projet Google Cloud (quota à 0) :
 * `GOOGLE_BUSINESS_API_ENABLED=true` l'active. Utilise le même client OAuth que « Continuer avec Google »
 * (`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`) et l'URL de retour `<origine de l'API>/api/google-business/callback`
 * (ou `GOOGLE_BUSINESS_REDIRECT_URI`), à déclarer dans la console Google Cloud.
 */

export const GOOGLE_BUSINESS_SCOPE = "https://www.googleapis.com/auth/business.manage";

const ACCOUNT_API = "https://mybusinessaccountmanagement.googleapis.com/v1";
const INFO_API = "https://mybusinessbusinessinformation.googleapis.com/v1";
const REVIEWS_API = "https://mybusiness.googleapis.com/v4";

function env(...names: string[]): string | null {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return null;
}

export const readClientId = () => env("GOOGLE_CLIENT_ID", "GOOGLE_OAUTH_CLIENT_ID", "VITE_GOOGLE_CLIENT_ID");
export const readClientSecret = () => env("GOOGLE_CLIENT_SECRET", "GOOGLE_OAUTH_CLIENT_SECRET");

export function isGoogleBusinessEnabled(): boolean {
  return process.env.GOOGLE_BUSINESS_API_ENABLED === "true" && Boolean(readClientId() && readClientSecret());
}

/* ── Chiffrement du jeton de rafraîchissement (AES-256-GCM) ── */

function encryptionKey(): Buffer {
  const secret = env("GOOGLE_TOKEN_SECRET", "JWT_SECRET");
  if (!secret) throw new Error("GOOGLE_TOKEN_SECRET (ou JWT_SECRET) manquant : impossible de stocker le jeton Google.");
  return createHash("sha256").update(`google-business:${secret}`).digest();
}

export function encryptToken(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64")).join(".");
}

export function decryptToken(stored: string): string {
  const [iv, tag, data] = stored.split(".").map((part) => Buffer.from(part, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

/* ── Connexion stockée par établissement ── */

export type GoogleBusinessConnection = {
  orgId: string;
  googleEmail: string | null;
  refreshToken: string;
  accountName: string | null;
  locationName: string | null;
  locationTitle: string | null;
};

type ConnectionRow = {
  org_id: string;
  google_email: string | null;
  refresh_token_enc: string;
  account_name: string | null;
  location_name: string | null;
  location_title: string | null;
};

export async function loadConnection(orgId: string): Promise<GoogleBusinessConnection | null> {
  const row = await queryOne<ConnectionRow>(
    "SELECT org_id, google_email, refresh_token_enc, account_name, location_name, location_title FROM google_business_connections WHERE org_id = ?",
    [orgId],
  );
  if (!row) return null;
  return {
    orgId: row.org_id,
    googleEmail: row.google_email,
    refreshToken: decryptToken(row.refresh_token_enc),
    accountName: row.account_name,
    locationName: row.location_name,
    locationTitle: row.location_title,
  };
}

export async function saveConnection(input: { orgId: string; userId: string; googleEmail: string | null; refreshToken: string }): Promise<void> {
  await query(
    `INSERT INTO google_business_connections (org_id, connected_by, google_email, refresh_token_enc) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE connected_by = VALUES(connected_by), google_email = VALUES(google_email), refresh_token_enc = VALUES(refresh_token_enc),
       account_name = NULL, location_name = NULL, location_title = NULL`,
    [input.orgId, input.userId, input.googleEmail, encryptToken(input.refreshToken)],
  );
  accessTokens.delete(input.orgId);
}

export async function saveLocation(orgId: string, location: { accountName: string; locationName: string; title: string | null }): Promise<void> {
  await query("UPDATE google_business_connections SET account_name = ?, location_name = ?, location_title = ? WHERE org_id = ?", [
    location.accountName,
    location.locationName,
    location.title,
    orgId,
  ]);
}

export async function deleteConnection(orgId: string): Promise<void> {
  const connection = await loadConnection(orgId).catch(() => null);
  if (connection) {
    // Révoque l'accès chez Google ; la déconnexion locale a lieu même si Google ne répond pas.
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(connection.refreshToken)}`, { method: "POST" }).catch(() => null);
  }
  await query("DELETE FROM google_business_connections WHERE org_id = ?", [orgId]);
  accessTokens.delete(orgId);
}

/* ── Jetons d'accès ── */

const accessTokens = new Map<string, { token: string; expiresAt: number }>();

export class GoogleBusinessError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function accessTokenFor(connection: GoogleBusinessConnection): Promise<string> {
  const cached = accessTokens.get(connection.orgId);
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: readClientId() ?? "",
      client_secret: readClientSecret() ?? "",
      refresh_token: connection.refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const payload = (await response.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (!response.ok || !payload.access_token) {
    // invalid_grant : accès révoqué côté Google, il faut reconnecter la fiche.
    throw new GoogleBusinessError(
      payload.error === "invalid_grant" ? "L'accès à la fiche Google a expiré : reconnectez-la." : "Connexion à Google impossible.",
      payload.error === "invalid_grant" ? 401 : 502,
    );
  }
  accessTokens.set(connection.orgId, { token: payload.access_token, expiresAt: Date.now() + (payload.expires_in ?? 3600) * 1000 });
  return payload.access_token;
}

async function googleFetch<T>(connection: GoogleBusinessConnection, url: string, init: RequestInit = {}): Promise<T> {
  const token = await accessTokenFor(connection);
  const response = await fetch(url, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  const payload = (await response.json().catch(() => ({}))) as T & { error?: { message?: string; status?: string } };
  if (!response.ok) {
    console.error("❌ Google Business API", response.status, payload.error?.status, payload.error?.message);
    const quota = response.status === 429 || payload.error?.status === "RESOURCE_EXHAUSTED";
    throw new GoogleBusinessError(
      quota ? "L'accès à l'API Google Business Profile n'est pas encore accordé (quota Google à 0)." : payload.error?.message || "Erreur de l'API Google.",
      quota ? 503 : 502,
    );
  }
  return payload;
}

/* ── Établissements ── */

export type GoogleLocation = { accountName: string; locationName: string; title: string | null; address: string | null; placeId: string | null };

type ApiLocation = {
  name: string;
  title?: string;
  storefrontAddress?: { addressLines?: string[]; postalCode?: string; locality?: string };
  metadata?: { placeId?: string };
};

export async function listLocations(connection: GoogleBusinessConnection): Promise<GoogleLocation[]> {
  const { accounts = [] } = await googleFetch<{ accounts?: Array<{ name: string }> }>(connection, `${ACCOUNT_API}/accounts`);
  const locations: GoogleLocation[] = [];
  for (const account of accounts) {
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({ readMask: "name,title,storefrontAddress,metadata", pageSize: "100" });
      if (pageToken) params.set("pageToken", pageToken);
      const page = await googleFetch<{ locations?: ApiLocation[]; nextPageToken?: string }>(connection, `${INFO_API}/${account.name}/locations?${params}`);
      for (const location of page.locations ?? []) {
        const address = location.storefrontAddress;
        locations.push({
          accountName: account.name,
          locationName: location.name,
          title: location.title ?? null,
          address: address ? [...(address.addressLines ?? []), [address.postalCode, address.locality].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null : null,
          placeId: location.metadata?.placeId ?? null,
        });
      }
      pageToken = page.nextPageToken;
    } while (pageToken);
  }
  return locations;
}

/** Établissement à relier d'office : celui du Place ID de la fiche Nina, sinon le seul de la liste. */
export function pickDefaultLocation(locations: GoogleLocation[], placeId: string | null): GoogleLocation | null {
  if (placeId) {
    const match = locations.find((location) => location.placeId === placeId);
    if (match) return match;
  }
  return locations.length === 1 ? locations[0] : null;
}

/* ── Avis ── */

export type GoogleReview = {
  id: string;
  author: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  createdAt: string | null;
  reply: string | null;
};

const STAR_RATINGS: Record<string, GoogleReview["rating"]> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };

type ApiReview = {
  reviewId: string;
  reviewer?: { displayName?: string };
  starRating?: string;
  comment?: string;
  createTime?: string;
  reviewReply?: { comment?: string };
};

/** Le texte d'un avis traduit par Google contient « (Translated by Google) … (Original) … » : on garde l'original. */
export function originalReviewText(comment: string | undefined): string {
  if (!comment) return "";
  const original = comment.split("(Original)")[1];
  return (original ?? comment.replace(/^\(Translated by Google\)\s*/, "")).trim();
}

export function normalizeReview(review: ApiReview): GoogleReview | null {
  const rating = STAR_RATINGS[review.starRating ?? ""];
  if (!review.reviewId || !rating) return null;
  return {
    id: review.reviewId,
    author: review.reviewer?.displayName?.trim() || "Client Google",
    rating,
    comment: originalReviewText(review.comment),
    createdAt: review.createTime ?? null,
    reply: review.reviewReply?.comment?.trim() || null,
  };
}

function locationPath(connection: GoogleBusinessConnection): string {
  if (!connection.accountName || !connection.locationName) throw new GoogleBusinessError("Choisissez d'abord l'établissement Google à relier.", 400);
  return `${connection.accountName}/${connection.locationName}`;
}

export async function listReviews(
  connection: GoogleBusinessConnection,
  maxReviews = 100,
): Promise<{ reviews: GoogleReview[]; averageRating: number | null; totalReviewCount: number | null }> {
  const reviews: GoogleReview[] = [];
  let averageRating: number | null = null;
  let totalReviewCount: number | null = null;
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({ pageSize: "50", orderBy: "updateTime desc" });
    if (pageToken) params.set("pageToken", pageToken);
    const page = await googleFetch<{ reviews?: ApiReview[]; averageRating?: number; totalReviewCount?: number; nextPageToken?: string }>(
      connection,
      `${REVIEWS_API}/${locationPath(connection)}/reviews?${params}`,
    );
    averageRating ??= typeof page.averageRating === "number" ? page.averageRating : null;
    totalReviewCount ??= typeof page.totalReviewCount === "number" ? page.totalReviewCount : null;
    for (const review of page.reviews ?? []) {
      const normalized = normalizeReview(review);
      if (normalized) reviews.push(normalized);
    }
    pageToken = page.nextPageToken;
  } while (pageToken && reviews.length < maxReviews);
  return { reviews: reviews.slice(0, maxReviews), averageRating, totalReviewCount };
}

/** Publie (ou remplace) la réponse publique de l'établissement à un avis. */
export async function publishReply(connection: GoogleBusinessConnection, reviewId: string, comment: string): Promise<void> {
  await googleFetch(connection, `${REVIEWS_API}/${locationPath(connection)}/reviews/${encodeURIComponent(reviewId)}/reply`, {
    method: "PUT",
    body: JSON.stringify({ comment }),
  });
}
