import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";
import { randomUUID } from "crypto";
import { query, queryOne } from "../lib/db.js";
import { authMiddleware, type AuthRequest } from "../middleware/auth.js";

/** Réponses aux avis Google à valider : génération IA (streamée) et réponses validées. */
const router = Router();

const MODEL = "claude-opus-5-5";
const LENGTH_MAX_CHARS: Record<string, number> = { short: 300, medium: 600, long: 1000 };

const SYSTEM_PROMPT = `Tu rédiges la réponse publique d'un établissement (restaurant, café, bar, commerce) à un avis Google laissé par un client.

Règles :
- Réponds dans la même langue que l'avis. Si l'avis n'a pas de texte, réponds en français.
- Adresse-toi au client par son prénom ou pseudo quand il est fourni.
- Remercie, reprends un ou deux éléments concrets de l'avis, et termine par une invitation à revenir.
- Avis négatif ou mitigé : reconnais le problème sans te justifier longuement, excuse-toi sincèrement et propose de poursuivre l'échange en privé. N'invente jamais de faits (geste commercial, changement de personnel, enquête…) qui ne figurent pas dans l'avis.
- Pas de signature avec un nom de personne, pas de guillemets autour de la réponse, pas de titre : uniquement le texte de la réponse, prêt à être publié.`;

const clean = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export async function resolveOrgId(userId: string): Promise<string | null> {
  const row = (await queryOne("SELECT org_id FROM memberships WHERE user_id = ? ORDER BY created_at ASC LIMIT 1", [userId])) as
    | { org_id: string }
    | null;
  return row?.org_id ?? null;
}

export type ReplyDraftInput = {
  review: { author?: unknown; rating: number; comment?: unknown };
  settings: { tone?: unknown; useEmojis?: unknown; length?: unknown };
  businessName?: unknown;
};

/** Consigne envoyée au modèle pour un avis : partagée par la rédaction à la demande et les réponses automatiques. */
export function buildReplyPrompt({ review, settings, businessName }: ReplyDraftInput): string {
  const maxChars = LENGTH_MAX_CHARS[String(settings.length)] ?? LENGTH_MAX_CHARS.medium;
  const tone = settings.tone === "professional" ? "professionnel, courtois et posé (vouvoiement)" : "chaleureux et décontracté, comme un commerçant qui connaît ses clients";
  const emojis = settings.useEmojis === true ? "Tu peux utiliser un ou deux émojis adaptés." : "N'utilise aucun émoji.";
  const name = clean(businessName, 120);
  return [
    name ? `Établissement : ${name}` : null,
    `Auteur de l'avis : ${clean(review.author, 120) || "Client"}`,
    `Note : ${review.rating}/5`,
    `Avis : ${clean(review.comment, 4000) || "(aucun texte, seulement la note)"}`,
    "",
    `Ton : ${tone}. ${emojis}`,
    `Longueur : ${maxChars} caractères maximum, espaces compris.`,
  ]
    .filter((line) => line !== null)
    .join("\n");
}

/** Réponse complète en une fois (réponses automatiques) ; `null` si le modèle décline. */
export async function generateReplyText(input: ReplyDraftInput): Promise<string | null> {
  const client = new Anthropic();
  const message = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: "low" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: buildReplyPrompt(input) }],
  });
  if (message.stop_reason === "refusal") return null;
  const text = message.content
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("")
    .trim();
  return text || null;
}

router.post("/reviews/reply-draft", authMiddleware, async (req, res) => {
  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ error: "La génération de réponses n'est pas encore configurée." });
  const body = (req.body ?? {}) as Record<string, unknown>;
  const review = (body.review ?? {}) as Record<string, unknown>;
  const settings = (body.settings ?? {}) as Record<string, unknown>;
  const rating = Number(review.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: "Avis invalide." });

  const userPrompt = buildReplyPrompt({ review: { ...review, rating }, settings, businessName: body.businessName });

  const client = new Anthropic();
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("X-Accel-Buffering", "no");

  try {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 4000,
      // Réponse courte et cadrée : effort bas pour un rendu rapide.
      output_config: { effort: "low" },
      // Si le modèle décline une demande, l'API relance automatiquement sur le modèle de repli recommandé.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: userPrompt }],
    });
    req.on("close", () => stream.abort());

    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        res.write(event.delta.text);
      }
    }
    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") {
      res.write("\n[Impossible de générer une réponse pour cet avis. Rédigez-la manuellement.]");
    }
    res.end();
  } catch (error) {
    console.error("❌ reviews/reply-draft:", error);
    if (!res.headersSent) res.status(502).json({ error: "La génération a échoué. Réessayez." });
    else res.end();
  }
});

router.get("/reviews/replies", authMiddleware, async (req, res) => {
  try {
    const orgId = await resolveOrgId((req as AuthRequest).user!.id);
    if (!orgId) return res.json({ replies: [] });
    const replies = await query("SELECT review_id, reply, source, created_at FROM review_replies WHERE org_id = ? ORDER BY created_at DESC LIMIT 200", [orgId]);
    res.json({ replies });
  } catch (error) {
    console.error("reviews/replies GET", error);
    res.status(500).json({ error: "Impossible de charger les réponses." });
  }
});

router.post("/reviews/replies", authMiddleware, async (req, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const reviewId = clean(body.reviewId, 255);
    const reply = clean(body.reply, 4000);
    const source = body.source === "ai" ? "ai" : "manual";
    if (!reviewId || !reply) return res.status(400).json({ error: "La réponse est vide." });
    const orgId = await resolveOrgId((req as AuthRequest).user!.id);
    if (!orgId) return res.status(400).json({ error: "Établissement introuvable." });
    await query(
      `INSERT INTO review_replies (id, org_id, review_id, reply, source) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE reply = VALUES(reply), source = VALUES(source), created_at = CURRENT_TIMESTAMP`,
      [randomUUID(), orgId, reviewId, reply, source],
    );
    res.json({ ok: true });
  } catch (error) {
    console.error("reviews/replies POST", error);
    res.status(500).json({ error: "Impossible d'enregistrer la réponse." });
  }
});

export default router;
