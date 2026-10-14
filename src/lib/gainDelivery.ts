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

export async function loadGainChannel(client: DbClient, orgId: string): Promise<GainChannel> {
  const row = await loadLatest(client, orgId);
  return (row?.data as { channel?: unknown } | null)?.channel === "whatsapp" ? "whatsapp" : "email";
}

export async function saveGainChannel(client: DbClient, orgId: string, channel: GainChannel): Promise<boolean> {
  const latest = await loadLatest(client, orgId);
  const { error } = await client.from("configs").insert({
    org_id: orgId,
    game_id: null,
    key: GAIN_DELIVERY_CONFIG_KEY,
    version: (latest?.version ?? 0) + 1,
    data: { channel },
  });
  return !error;
}
