import type { DbClient } from "./dbClient";

/** Canal d'envoi du gain au joueur : e-mail (toutes formules) ou WhatsApp (formule Pro). */
export type GainChannel = "email" | "whatsapp";

/** Même clé que côté serveur (`server/src/lib/gainDelivery.ts`). */
export const GAIN_DELIVERY_CONFIG_KEY = "gainDelivery";

type ConfigRow = { version: number | null; data: unknown };

async function loadLatest(client: DbClient, orgId: string): Promise<ConfigRow | null> {
  const { data, error } = await client
    .from("configs")
    .select("version, data")
    .eq("org_id", orgId)
    .eq("key", GAIN_DELIVERY_CONFIG_KEY)
    .order("version", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<ConfigRow>();
  if (error || !data) return null;
  let payload = data.data;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      payload = null;
    }
  }
  return { version: data.version, data: payload };
}

/** Durée par défaut pour utiliser un gain (e-mail comme WhatsApp). */
export const DEFAULT_GAIN_VALIDITY_DAYS = 365;

/**
 * `validityDaysCustom` : la durée a été choisie à la main par l'établissement. Sans ce marqueur,
 * la durée par défaut s'applique (les anciens réglages enregistraient 30 jours sans choix explicite).
 */
export type GainDeliverySettings = { channel: GainChannel; validityDays: number; validityDaysCustom?: boolean };

export async function loadGainDelivery(client: DbClient, orgId: string): Promise<GainDeliverySettings> {
  const row = await loadLatest(client, orgId);
  const data = (row?.data && typeof row.data === "object" ? row.data : {}) as { channel?: unknown; validityDays?: unknown; validityDaysCustom?: unknown };
  const days = Math.round(Number(data.validityDays));
  const custom = data.validityDaysCustom === true && Number.isFinite(days) && days >= 1 && days <= 365;
  return {
    channel: data.channel === "whatsapp" ? "whatsapp" : "email",
    validityDays: custom ? days : DEFAULT_GAIN_VALIDITY_DAYS,
    validityDaysCustom: custom,
  };
}

export async function saveGainDelivery(client: DbClient, orgId: string, settings: GainDeliverySettings): Promise<boolean> {
  const latest = await loadLatest(client, orgId);
  const { error } = await client.from("configs").insert({
    org_id: orgId,
    game_id: null,
    key: GAIN_DELIVERY_CONFIG_KEY,
    version: (latest?.version ?? 0) + 1,
    data: settings,
  });
  return !error;
}
