import { queryOne } from "./db.js";
import { isWhatsAppConfigured } from "./whatsapp.js";

/** Canal d'envoi du gain choisi par l'établissement (config `gainDelivery`). */
export type GainChannel = "email" | "whatsapp";

export const GAIN_DELIVERY_CONFIG_KEY = "gainDelivery";

async function isProOrg(orgId: string): Promise<boolean> {
  const billing = (await queryOne("SELECT plan_name, subscription_status FROM org_billing_subscriptions WHERE org_id = ?", [orgId])) as
    | { plan_name: string | null; subscription_status: string | null }
    | null;
  return billing?.subscription_status === "active" && /\bpro\b/i.test(billing.plan_name ?? "");
}

/**
 * Canal réellement utilisé : WhatsApp uniquement pour un abonnement Pro qui l'a choisi et si l'API
 * WhatsApp est configurée ; sinon e-mail (formule Starter, essai, ou WhatsApp indisponible).
 */
export async function resolveGainChannel(orgId: string): Promise<GainChannel> {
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
  const wanted = (data as { channel?: unknown } | null)?.channel === "whatsapp" ? "whatsapp" : "email";
  if (wanted !== "whatsapp" || !isWhatsAppConfigured()) return "email";
  return (await isProOrg(orgId)) ? "whatsapp" : "email";
}
