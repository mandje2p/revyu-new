/**
 * Envoi de messages WhatsApp via l'API WhatsApp Cloud (Meta).
 *
 * Un joueur qui gagne n'a jamais écrit au numéro de l'établissement : le message sort de la
 * fenêtre de 24 h et doit donc utiliser un modèle (template) approuvé par Meta.
 * Modèle attendu (catégorie « Utility », langue fr), 4 variables dans le corps :
 *   « Bravo {{1}} 🎉 Vous avez gagné {{2}} chez {{3}}. Votre QR code à présenter en caisse : {{4}} »
 *
 * Variables d'environnement : WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID,
 * WHATSAPP_TEMPLATE_NAME (défaut « nina_gain »), WHATSAPP_TEMPLATE_LANG (défaut « fr »),
 * WHATSAPP_DEFAULT_COUNTRY_CODE (défaut « 33 », pour les numéros saisis en 06…).
 */

const GRAPH_API_VERSION = "v21.0";

function env(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

export function isWhatsAppConfigured(): boolean {
  return Boolean(env("WHATSAPP_ACCESS_TOKEN") && env("WHATSAPP_PHONE_NUMBER_ID"));
}

/** Numéro au format international sans « + » (ex. « 33612345678 »), ou null s'il est inexploitable. */
export function normalizeWhatsAppNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  let digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;
  if (trimmed.startsWith("+")) {
    // déjà international
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = `${env("WHATSAPP_DEFAULT_COUNTRY_CODE") ?? "33"}${digits.slice(1)}`;
  }
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

export async function sendGainWhatsApp(input: {
  to: string;
  fullName: string | null;
  prizeLabel: string;
  businessName: string;
  voucherUrl: string;
}): Promise<{ messageId: string | null }> {
  const token = env("WHATSAPP_ACCESS_TOKEN");
  const phoneNumberId = env("WHATSAPP_PHONE_NUMBER_ID");
  if (!token || !phoneNumberId) throw new Error("WhatsApp non configuré");

  const text = (value: string) => ({ type: "text", text: value.slice(0, 1000) });
  const response = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${phoneNumberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: input.to,
      type: "template",
      template: {
        name: env("WHATSAPP_TEMPLATE_NAME") ?? "nina_gain",
        language: { code: env("WHATSAPP_TEMPLATE_LANG") ?? "fr" },
        components: [
          {
            type: "body",
            parameters: [
              text(input.fullName?.trim() || "!"),
              text(input.prizeLabel),
              text(input.businessName),
              text(input.voucherUrl),
            ],
          },
        ],
      },
    }),
  });
  const payload = (await response.json().catch(() => ({}))) as { messages?: Array<{ id?: string }>; error?: { message?: string } };
  if (!response.ok) throw new Error(payload.error?.message ?? `WhatsApp HTTP ${response.status}`);
  return { messageId: payload.messages?.[0]?.id ?? null };
}
