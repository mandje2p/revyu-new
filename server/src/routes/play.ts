import { Router } from "express";
import { randomUUID } from "crypto";
import QRCode from "qrcode";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import { pool, query, queryOne } from "../lib/db.js";
import { buildGainEmailHtml, buildGainEmailText } from "./vendor/gainEmail.js";
import { createMailTransport, readSmtp, resolveFrontendOrigin } from "../lib/mailer.js";
import { resolveGainDelivery, sendGainWhatsApp } from "../lib/gainDelivery.js";

/**
 * Jeu public (sans compte) : portage MySQL de
 *  - get_public_game_payload (RPC Postgres)
 *  - /api/log-spin  → edge function `log-spin` + RPC `log_public_spin`
 *  - /api/send-gain-email → edge function `issue` + envoi SMTP IONOS
 *  - edge function `redeem` → /api/functions/redeem
 */

const ACTION_SOURCES = ["google", "instagram", "tiktok", "facebook", "tripadvisor"];

function trim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t ? t : null;
}

function asObject(value: unknown): Record<string, any> {
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, any>) : {};
}

async function latestGameConfig(gameId: string): Promise<Record<string, any>> {
  const row = (await queryOne(
    "SELECT data FROM configs WHERE game_id = ? AND `key` IS NULL ORDER BY version DESC, created_at DESC LIMIT 1",
    [gameId],
  )) as { data: unknown } | null;
  return asObject(row?.data);
}

async function latestOrgConfigs(orgId: string): Promise<Record<string, any>> {
  const row = (await queryOne(
    "SELECT data FROM configs WHERE org_id = ? AND `key` = 'orgConfigs' ORDER BY version DESC, created_at DESC LIMIT 1",
    [orgId],
  )) as { data: unknown } | null;
  return asObject(row?.data);
}

// ---------------------------------------------------------------------------
// Payload public du jeu (format attendu par le front et fortune-wheel.html)
// ---------------------------------------------------------------------------

export async function buildPublicGamePayload(gameId: string): Promise<Record<string, unknown> | null> {
  const game = (await queryOne("SELECT id, org_id, name FROM games WHERE id = ? AND is_active = 1 LIMIT 1", [gameId])) as
    | { id: string; org_id: string; name: string }
    | null;
  if (!game) return null;

  const config = await latestGameConfig(gameId);
  const orgConfigs = await latestOrgConfigs(game.org_id);

  const placeId = trim(orgConfigs.placeId);
  const targets: Record<string, string> = {};
  const google = trim(orgConfigs.reviewUrl) ?? (placeId ? `https://search.google.com/local/writereview?placeid=${placeId.replace(/ /g, "%20")}` : null);
  if (google) targets.google = google;
  for (const [source, key] of [
    ["instagram", "instagramUrl"],
    ["tiktok", "tiktokUrl"],
    ["facebook", "facebookUrl"],
    ["tripadvisor", "tripadvisorUrl"],
  ]) {
    const value = trim(orgConfigs[key]);
    if (value) targets[source] = value;
  }

  const cfgDisplay = asObject(config.display);
  const display: Record<string, unknown> = { ...cfgDisplay };
  const businessName = trim(cfgDisplay.businessName) ?? trim(cfgDisplay.companyName) ?? trim(orgConfigs.name);
  const companyName = trim(cfgDisplay.companyName) ?? trim(cfgDisplay.businessName) ?? trim(orgConfigs.name);
  const businessAddress = trim(cfgDisplay.businessAddress) ?? trim(cfgDisplay.address) ?? trim(orgConfigs.address);
  const address = trim(cfgDisplay.address) ?? trim(cfgDisplay.businessAddress) ?? trim(orgConfigs.address);
  if (businessName) display.businessName = businessName;
  if (companyName) display.companyName = companyName;
  if (businessAddress) display.businessAddress = businessAddress;
  if (address) display.address = address;

  const prizeRows = (await query(
    "SELECT id, label, value, probability, quantity FROM prizes WHERE game_id = ? AND is_active = 1 ORDER BY position ASC, created_at ASC, id ASC",
    [gameId],
  )) as { id: string; label: string; value: string | null; probability: unknown; quantity: number | null }[];
  const prizes = prizeRows.map((p) => ({
    id: p.id,
    name: p.label,
    value: p.value,
    probability: p.probability == null ? null : Math.round(Number(p.probability) * 100 * 100) / 100,
    stockUnlimited: p.quantity == null,
    stockInitial: p.quantity == null ? "-" : String(p.quantity),
  }));

  let actions: { id: string; source: string; target: string }[];
  if (Array.isArray(config.actions)) {
    actions = config.actions
      .map((a: any) => asObject(a))
      .filter((a: Record<string, any>) => ACTION_SOURCES.includes(a.source))
      .map((a: Record<string, any>) => ({
        id: trim(a.id) ?? randomUUID(),
        source: a.source,
        target: trim(a.target) ?? targets[a.source] ?? "",
      }));
  } else {
    const rows = (await query(
      `SELECT id, \`key\` FROM actions WHERE org_id = ? AND enabled = 1 AND \`key\` IN (${ACTION_SOURCES.map(() => "?").join(",")}) ORDER BY created_at ASC`,
      [game.org_id, ...ACTION_SOURCES],
    )) as { id: string; key: string }[];
    actions = rows.map((a) => ({ id: a.id, source: a.key, target: targets[a.key] ?? "" }));
  }

  return {
    gameId: game.id,
    name: game.name,
    theme: asObject(config.theme),
    branding: asObject(config.branding),
    display,
    wheel: asObject(config.wheel),
    prizes,
    actions,
    orgConfigs,
    targets,
    gainChannel: (await resolveGainDelivery(game.org_id)).channel,
  };
}

// ---------------------------------------------------------------------------
// Tirage + enregistrement d'une partie (port de log_public_spin)
// ---------------------------------------------------------------------------

class PlayError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

/** Chiffres significatifs d'un numéro (les 9 derniers : 06…, +33 6…, 0033 6… se rejoignent). */
function phoneKey(phone: string | null | undefined): string | null {
  const digits = String(phone ?? "").replace(/\D/g, "");
  return digits.length >= 8 ? digits.slice(-9) : null;
}

/**
 * Coordonnées refusées (déjà gagné / email déjà utilisé) : le gain réservé au moment où la roue
 * s'est arrêtée est annulé (stock rendu) et le joueur anonyme de cette partie est supprimé,
 * pour ne laisser ni « Utilisateur sans nom » ni gain fantôme dans le CRM.
 */
async function discardAnonymousPlay(gameId: string, externalId: string): Promise<void> {
  const player = (await queryOne(
    "SELECT p.id FROM players p JOIN games g ON g.org_id = p.org_id WHERE g.id = ? AND p.external_id = ? AND p.email IS NULL AND (p.phone IS NULL OR p.phone = '') LIMIT 1",
    [gameId, externalId],
  )) as { id: string } | null;
  if (player) await discardAnonymousPlayById(player.id);
}

async function discardAnonymousPlayById(playerId: string): Promise<void> {
  await query(
    `UPDATE prizes p JOIN wins w ON w.prize_id = p.id JOIN spins s ON s.id = w.spin_id
        SET p.quantity = p.quantity + 1
      WHERE s.player_id = ? AND w.status = 'won' AND p.quantity IS NOT NULL`,
    [playerId],
  );
  await query("DELETE FROM players WHERE id = ?", [playerId]);
}

type SpinResult = {
  gameId: string;
  orgId: string;
  playerId: string;
  spinId: string | null;
  winId: string | null;
  isWin: boolean;
  prizeId: string | null;
  prizeLabel: string | null;
};

const normalizeLabel = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

async function rows<T>(conn: PoolConnection, sql: string, params: unknown[] = []): Promise<T[]> {
  const [result] = await conn.query<RowDataPacket[]>(sql, params);
  return result as unknown as T[];
}

type SpinWithWin = { spin_id: string; win_id: string | null; prize_id: string | null; label: string | null };

async function latestSpinWithWin(conn: PoolConnection, gameId: string, playerId: string): Promise<SpinWithWin | null> {
  const found = await rows<{ spin_id: string; win_id: string | null; prize_id: string | null; label: string | null }>(
    conn,
    `SELECT s.id AS spin_id, w.id AS win_id, w.prize_id, p.label
       FROM spins s
       LEFT JOIN wins w ON w.spin_id = s.id AND w.status <> 'canceled'
       LEFT JOIN prizes p ON p.id = w.prize_id
      WHERE s.game_id = ? AND s.player_id = ?
      ORDER BY s.created_at DESC LIMIT 1`,
    [gameId, playerId],
  );
  return found[0] ?? null;
}

async function logPublicSpin(input: {
  gameId: string;
  externalId: string;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  /** Case « WhatsApp » cochée sur la roue : enregistre le consentement (jamais retiré ici). */
  whatsappConsent: boolean;
  metadata: Record<string, unknown>;
  requestSpin: boolean;
  spinMetadata: Record<string, unknown>;
  prizeLabel: string | null;
}): Promise<SpinResult> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const game = (await rows<{ id: string; org_id: string }>(conn, "SELECT id, org_id FROM games WHERE id = ? AND is_active = 1 LIMIT 1 FOR UPDATE", [
      input.gameId,
    ]))[0];
    if (!game) throw new PlayError("Game not found", 404);

    // Joueur : unique par (org, external_id) ; un email ne peut servir qu'à un seul joueur par org.
    let player: { id: string; phone?: string | null; whatsapp_consent_at?: Date | string | null } | undefined = (
      await rows<{ id: string; phone: string | null; whatsapp_consent_at: Date | string | null }>(
        conn,
        "SELECT id, phone, whatsapp_consent_at FROM players WHERE org_id = ? AND external_id = ? LIMIT 1 FOR UPDATE",
        [game.org_id, input.externalId],
      )
    )[0];
    if (input.email) {
      // Le joueur de la partie (même external_id) complète ses coordonnées ; un email déjà utilisé
      // par un AUTRE joueur de l'établissement reste refusé (une participation par email).
      const byEmail = (await rows<{ id: string }>(
        conn,
        "SELECT id FROM players WHERE org_id = ? AND email = ? AND id <> ? ORDER BY created_at ASC LIMIT 1",
        [game.org_id, input.email, player?.id ?? ""],
      ))[0];
      if (byEmail) {
        const alreadyWon = await rows(
          conn,
          `SELECT 1 FROM wins w JOIN spins s ON s.id = w.spin_id WHERE s.game_id = ? AND s.player_id = ? AND w.status <> 'canceled' LIMIT 1`,
          [input.gameId, byEmail.id],
        );
        throw new PlayError(
          alreadyWon.length ? "Tu as déjà gagné avec cet e-mail : un seul gain par personne." : "Cet e-mail a déjà été utilisé.",
          409,
          alreadyWon.length ? "already_won" : "email_used",
        );
      }
    }
    const inputPhoneKey = phoneKey(input.phone);
    if (inputPhoneKey) {
      // Un seul gain par numéro dans ce jeu, même avec un autre e-mail.
      const wonWithPhone = await rows(
        conn,
        `SELECT 1 FROM players p
           JOIN spins s ON s.player_id = p.id AND s.game_id = ?
           JOIN wins w ON w.spin_id = s.id AND w.status <> 'canceled'
          WHERE p.org_id = ? AND p.id <> ? AND RIGHT(REGEXP_REPLACE(COALESCE(p.phone, ''), '[^0-9]', ''), 9) = ? LIMIT 1`,
        [input.gameId, game.org_id, player?.id ?? "", inputPhoneKey],
      );
      if (wonWithPhone.length) throw new PlayError("Tu as déjà gagné avec ce numéro : un seul gain par personne.", 409, "already_won");
    }
    if (player) {
      await conn.query(
        `UPDATE players SET email = COALESCE(?, email), full_name = COALESCE(?, full_name),
                display_name = COALESCE(?, display_name), phone = COALESCE(?, phone) WHERE id = ?`,
        [input.email, input.fullName, input.fullName, input.phone, player.id],
      );
      // Le consentement vaut pour le numéro saisi : si le numéro change sans nouvelle case cochée, on le retire.
      const phoneChanged = Boolean(input.phone && player.phone && player.phone !== input.phone);
      if (input.whatsappConsent && (phoneChanged || !player.whatsapp_consent_at)) {
        await conn.query("UPDATE players SET whatsapp_consent_at = NOW(), whatsapp_consent_source = 'wheel' WHERE id = ?", [player.id]);
      } else if (!input.whatsappConsent && phoneChanged && player.whatsapp_consent_at) {
        await conn.query("UPDATE players SET whatsapp_consent_at = NULL, whatsapp_consent_source = NULL WHERE id = ?", [player.id]);
      }
    } else {
      player = { id: randomUUID() };
      await conn.query(
        `INSERT INTO players (id, org_id, external_id, email, full_name, display_name, phone, whatsapp_consent_at, whatsapp_consent_source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          player.id,
          game.org_id,
          input.externalId,
          input.email,
          input.fullName,
          input.fullName,
          input.phone,
          input.whatsappConsent ? new Date() : null,
          input.whatsappConsent ? "wheel" : null,
        ],
      );
    }

    // Spin orphelin (sans gain) → supprimé pour permettre un nouveau tirage ; un spin gagnant est renvoyé tel quel.
    let existing = await latestSpinWithWin(conn, input.gameId, player.id);
    if (existing && !existing.win_id) {
      await conn.query("DELETE FROM spins WHERE id = ?", [existing.spin_id]);
      existing = null;
    }

    const base = { gameId: input.gameId, orgId: game.org_id, playerId: player.id };
    if (!input.requestSpin || existing) {
      await conn.commit();
      return {
        ...base,
        spinId: existing?.spin_id ?? null,
        winId: existing?.win_id ?? null,
        isWin: Boolean(existing?.win_id),
        prizeId: existing?.prize_id ?? null,
        prizeLabel: existing?.label ?? null,
      };
    }

    const spinId = randomUUID();
    await conn.query("INSERT INTO spins (id, org_id, game_id, player_id, metadata) VALUES (?, ?, ?, ?, ?)", [
      spinId,
      game.org_id,
      input.gameId,
      player.id,
      JSON.stringify({ ...input.metadata, selection_source: "pending", win: false, prize_label: null }),
    ]);

    type PrizeRow = { id: string; label: string; probability: unknown; quantity: number | null };
    const available = await rows<PrizeRow>(
      conn,
      `SELECT id, label, probability, quantity FROM prizes
        WHERE game_id = ? AND is_active = 1 AND (quantity IS NULL OR quantity > 0)
        ORDER BY position ASC, created_at ASC, id ASC FOR UPDATE`,
      [input.gameId],
    );

    let selected: PrizeRow | null = null;
    let selectionSource = "server_random";

    if (input.prizeLabel) {
      // Le client propose le gain affiché par la roue : on le valide (actif + stock) sans re-tirer.
      selectionSource = "client_proposed";
      const wanted = normalizeLabel(input.prizeLabel);
      selected = (wanted && available.find((p) => normalizeLabel(p.label).includes(wanted))) || available[0] || null;
    } else if (available.length > 0) {
      const lossPct = Math.max(0, Math.min(100, Number(asObject((await latestGameConfig(input.gameId)).wheel).lossProbabilityPct) || 0));
      if (Math.random() >= lossPct / 100) {
        const weights = available.map((p) => Math.max(0, Number(p.probability) || 0));
        const total = weights.reduce((a, b) => a + b, 0);
        let draw = Math.random() * (total > 0 ? total : available.length);
        for (let i = 0; i < available.length; i += 1) {
          draw -= total > 0 ? weights[i] : 1;
          if (draw <= 0) {
            selected = available[i];
            break;
          }
        }
        selected = selected ?? available[available.length - 1];
      }
    }

    if (selected && selected.quantity != null) {
      await conn.query("UPDATE prizes SET quantity = quantity - 1 WHERE id = ? AND quantity > 0", [selected.id]);
    }

    const isWin = Boolean(selected);
    const prizeLabel = isWin ? selected!.label : null;
    await conn.query("UPDATE spins SET metadata = ? WHERE id = ?", [
      JSON.stringify({
        ...input.metadata,
        ...input.spinMetadata,
        selection_source: selectionSource,
        win: isWin,
        prize_label: prizeLabel,
        stock_guarded: true,
      }),
      spinId,
    ]);

    let winId: string | null = null;
    if (isWin) {
      winId = randomUUID();
      await conn.query("INSERT INTO wins (id, org_id, spin_id, prize_id) VALUES (?, ?, ?, ?)", [winId, game.org_id, spinId, selected!.id]);
    }

    await conn.commit();
    return { ...base, spinId, winId, isWin, prizeId: selected?.id ?? null, prizeLabel };
  } catch (error) {
    await conn.rollback().catch(() => {});
    if (error instanceof PlayError && error.status === 409) {
      await discardAnonymousPlay(input.gameId, input.externalId).catch((e) => console.error("❌ discardAnonymousPlay:", e));
    }
    throw error;
  } finally {
    conn.release();
  }
}

// ---------------------------------------------------------------------------
// Émission du bon (QR code) + email de gain (port de `issue` + send-gain-email)
// ---------------------------------------------------------------------------

type WinRow = {
  id: string;
  org_id: string;
  status: string;
  redeemed_at: Date | null;
  prize_label: string | null;
  game_id: string;
  player_id: string;
  metadata: unknown;
};

const WIN_SELECT = `SELECT w.id, w.org_id, w.status, w.redeemed_at, p.label AS prize_label, s.game_id, s.player_id, s.metadata
                      FROM wins w JOIN spins s ON s.id = w.spin_id LEFT JOIN prizes p ON p.id = w.prize_id`;

async function resolveWin(winId: string | null, gameId: string | null, externalId: string | null): Promise<WinRow | null> {
  if (winId) return (await queryOne(`${WIN_SELECT} WHERE w.id = ?`, [winId])) as WinRow | null;
  if (!gameId || !externalId) return null;
  return (await queryOne(
    `${WIN_SELECT} JOIN players pl ON pl.id = s.player_id
      WHERE s.game_id = ? AND pl.external_id = ? AND pl.org_id = w.org_id AND w.status = 'won'
      ORDER BY w.created_at DESC LIMIT 1`,
    [gameId, externalId],
  )) as WinRow | null;
}

// ---------------------------------------------------------------------------

const router = Router();

router.post("/log-spin", async (req, res) => {
  const body = asObject(req.body);
  const gameId = trim(body.gameId);
  const externalId = trim(body.externalId);
  if (!gameId) return res.status(400).json({ error: "gameId is required" });
  if (!externalId) return res.status(400).json({ error: "externalId is required" });

  const spin = asObject(body.spin);
  const requestSpin = Object.keys(spin).length > 0 && (spin.serverSelect === true || typeof spin.win !== "boolean");
  try {
    const result = await logPublicSpin({
      gameId,
      externalId,
      email: trim(body.email),
      fullName: trim(body.fullName),
      phone: trim(body.phone),
      // Sans numéro, un consentement WhatsApp n'a pas de sens.
      whatsappConsent: body.whatsappConsent === true && Boolean(trim(body.phone)),
      metadata: { ...asObject(body.metadata), user_agent: req.headers["user-agent"] ?? null },
      requestSpin,
      spinMetadata: asObject(spin.metadata),
      prizeLabel: trim(spin.prizeLabel),
    });
    res.json({
      ok: true,
      gameId: result.gameId,
      orgId: result.orgId,
      playerId: result.playerId,
      spinId: result.spinId,
      winId: result.winId,
      spinResult: { win: result.isWin, prizeId: result.prizeId, prizeLabel: result.prizeLabel },
    });
  } catch (error) {
    if (error instanceof PlayError) return res.status(error.status).json({ error: error.message, code: error.code });
    console.error("❌ log-spin:", error);
    res.status(500).json({ error: "Failed to log spin" });
  }
});

router.post("/send-gain-email", async (req, res) => {
  const body = asObject(req.body);
  const email = trim(body.email);
  const winIdInput = trim(body.winId);
  const gameId = trim(body.gameId);
  const externalId = trim(body.externalId);
  if (!email) return res.status(400).json({ error: "email is required" });
  if (!externalId) return res.status(400).json({ error: "externalId is required" });
  if (!winIdInput && !gameId) return res.status(400).json({ error: "winId or gameId is required" });

  const smtp = readSmtp();
  const origin = resolveFrontendOrigin(req.headers);
  if (!origin) return res.status(500).json({ error: "Unable to resolve app origin" });

  try {
    const win = await resolveWin(winIdInput, gameId, externalId);
    if (!win) return res.status(404).json({ error: "Win not found" });
    if (win.status !== "won" || win.redeemed_at) return res.status(409).json({ error: "Win already redeemed" });

    const player = (await queryOne("SELECT id, external_id, email FROM players WHERE id = ?", [win.player_id])) as
      | { id: string; external_id: string | null; email: string | null }
      | null;
    if (!player) return res.status(404).json({ error: "Player not found for this win" });
    if (player.external_id && player.external_id !== externalId) {
      return res.status(403).json({ error: "Win does not belong to the provided externalId" });
    }
    if (player.email && player.email.toLowerCase() !== email.toLowerCase()) {
      return res.status(403).json({ error: "Win does not belong to the provided email" });
    }
    if (!player.email) {
      // Coordonnées pas encore rattachées (enregistrement refusé ou interrompu) : jamais un 2e gain
      // pour un e-mail ou un numéro qui a déjà gagné à ce jeu.
      const key = phoneKey(trim(body.phone));
      const alreadyWon = await queryOne(
        `SELECT 1 AS hit FROM players p
           JOIN spins s ON s.player_id = p.id
           JOIN wins w ON w.spin_id = s.id AND w.status <> 'canceled'
          WHERE p.org_id = ? AND p.id <> ? AND s.game_id = (SELECT game_id FROM spins WHERE id = (SELECT spin_id FROM wins WHERE id = ?))
            AND (p.email = ? OR (? IS NOT NULL AND RIGHT(REGEXP_REPLACE(COALESCE(p.phone, ''), '[^0-9]', ''), 9) = ?))
          LIMIT 1`,
        [win.org_id, player.id, win.id, email, key, key],
      );
      if (alreadyWon) {
        await discardAnonymousPlayById(player.id);
        return res.status(409).json({ error: "Tu as déjà gagné : un seul gain par personne.", code: "already_won" });
      }
      await query("UPDATE players SET email = ?, full_name = COALESCE(?, full_name), display_name = COALESCE(?, display_name), phone = COALESCE(?, phone) WHERE id = ?", [
        email,
        trim(body.fullName),
        trim(body.fullName),
        trim(body.phone),
        player.id,
      ]);
    }

    // Un seul bon actif par gain : on réutilise le token existant s'il y en a un.
    const existing = (await queryOne(
      "SELECT token FROM win_redemptions WHERE win_id = ? AND redeemed_at IS NULL ORDER BY issued_at DESC LIMIT 1",
      [win.id],
    )) as { token: string } | null;
    const token = existing?.token ?? randomUUID();
    if (!existing) {
      await query(
        "INSERT INTO win_redemptions (id, org_id, win_id, token, issued_to_email, issued_to_full_name, issued_to_phone) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [randomUUID(), win.org_id, win.id, token, email, trim(body.fullName), trim(body.phone)],
      );
    }

    // Le QR code encode l'URL de validation : le scanner valide le gain (usage unique).
    // Les liens cliquables de l'email mènent à la page d'affichage (view=1), qui ne consomme rien.
    const redeemUrl = `${origin}/redeem?token=${encodeURIComponent(token)}`;
    const voucherUrl = `${redeemUrl}&view=1`;
    const qrDataUrl = await QRCode.toDataURL(redeemUrl, { errorCorrectionLevel: "M", margin: 1, width: 360 });
    const prizeLabel = trim(win.prize_label) ?? trim(asObject(win.metadata).prize_label) ?? "Votre gain";
    const orgConfigs = await latestOrgConfigs(win.org_id);
    const orgRow = (await queryOne("SELECT name FROM orgs WHERE id = ?", [win.org_id])) as { name: string } | null;
    const businessName = trim(orgConfigs.name) ?? trim(orgRow?.name) ?? "Votre commerce";

    // Formule Pro avec WhatsApp choisi (et case WhatsApp cochée) : le gain part sur WhatsApp ;
    // sans consentement, sans numéro ou en cas d'échec Sendwo, repli sur l'e-mail.
    const delivery = await resolveGainDelivery(win.org_id);
    if (delivery.channel === "whatsapp") {
      const sent = await sendGainWhatsApp({
        orgId: win.org_id,
        playerId: player.id,
        fullName: trim(body.fullName),
        prizeLabel,
        businessName,
        voucherUrl,
        validityDays: delivery.validityDays,
      });
      if (sent.ok) {
        console.log(`💬 Gain WhatsApp sent (${prizeLabel})`);
        return res.json({ ok: true, channel: "whatsapp", winId: win.id, token, redeemUrl, qrDataUrl, prizeLabel, businessName, messageId: sent.messageId });
      }
      console.warn(`⚠️ send-gain WhatsApp indisponible (${sent.reason}), repli sur l'e-mail`);
    }

    if (!smtp.user || !smtp.pass || !smtp.from) {
      return res.status(500).json({ error: "Missing IONOS_SMTP_HOST/USER/PASSWORD/FROM configuration" });
    }
    // Le QR code est joint en image intégrée (cid) : Gmail bloque les images data: dans le HTML.
    const qrPng = await QRCode.toBuffer(redeemUrl, { errorCorrectionLevel: "M", margin: 1, width: 440 });
    const template = { fullName: trim(body.fullName), prizeLabel, businessName, gameName: "Roue de la fortune", redeemUrl: voucherUrl, qrDataUrl: "cid:gain-qr", validityDays: delivery.validityDays };
    const transport = createMailTransport(smtp);
    const mail = await transport.sendMail({
      from: smtp.from,
      to: email,
      subject: `🎉 Votre gain : ${prizeLabel}`,
      html: buildGainEmailHtml(template),
      text: buildGainEmailText(template),
      attachments: [{ filename: "qr-code.png", content: qrPng, contentType: "image/png", cid: "gain-qr" }],
    });
    console.log(`📧 Gain email sent to ${email} (${prizeLabel})`);

    res.json({ ok: true, channel: "email", winId: win.id, token, redeemUrl, qrDataUrl, prizeLabel, businessName, messageId: mail?.messageId ?? null });
  } catch (error) {
    console.error("❌ send-gain-email:", error);
    res.status(500).json({ error: error instanceof Error ? error.message : "Failed to send gain email" });
  }
});

// Lecture / validation d'un bon en caisse (appelé via db.functions.invoke("redeem") côté frontend).
router.post("/functions/redeem", async (req, res) => {
  const body = asObject(req.body);
  const token = trim(body.token);
  if (!token) return res.status(400).json({ error: "token is required" });
  const action = body.action === "validate" ? "validate" : "read";

  try {
    const redemption = (await queryOne(
      `SELECT r.id, r.org_id, r.win_id, r.redeemed_at, r.issued_to_email, r.issued_to_full_name, r.issued_to_phone,
              w.status AS win_status, w.redeemed_at AS win_redeemed_at, p.label AS prize_label, s.game_id
         FROM win_redemptions r
         JOIN wins w ON w.id = r.win_id
         JOIN spins s ON s.id = w.spin_id
         LEFT JOIN prizes p ON p.id = w.prize_id
        WHERE r.token = ? LIMIT 1`,
      [token],
    )) as Record<string, any> | null;
    if (!redemption) return res.status(404).json({ error: "Redemption not found" });

    const orgConfigs = await latestOrgConfigs(redemption.org_id);
    const orgRow = trim(orgConfigs.name) ? null : ((await queryOne("SELECT name FROM orgs WHERE id = ?", [redemption.org_id])) as { name: string } | null);
    const branding = asObject((await latestGameConfig(redemption.game_id)).branding);
    const info = {
      prizeLabel: redemption.prize_label ?? null,
      businessName: trim(orgConfigs.name) ?? trim(orgRow?.name) ?? null,
      logoDataUrl: trim(branding.logoDataUrl),
      client: {
        fullName: redemption.issued_to_full_name ?? null,
        email: redemption.issued_to_email ?? null,
        phone: redemption.issued_to_phone ?? null,
      },
    };
    const alreadyRedeemedAt = redemption.redeemed_at ?? redemption.win_redeemed_at ?? null;

    if (action === "read") {
      return res.json({ ok: true, mode: "read", status: alreadyRedeemedAt ? "redeemed" : "pending", redeemedAt: alreadyRedeemedAt, ...info });
    }

    // Pas d'authentification : le scan du QR code suffit, mais il n'est valable qu'une fois.
    if (alreadyRedeemedAt || redemption.win_status === "redeemed") {
      return res.status(409).json({ error: "Already redeemed", redeemedAt: alreadyRedeemedAt, ...info });
    }
    if (redemption.win_status === "canceled") return res.status(409).json({ error: "Win already redeemed" });

    // Mise à jour conditionnelle : si deux scans arrivent en même temps, un seul l'emporte.
    const now = new Date();
    const result = (await query("UPDATE win_redemptions SET redeemed_at = ? WHERE id = ? AND redeemed_at IS NULL", [now, redemption.id])) as {
      affectedRows?: number;
    };
    if (!result?.affectedRows) {
      return res.status(409).json({ error: "Already redeemed", redeemedAt: now.toISOString(), ...info });
    }
    await query("UPDATE wins SET redeemed_at = ?, status = 'redeemed' WHERE id = ?", [now, redemption.win_id]);
    res.json({ ok: true, mode: "validate", redeemedAt: now.toISOString(), ...info });
  } catch (error) {
    console.error("❌ redeem:", error);
    res.status(500).json({ error: "Failed to redeem token" });
  }
});

export default router;
