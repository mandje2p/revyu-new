import { randomUUID } from "crypto";
import { query, queryOne } from "./db.js";
import { isSendwoConfigured, sendTemplateMessage } from "./sendwo.js";

/**
 * Envoi du gain au joueur juste après le tirage : e-mail (toutes formules) ou WhatsApp
 * (formule Pro qui l'a choisi), via le même template Sendwo que le renvoi du gain depuis le CRM.
 */
export type GainChannel = "email" | "whatsapp";

export const GAIN_DELIVERY_CONFIG_KEY = "gainDelivery";
/** Durée par défaut pour utiliser un gain (e-mail comme WhatsApp). */
export const DEFAULT_GAIN_VALIDITY_DAYS = 365;
const MAX_GAIN_VALIDITY_DAYS = 365;

/** Template `nina_livraison_gain_v3` (Utility, variables numérotées associées à ces noms dans Sendwo) : identifiant Sendwo et variables dans l'ordre du texte. */
export const GAIN_TEMPLATE_ENV = "SENDWO_TEMPLATE_ID_GAIN";
export const GAIN_TEMPLATE_VARIABLES = ["prenom", "commerce", "gain", "lien"] as const;
export const GAIN_TEMPLATE_FIRST_POSITION = 1;
/** Clé journalisée dans `whatsapp_messages.template` pour l'envoi automatique au tirage. */
export const GAIN_AUTO_TEMPLATE_KEY = "gain_auto";

const FALLBACK_FIRST_NAME = "cher client";

export function gainTemplateId(): string | null {
  return process.env[GAIN_TEMPLATE_ENV]?.trim() || null;
}

/** Prénom pour le « Bonjour … » : premier mot du premier nom utilisable ; jamais un email ni un numéro. */
export function firstNameOf(...candidates: Array<string | null | undefined>): string {
  for (const raw of candidates) {
    const first = raw?.trim().split(/\s+/)[0] ?? "";
    if (first && !/[@\d]/.test(first)) return first;
  }
  return FALLBACK_FIRST_NAME;
}

/** Journal `whatsapp_messages` ; une erreur d'écriture ne bloque jamais l'envoi. */
export async function logWhatsAppMessage(entry: {
  orgId: string;
  playerId: string;
  sentBy: string | null;
  template: string;
  messageId: string | null;
  status: "sent" | "failed";
  error: string | null;
}): Promise<void> {
  try {
    await query(
      "INSERT INTO whatsapp_messages (id, org_id, player_id, sent_by, template, wa_message_id, status, error) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [randomUUID(), entry.orgId, entry.playerId, entry.sentBy, entry.template, entry.messageId, entry.status, entry.error?.slice(0, 500) ?? null],
    );
  } catch (logError) {
    console.error("❌ whatsapp_messages insert:", logError instanceof Error ? logError.message : logError);
  }
}

function trimmed(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/** Nom du commerce affiché au joueur : celui de la page Entreprise (`orgConfigs.name`), sinon le nom de l'organisation. */
export async function businessNameOf(orgId: string): Promise<string | null> {
  const row = (await queryOne(
    "SELECT data FROM configs WHERE org_id = ? AND `key` = 'orgConfigs' ORDER BY version DESC, created_at DESC LIMIT 1",
    [orgId],
  )) as { data: unknown } | null;
  const configured = trimmed(asRecord(row?.data).name);
  if (configured) return configured;
  const org = (await queryOne("SELECT name FROM orgs WHERE id = ?", [orgId])) as { name: string } | null;
  return trimmed(org?.name);
}

/** Libellé du lot gagné : celui du lot lié, sinon celui enregistré avec le tirage (`spins.metadata.prize_label`). */
export function prizeLabelOf(prizeLabel: unknown, spinMetadata: unknown): string | null {
  return trimmed(prizeLabel) ?? trimmed(asRecord(spinMetadata).prize_label);
}

export type GainDeliverySettings = { channel: GainChannel; validityDays: number };

function parseValidityDays(value: unknown): number {
  const days = Math.round(Number(value));
  return Number.isFinite(days) && days >= 1 && days <= MAX_GAIN_VALIDITY_DAYS ? days : DEFAULT_GAIN_VALIDITY_DAYS;
}

export async function loadGainDeliverySettings(orgId: string): Promise<GainDeliverySettings> {
  const row = (await queryOne(
    "SELECT data FROM configs WHERE org_id = ? AND `key` = ? ORDER BY version DESC, created_at DESC LIMIT 1",
    [orgId, GAIN_DELIVERY_CONFIG_KEY],
  )) as { data: unknown } | null;
  let data: unknown = row?.data;
  if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      data = null;
    }
  }
  const settings = (data && typeof data === "object" ? data : {}) as { channel?: unknown; validityDays?: unknown; validityDaysCustom?: unknown };
  // Sans choix explicite de l'établissement (anciens réglages à 30 jours par défaut), la durée par défaut s'applique.
  const validityDays = settings.validityDaysCustom === true ? parseValidityDays(settings.validityDays) : DEFAULT_GAIN_VALIDITY_DAYS;
  return { channel: settings.channel === "whatsapp" ? "whatsapp" : "email", validityDays };
}

async function isProOrg(orgId: string): Promise<boolean> {
  const billing = (await queryOne("SELECT plan_name, subscription_status FROM org_billing_subscriptions WHERE org_id = ?", [orgId])) as
    | { plan_name: string | null; subscription_status: string | null }
    | null;
  return billing?.subscription_status === "active" && /\bpro\b/i.test(billing.plan_name ?? "");
}

/**
 * Canal réellement utilisé : WhatsApp uniquement pour un abonnement Pro actif qui l'a choisi,
 * avec Sendwo et le template configurés ; sinon e-mail.
 */
export async function resolveGainDelivery(orgId: string): Promise<GainDeliverySettings> {
  const settings = await loadGainDeliverySettings(orgId);
  if (settings.channel !== "whatsapp" || !isSendwoConfigured() || !gainTemplateId()) return { ...settings, channel: "email" };
  return (await isProOrg(orgId)) ? settings : { ...settings, channel: "email" };
}

/** Date limite de remise (aujourd'hui + N jours) au format `JJ/MM/AAAA`. */
export function gainDeadline(validityDays: number, now: Date = new Date()): string {
  const date = new Date(now.getTime() + validityDays * 24 * 3600 * 1000);
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${date.getUTCFullYear()}`;
}

export type GainWhatsAppResult = { ok: true; messageId: string | null } | { ok: false; reason: string };

/**
 * Envoie le gain sur WhatsApp au numéro enregistré du joueur. Mêmes garde-fous que le rappel
 * du CRM : consentement WhatsApp enregistré, numéro présent, journal `whatsapp_messages`.
 * Ne lève jamais : `ok: false` signifie « repli sur l'e-mail ».
 */
export async function sendGainWhatsApp(input: {
  orgId: string;
  playerId: string;
  fullName: string | null;
  prizeLabel: string;
  businessName: string;
  voucherUrl: string;
  validityDays: number;
}): Promise<GainWhatsAppResult> {
  const id = gainTemplateId();
  if (!id) return { ok: false, reason: "not_configured" };
  const player = (await queryOne("SELECT phone, tel, prenom, full_name, display_name, whatsapp_consent_at FROM players WHERE id = ?", [input.playerId])) as {
    phone: string | null;
    tel: string | null;
    prenom: string | null;
    full_name: string | null;
    display_name: string | null;
    whatsapp_consent_at: Date | string | null;
  } | null;
  if (!player?.whatsapp_consent_at) return { ok: false, reason: "no_consent" };
  const phone = player.phone?.trim() || player.tel?.trim() || "";
  if (!phone) return { ok: false, reason: "no_phone" };

  const values: Record<(typeof GAIN_TEMPLATE_VARIABLES)[number], string> = {
    prenom: firstNameOf(player.prenom, input.fullName, player.full_name, player.display_name),
    gain: input.prizeLabel,
    commerce: input.businessName,
    lien: input.voucherUrl,
  };
  const result = await sendTemplateMessage({
    to: phone,
    templateId: id,
    params: GAIN_TEMPLATE_VARIABLES.map((name) => ({ name, value: values[name] })),
    firstPosition: GAIN_TEMPLATE_FIRST_POSITION,
  });
  await logWhatsAppMessage({
    orgId: input.orgId,
    playerId: input.playerId,
    sentBy: null,
    template: GAIN_AUTO_TEMPLATE_KEY,
    messageId: result.ok ? result.messageId : null,
    status: result.ok ? "sent" : "failed",
    error: result.ok ? null : `${result.code}: ${result.error}`,
  });
  return result.ok ? { ok: true, messageId: result.messageId } : { ok: false, reason: result.code };
}
