import { Router } from "express";
import { randomUUID } from "crypto";
import { query, queryOne } from "../lib/db.js";
import { authMiddleware, AuthRequest } from "../middleware/auth.js";
import { isSendwoConfigured, sendTemplateMessage } from "../lib/sendwo.js";
import { resolveFrontendOrigin } from "../lib/mailer.js";

/**
 * Envoi de messages WhatsApp (templates approuvés, via Sendwo) depuis le CRM.
 *
 *   GET  /api/whatsapp/config  → { configured, templates[] } pour l'interface
 *   POST /api/whatsapp/send    → { playerId, template, params } : un contact à la fois
 *
 * Garde-fous : session valide, rôle owner/admin de l'organisation du joueur,
 * consentement WhatsApp enregistré, numéro présent, template dans la liste blanche,
 * anti double-envoi (60 s) et journal dans `whatsapp_messages`. Aucune clé ne sort du serveur.
 */

type TemplateKey = "gain_reminder";

type TemplateDef = {
  label: string;
  /** Variable d'environnement qui contient l'identifiant numérique Sendwo du template. */
  envVar: string;
  /** Variables `#!nom!#` du texte du template, dans l'ordre où elles y apparaissent. */
  variables: string[];
  /** Rang de la première variable dans le texte (1 : le texte commence directement par `#!prenom!#`). */
  firstPosition: number;
};

const TEMPLATES: Record<TemplateKey, TemplateDef> = {
  gain_reminder: {
    label: "Rappel de gain",
    envVar: "SENDWO_TEMPLATE_ID_GAIN",
    variables: ["prenom", "gain", "commerce", "limite", "lien"],
    firstPosition: 1,
  },
};

const SEND_ROLES = new Set(["owner", "admin"]);
const DUPLICATE_WINDOW_SECONDS = 60;

type PlayerRow = {
  id: string;
  org_id: string;
  phone: string | null;
  tel: string | null;
  prenom: string | null;
  full_name: string | null;
  display_name: string | null;
  whatsapp_consent_at: Date | string | null;
};

const FALLBACK_FIRST_NAME = "cher client";

/** Prénom pour le « Bonjour … » : `prenom`, sinon le premier mot du nom ; jamais un email ni un numéro. */
function firstNameOf(player: PlayerRow): string {
  const candidates = [player.prenom, player.full_name, player.display_name];
  for (const raw of candidates) {
    const first = raw?.trim().split(/\s+/)[0] ?? "";
    if (first && !/[@\d]/.test(first)) return first;
  }
  return FALLBACK_FIRST_NAME;
}

class SendError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function templateId(key: TemplateKey): string | null {
  return process.env[TEMPLATES[key].envVar]?.trim() || null;
}

function isTemplateKey(value: unknown): value is TemplateKey {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(TEMPLATES, value);
}

/** `YYYY-MM-DD` valide et non passée → `JJ/MM/AAAA`. */
function formatDeadline(value: unknown): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new SendError(400, "invalid_params", "La date limite est invalide.");
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new SendError(400, "invalid_params", "La date limite est invalide.");
  }
  const today = new Date().toISOString().slice(0, 10);
  if (value < today) throw new SendError(400, "invalid_params", "La date limite est déjà passée.");
  const [y, m, d] = value.split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Lien d'affichage du QR code de remise (`/redeem?token=…&view=1`), le même que celui de
 * l'email de gain : il montre le QR sans le consommer, le scan en caisse valide le gain.
 * Réutilise le bon actif du gain, ou en émet un s'il n'y en a pas encore.
 */
async function redeemViewUrl(headers: Record<string, string | string[] | undefined>, player: PlayerRow, winId: string, phone: string): Promise<string> {
  const origin = resolveFrontendOrigin(headers);
  if (!origin) throw new SendError(500, "no_origin", "Impossible de déterminer l'adresse de l'application.");
  const existing = (await queryOne(
    "SELECT token FROM win_redemptions WHERE win_id = ? AND redeemed_at IS NULL ORDER BY issued_at DESC LIMIT 1",
    [winId],
  )) as { token: string } | null;
  let token = existing?.token;
  if (!token) {
    token = randomUUID();
    await query("INSERT INTO win_redemptions (id, org_id, win_id, token, issued_to_phone) VALUES (?, ?, ?, ?, ?)", [
      randomUUID(),
      player.org_id,
      winId,
      token,
      phone,
    ]);
  }
  return `${origin}/redeem?token=${encodeURIComponent(token)}&view=1`;
}

const router = Router();

router.get("/whatsapp/config", authMiddleware, (_req, res) => {
  const templates = (Object.keys(TEMPLATES) as TemplateKey[])
    .filter((key) => templateId(key))
    .map((key) => ({ key, label: TEMPLATES[key].label }));
  res.json({ configured: isSendwoConfigured() && templates.length > 0, templates });
});

router.post("/whatsapp/send", authMiddleware, async (req, res) => {
  try {
    const user = (req as AuthRequest).user!;
    const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
    const playerId = typeof body.playerId === "string" ? body.playerId.trim() : "";
    if (!playerId) throw new SendError(400, "invalid_params", "playerId est requis.");
    if (!isTemplateKey(body.template)) throw new SendError(400, "invalid_template", "Template inconnu.");
    const templateKey = body.template;
    const params = (body.params && typeof body.params === "object" ? body.params : {}) as Record<string, unknown>;

    if (!isSendwoConfigured() || !templateId(templateKey)) {
      throw new SendError(503, "not_configured", "L'envoi WhatsApp n'est pas configuré.");
    }

    // Le joueur doit appartenir à une organisation de l'utilisateur (sinon : introuvable).
    const player = (await queryOne("SELECT id, org_id, phone, tel, prenom, full_name, display_name, whatsapp_consent_at FROM players WHERE id = ?", [playerId])) as PlayerRow | null;
    const membership = player
      ? ((await queryOne("SELECT role FROM memberships WHERE org_id = ? AND user_id = ?", [player.org_id, user.id])) as { role: string } | null)
      : null;
    if (!player || !membership) throw new SendError(404, "player_not_found", "Contact introuvable.");
    if (!SEND_ROLES.has(membership.role)) throw new SendError(403, "forbidden", "Action réservée aux administrateurs de l'organisation.");

    if (!player.whatsapp_consent_at) {
      throw new SendError(403, "no_consent", "Ce contact n'a pas donné son consentement WhatsApp.");
    }
    const phone = player.phone?.trim() || player.tel?.trim() || "";
    if (!phone) throw new SendError(422, "no_phone", "Ce contact n'a pas de numéro de téléphone.");

    const variables: Record<string, string> = {};
    if (templateKey === "gain_reminder") {
      const gain = (await queryOne(
        `SELECT w.id AS win_id, p.label AS label
           FROM wins w
           JOIN spins s ON s.id = w.spin_id
           LEFT JOIN prizes p ON p.id = w.prize_id
          WHERE s.player_id = ? AND w.status = 'won'
          ORDER BY w.created_at DESC LIMIT 1`,
        [player.id],
      )) as { win_id: string; label: string | null } | null;
      if (!gain) throw new SendError(422, "no_gain", "Ce contact n'a aucun gain en attente de remise.");
      const org = (await queryOne("SELECT name FROM orgs WHERE id = ?", [player.org_id])) as { name: string } | null;
      variables.prenom = firstNameOf(player);
      variables.gain = gain.label?.trim() || "votre lot";
      variables.commerce = org?.name?.trim() || "notre établissement";
      variables.limite = formatDeadline(params.date_limite);
      variables.lien = await redeemViewUrl(req.headers, player, gain.win_id, phone);
    }

    const recent = await queryOne(
      `SELECT id FROM whatsapp_messages
        WHERE player_id = ? AND template = ? AND status = 'sent' AND created_at > (NOW() - INTERVAL ${DUPLICATE_WINDOW_SECONDS} SECOND)
        LIMIT 1`,
      [player.id, templateKey],
    );
    if (recent) throw new SendError(429, "too_many", "Un message vient déjà d'être envoyé à ce contact.");

    const def = TEMPLATES[templateKey];
    const result = await sendTemplateMessage({
      to: phone,
      templateId: templateId(templateKey)!,
      params: def.variables.map((name) => ({ name, value: variables[name] ?? "" })),
      firstPosition: def.firstPosition,
    });

    try {
      await query(
        "INSERT INTO whatsapp_messages (id, org_id, player_id, sent_by, template, wa_message_id, status, error) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [
          randomUUID(),
          player.org_id,
          player.id,
          user.id,
          templateKey,
          result.ok ? result.messageId : null,
          result.ok ? "sent" : "failed",
          result.ok ? null : `${result.code}: ${result.error}`.slice(0, 500),
        ],
      );
    } catch (logError) {
      console.error("❌ whatsapp_messages insert:", logError instanceof Error ? logError.message : logError);
    }

    if (!result.ok) {
      const status = result.code === "invalid_phone" ? 422 : result.code === "not_configured" ? 503 : 502;
      return res.status(status).json({ error: result.error, code: result.code });
    }
    return res.json({ ok: true, messageId: result.messageId, status: result.status });
  } catch (error) {
    if (error instanceof SendError) return res.status(error.status).json({ error: error.message, code: error.code });
    console.error("❌ whatsapp/send:", error instanceof Error ? error.message : error);
    return res.status(500).json({ error: "Impossible d'envoyer le message.", code: "server_error" });
  }
});

export default router;
