import { randomUUID } from "crypto";
import { query, queryOne } from "./db.js";
import { isSmtpConfigured, resolveFrontendOrigin, sendMail } from "./mailer.js";
import { buildWeeklyRecapEmail } from "../emails/weeklyRecap.js";
import { fetchLatestPlaceReviews } from "../routes/vendor/google-places-details.js";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** Temps moyen estimé pour rédiger une réponse à la main (identique à la page Avis). */
const MANUAL_REPLY_MINUTES = 5;
const DEFAULT_APPROVAL: Record<number, boolean> = { 1: true, 2: true, 3: true, 4: false, 5: false };

type OrgPlace = { orgId: string; placeId: string; businessName: string | null };

function parseJson(value: unknown): Record<string, unknown> | null {
  if (!value) return null;
  if (typeof value === "object") return value as Record<string, unknown>;
  try {
    const parsed = JSON.parse(String(value));
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Établissements dont la fiche Google est connectée (dernière version de la config « orgConfigs »). */
async function loadConnectedPlaces(): Promise<OrgPlace[]> {
  const rows = (await query(
    `SELECT c.org_id, c.data FROM configs c
     JOIN (SELECT org_id, MAX(version) AS version FROM configs WHERE \`key\` = 'orgConfigs' GROUP BY org_id) latest
       ON latest.org_id = c.org_id AND latest.version = c.version
     WHERE c.\`key\` = 'orgConfigs'`,
  )) as Array<{ org_id: string; data: unknown }>;
  const places = new Map<string, OrgPlace>();
  for (const row of rows) {
    const data = parseJson(row.data);
    const placeId = typeof data?.placeId === "string" ? data.placeId.trim() : "";
    if (placeId) places.set(row.org_id, { orgId: row.org_id, placeId, businessName: typeof data?.name === "string" ? data.name : null });
  }
  return [...places.values()];
}

async function loadLatestConfig(orgId: string, key: string): Promise<Record<string, unknown> | null> {
  const row = (await queryOne(
    "SELECT data FROM configs WHERE org_id = ? AND `key` = ? ORDER BY version DESC, created_at DESC LIMIT 1",
    [orgId, key],
  )) as { data: unknown } | null;
  return parseJson(row?.data);
}

async function loadOwnerEmail(orgId: string): Promise<string | null> {
  const row = (await queryOne(
    "SELECT u.email FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.org_id = ? ORDER BY m.created_at ASC LIMIT 1",
    [orgId],
  )) as { email: string } | null;
  return row?.email ?? null;
}

function formatPeriod(now: Date): string {
  const start = new Date(now.getTime() - WEEK_MS + 24 * 60 * 60 * 1000);
  const fmt = (date: Date, withMonth: boolean) =>
    new Intl.DateTimeFormat("fr-FR", withMonth ? { day: "numeric", month: "short" } : { day: "numeric" }).format(date);
  return start.getMonth() === now.getMonth() ? `${fmt(start, false)}–${fmt(now, true)}` : `${fmt(start, true)} – ${fmt(now, true)}`;
}

async function sendRecapForPlace(place: OrgPlace, options: { apiKey: string; origin: string | null; now: Date; to?: string; record: boolean }) {
  const { placeName, rating, totalCount, reviews } = await fetchLatestPlaceReviews(options.apiKey, place.placeId);
  const since = options.now.getTime() - WEEK_MS;

  // Évolution : comparaison avec le relevé d'il y a au moins 6 jours.
  const previous = (await queryOne(
    "SELECT rating, total_count FROM google_review_snapshots WHERE org_id = ? AND created_at <= ? ORDER BY created_at DESC LIMIT 1",
    [place.orgId, new Date(options.now.getTime() - 6 * 24 * 60 * 60 * 1000)],
  )) as { rating: string | number | null; total_count: number | null } | null;
  if (options.record) {
    await query("INSERT INTO google_review_snapshots (id, org_id, rating, total_count) VALUES (?, ?, ?, ?)", [randomUUID(), place.orgId, rating, totalCount]);
  }

  const settings = await loadLatestConfig(place.orgId, "autoReply.settings.v1");
  const rules = parseJson(settings?.rules);
  const needsApproval = (stars: number) => (rules ? rules[String(stars)] === "approval" : DEFAULT_APPROVAL[stars]);
  const stats = await loadLatestConfig(place.orgId, "autoReply.stats.v1");
  const autoRepliesTotal = Math.max(0, Math.floor(Number(stats?.postedCount) || 0));

  const replied = (await query("SELECT review_id FROM review_replies WHERE org_id = ?", [place.orgId])) as Array<{ review_id: string }>;
  const repliedIds = new Set(replied.map((row) => row.review_id));
  const validated = (await queryOne("SELECT COUNT(*) AS count FROM review_replies WHERE org_id = ? AND created_at >= ?", [
    place.orgId,
    new Date(since),
  ])) as { count: number } | null;

  const weekReviews = reviews
    .filter((review) => review.createdAt && Date.parse(review.createdAt) >= since)
    .map((review) => ({
      author: review.author,
      rating: review.rating,
      comment: review.comment,
      needsApproval: needsApproval(review.rating) && !repliedIds.has(review.id),
    }));
  // Google ne renvoie que les 5 derniers avis : l'écart de total sur la semaine est plus fiable quand il est connu.
  const totalDelta = previous?.total_count != null && totalCount != null ? totalCount - previous.total_count : null;
  const newReviewsCount = Math.max(weekReviews.length, totalDelta ?? 0);
  const previousRating = previous?.rating != null ? Number(previous.rating) : null;

  const to = options.to ?? (await loadOwnerEmail(place.orgId));
  if (!to) return false;
  const email = buildWeeklyRecapEmail({
    businessName: place.businessName ?? placeName,
    periodLabel: formatPeriod(options.now),
    rating,
    ratingDelta: rating !== null && previousRating !== null ? rating - previousRating : null,
    totalCount,
    newReviewsCount,
    weekReviews,
    autoRepliesTotal,
    hoursSaved: Math.floor(((autoRepliesTotal * MANUAL_REPLY_MINUTES) / 60) * 2) / 2,
    autoRepliesEnabled: settings?.enabled === true,
    validatedThisWeek: Number(validated?.count ?? 0),
    pendingCount: weekReviews.filter((review) => review.needsApproval).length,
    appUrl: `${options.origin ?? ""}/google-reviews`,
    origin: options.origin,
  });
  await sendMail({ to, subject: email.subject, html: email.html, text: email.text });
  return true;
}

/**
 * Envoie le récap hebdo à chaque établissement connecté à Google.
 * `onlyEmail` : test, n'envoie que le récap du compte qui a cette adresse (sans enregistrer de relevé).
 */
export async function runWeeklyRecap(options: { onlyEmail?: string } = {}): Promise<{ places: number; sent: number; errors: string[] }> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (!apiKey) throw new Error("GOOGLE_PLACES_API_KEY manquante");
  if (!isSmtpConfigured()) throw new Error("SMTP non configuré");
  const origin = resolveFrontendOrigin({});
  const now = new Date();
  let places = await loadConnectedPlaces();

  if (options.onlyEmail) {
    const row = (await queryOne(
      "SELECT m.org_id FROM users u JOIN memberships m ON m.user_id = u.id WHERE LOWER(u.email) = LOWER(?) ORDER BY m.created_at ASC LIMIT 1",
      [options.onlyEmail],
    )) as { org_id: string } | null;
    if (!row) throw new Error(`Aucun compte pour ${options.onlyEmail}`);
    places = places.filter((place) => place.orgId === row.org_id);
    if (places.length === 0) throw new Error(`L'établissement de ${options.onlyEmail} n'a pas de fiche Google connectée`);
  }

  let sent = 0;
  const errors: string[] = [];
  for (const place of places) {
    try {
      const ok = await sendRecapForPlace(place, { apiKey, origin, now, to: options.onlyEmail, record: !options.onlyEmail });
      if (ok) sent += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`${place.orgId}: ${message}`);
      console.error(`❌ weekly recap (${place.orgId}):`, message);
    }
  }
  console.log(`📊 Récap hebdo : ${sent}/${places.length} envoyé(s)`);
  return { places: places.length, sent, errors };
}
