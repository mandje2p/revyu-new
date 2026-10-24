import { randomUUID } from "crypto";
import { query, queryOne } from "./db.js";
import { businessNameOf } from "./gainDelivery.js";
import { isGoogleBusinessEnabled, listReviews, loadConnection, publishReply, type GoogleReview } from "./googleBusiness.js";
import { generateReplyText } from "../routes/reviewReplies.js";

/**
 * Réponses automatiques aux avis Google (tâche planifiée) : pour chaque établissement qui a relié sa fiche
 * et activé les réponses automatiques, Nina rédige puis publie la réponse aux avis dont la note est réglée
 * sur « Auto ». Les notes réglées sur « À valider » restent dans la file « Avis à valider ».
 */

const SETTINGS_KEY = "autoReply.settings.v1";
const STATS_KEY = "autoReply.stats.v1";
/** Garde-fou par passage et par établissement (coût de génération, quotas Google). */
const MAX_REPLIES_PER_ORG = 20;
/** Avis plus anciens ignorés : à la première activation, on ne répond pas à tout l'historique. */
const MAX_REVIEW_AGE_DAYS = 30;
const DEFAULT_RULES: Record<number, "auto" | "approval"> = { 5: "auto", 4: "auto", 3: "approval", 2: "approval", 1: "approval" };

type Settings = { enabled: boolean; rules: Record<number, "auto" | "approval">; tone: unknown; useEmojis: unknown; length: unknown };

function parseJson(value: unknown): Record<string, unknown> | null {
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

async function latestConfig(orgId: string, key: string): Promise<Record<string, unknown> | null> {
  const row = await queryOne<{ data: unknown }>("SELECT data FROM configs WHERE org_id = ? AND `key` = ? ORDER BY version DESC, created_at DESC LIMIT 1", [
    orgId,
    key,
  ]);
  return parseJson(row?.data);
}

export function readAutoReplySettings(raw: Record<string, unknown> | null): Settings {
  const rawRules = parseJson(raw?.rules) ?? {};
  const rules = { ...DEFAULT_RULES };
  for (const rating of [1, 2, 3, 4, 5]) {
    const mode = rawRules[String(rating)];
    if (mode === "auto" || mode === "approval") rules[rating] = mode;
  }
  return { enabled: raw?.enabled === true, rules, tone: raw?.tone, useEmojis: raw?.useEmojis ?? true, length: raw?.length };
}

/** Avis auxquels Nina répond seule : note en « Auto », sans réponse sur Google ni dans Nina, assez récent. */
export function reviewsToAutoReply(reviews: GoogleReview[], settings: Settings, answeredIds: Set<string>, now = Date.now()): GoogleReview[] {
  const minDate = now - MAX_REVIEW_AGE_DAYS * 24 * 3600 * 1000;
  return reviews.filter((review) => {
    if (review.reply || answeredIds.has(review.id) || settings.rules[review.rating] !== "auto") return false;
    const created = review.createdAt ? Date.parse(review.createdAt) : NaN;
    return Number.isFinite(created) && created >= minDate;
  });
}

async function bumpPostedCount(orgId: string, added: number): Promise<void> {
  if (added <= 0) return;
  const current = await latestConfig(orgId, STATS_KEY);
  const postedCount = Math.max(0, Math.floor(Number(current?.postedCount) || 0)) + added;
  const existing = await queryOne<{ id: string }>("SELECT id FROM configs WHERE org_id = ? AND `key` = ? ORDER BY version DESC, created_at DESC LIMIT 1", [
    orgId,
    STATS_KEY,
  ]);
  if (existing) await query("UPDATE configs SET data = ? WHERE id = ?", [JSON.stringify({ ...current, postedCount }), existing.id]);
  else await query("INSERT INTO configs (id, org_id, `key`, data, version) VALUES (?, ?, ?, ?, 1)", [randomUUID(), orgId, STATS_KEY, JSON.stringify({ postedCount })]);
}

export type AutoReplyRunResult = { orgs: number; published: number; errors: string[] };

export async function runGoogleAutoReplies(): Promise<AutoReplyRunResult> {
  const result: AutoReplyRunResult = { orgs: 0, published: 0, errors: [] };
  if (!isGoogleBusinessEnabled() || !process.env.ANTHROPIC_API_KEY) return result;

  const rows = await query<Array<{ org_id: string }>>("SELECT org_id FROM google_business_connections WHERE location_name IS NOT NULL");
  for (const { org_id: orgId } of rows) {
    try {
      const settings = readAutoReplySettings(await latestConfig(orgId, SETTINGS_KEY));
      if (!settings.enabled) continue;
      const connection = await loadConnection(orgId);
      if (!connection) continue;
      result.orgs += 1;

      const { reviews } = await listReviews(connection);
      const answered = await query<Array<{ review_id: string }>>("SELECT review_id FROM review_replies WHERE org_id = ?", [orgId]);
      const targets = reviewsToAutoReply(reviews, settings, new Set(answered.map((row) => row.review_id))).slice(0, MAX_REPLIES_PER_ORG);
      if (targets.length === 0) continue;

      const businessName = await businessNameOf(orgId);
      let published = 0;
      for (const review of targets) {
        const reply = await generateReplyText({ review, settings, businessName });
        if (!reply) continue;
        await publishReply(connection, review.id, reply);
        await query("INSERT IGNORE INTO review_replies (id, org_id, review_id, reply, source) VALUES (?, ?, ?, ?, 'ai')", [randomUUID(), orgId, review.id, reply]);
        published += 1;
      }
      await bumpPostedCount(orgId, published);
      result.published += published;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`❌ google auto-replies (${orgId}):`, message);
      result.errors.push(`${orgId}: ${message}`);
    }
  }
  return result;
}
