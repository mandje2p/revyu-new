/**
 * Client minimal de l'API WhatsApp de Sendwo (https://bot.sendwo.com).
 *
 * Serveur uniquement : la clé est lue dans `process.env` à chaque appel et n'est
 * jamais journalisée ni renvoyée au client.
 *
 *   SENDWO_API_KEY            clé API (console Sendwo → Developer)
 *   SENDWO_BASE_URL           défaut https://bot.sendwo.com
 *   SENDWO_PHONE_NUMBER_ID    identifiant du numéro WhatsApp (phone_number_id)
 *   SENDWO_DEFAULT_COUNTRY_CODE  indicatif ajouté aux numéros nationaux « 0… » (défaut 33)
 */

const DEFAULT_BASE_URL = "https://bot.sendwo.com";
const DEFAULT_COUNTRY_CODE = "33";
// Sendwo relaie l'envoi à Meta avant de répondre : l'appel dépasse souvent 10 s.
const REQUEST_TIMEOUT_MS = 25_000;

/**
 * Préfixe des paramètres de variables du template dans la requête Sendwo. Chaque variable
 * s'envoie sous `templateVariable-<nom en minuscules>-<position>`, la position étant son rang
 * dans le texte du template (constaté sur l'endpoint généré par la console pour un template
 * système : `templateVariable-system-coupon-code-2=…`). Si le texte commence par `#User-Name#`
 * (rempli par Sendwo depuis la fiche contact), c'est lui la position 1 : voir `firstPosition`.
 */
export const TEMPLATE_VARIABLE_PARAM_PREFIX = "templateVariable-";

export type SendTemplateMessageInput = {
  /** Numéro du destinataire, tel que saisi (06…, +33 6…, 0033…, 33612…). */
  to: string;
  /** Identifiant numérique Sendwo du template (colonne ID de la liste des templates). */
  templateId: string | number;
  /**
   * Valeurs des variables `#!nom!#` du template, dans l'ordre où elles apparaissent dans le
   * texte (ex. `[{ name: "gain", value: "Un café" }]`).
   */
  params?: SendTemplateVariable[];
  /** Rang de la première variable de `params` dans le template (défaut 1 ; 2 si le texte commence par `#User-Name#`). */
  firstPosition?: number;
};

export type SendTemplateVariable = { name: string; value: string };

export type SendTemplateMessageResult =
  | { ok: true; messageId: string | null; status: "sent"; message: string }
  | { ok: false; code: SendwoErrorCode; error: string; httpStatus?: number };

export type SendwoErrorCode =
  | "not_configured"
  | "invalid_phone"
  | "invalid_template"
  | "rejected"
  | "http_error"
  | "network_error"
  | "timeout"
  | "bad_response";

export class InvalidPhoneError extends Error {
  constructor(message = "Numéro de téléphone invalide.") {
    super(message);
    this.name = "InvalidPhoneError";
  }
}

/**
 * Normalise un numéro au format international attendu par Sendwo : chiffres
 * uniquement, indicatif pays inclus, sans « + » ni « 0 » initial.
 *
 *   "06 12 34 56 78"      → "33612345678"
 *   "+33 (0)6 12 34 56 78" → "33612345678"
 *   "0033612345678"        → "33612345678"
 *   "+971 50 123 4567"     → "971501234567"
 *
 * Un numéro qui commence par « 0 » (format national) reçoit l'indicatif par défaut.
 * Un numéro sans « + », « 00 » ni « 0 » initial est considéré déjà international.
 *
 * @throws {InvalidPhoneError} si le résultat ne fait pas 8 à 15 chiffres (E.164).
 */
export function normalizePhoneNumber(raw: string, defaultCountryCode: string = readDefaultCountryCode()): string {
  const cleaned = String(raw ?? "")
    .trim()
    .replace(/\(0\)/g, "") // « +33 (0)6 … » : le 0 entre parenthèses n'est pas composé à l'international
    .replace(/[\s().\-/]/g, "");
  if (!cleaned) throw new InvalidPhoneError("Numéro de téléphone manquant.");
  if (!/^\+?\d+$/.test(cleaned)) throw new InvalidPhoneError();

  let digits = cleaned.replace(/^\+/, "");
  if (cleaned.startsWith("+")) {
    // déjà international
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = `${defaultCountryCode}${digits.replace(/^0+/, "")}`;
  }

  if (digits.startsWith("0") || digits.length < 8 || digits.length > 15) throw new InvalidPhoneError();
  return digits;
}

function readDefaultCountryCode(): string {
  const value = (process.env.SENDWO_DEFAULT_COUNTRY_CODE ?? "").replace(/\D/g, "");
  return value || DEFAULT_COUNTRY_CODE;
}

function readConfig(): { apiKey: string; phoneNumberId: string; baseUrl: string } | null {
  const apiKey = process.env.SENDWO_API_KEY?.trim();
  const phoneNumberId = process.env.SENDWO_PHONE_NUMBER_ID?.trim();
  if (!apiKey || !phoneNumberId) return null;
  const baseUrl = (process.env.SENDWO_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, "");
  return { apiKey, phoneNumberId, baseUrl };
}

/** `true` quand la clé et l'identifiant du numéro sont présents (sans rien envoyer). */
export function isSendwoConfigured(): boolean {
  return readConfig() !== null;
}

/**
 * Envoie un message WhatsApp basé sur un template approuvé
 * (`POST /api/v1/whatsapp/send/template`, corps `application/x-www-form-urlencoded`).
 *
 * Ne lève jamais : renvoie `{ ok: false, code, error }` avec un message sûr à afficher
 * (jamais la clé ni le corps de la requête).
 */
export async function sendTemplateMessage(input: SendTemplateMessageInput): Promise<SendTemplateMessageResult> {
  const config = readConfig();
  if (!config) {
    return { ok: false, code: "not_configured", error: "L'envoi WhatsApp n'est pas configuré sur le serveur." };
  }

  const templateId = String(input.templateId ?? "").trim();
  if (!/^\d+$/.test(templateId)) {
    return { ok: false, code: "invalid_template", error: "Identifiant de template invalide." };
  }

  let phone: string;
  try {
    phone = normalizePhoneNumber(input.to);
  } catch (error) {
    return { ok: false, code: "invalid_phone", error: error instanceof Error ? error.message : "Numéro de téléphone invalide." };
  }

  const body = new URLSearchParams({
    apiToken: config.apiKey,
    phone_number_id: config.phoneNumberId,
    template_id: templateId,
    phone_number: phone,
  });
  const firstPosition = input.firstPosition ?? 1;
  (input.params ?? []).forEach(({ name, value }, index) => {
    body.set(`${TEMPLATE_VARIABLE_PARAM_PREFIX}${name.toLowerCase()}-${firstPosition + index}`, String(value));
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${config.baseUrl}/api/v1/whatsapp/send/template`, {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: controller.signal,
    });

    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    const data = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
    const message = typeof data.message === "string" ? data.message : "";

    if (!response.ok) {
      return { ok: false, code: "http_error", httpStatus: response.status, error: message || `Sendwo a répondu HTTP ${response.status}.` };
    }
    if (payload === null) {
      return { ok: false, code: "bad_response", error: "Réponse illisible de Sendwo." };
    }
    // Sendwo répond `status: "1"` (succès) ou `"0"` (refus) ; certains endpoints renvoient un booléen.
    const success = data.status === "1" || data.status === 1 || data.status === true;
    if (!success) {
      return { ok: false, code: "rejected", error: message || "Sendwo a refusé le message." };
    }
    const messageId = typeof data.wa_message_id === "string" && data.wa_message_id ? data.wa_message_id : null;
    return { ok: true, messageId, status: "sent", message: message || "Message sent successfully." };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      // Le message a pu partir malgré tout : on le dit, pour éviter un renvoi en double.
      return {
        ok: false,
        code: "timeout",
        error: "Sendwo n'a pas répondu à temps. Le message est peut-être déjà parti : vérifiez avant de renvoyer.",
      };
    }
    return { ok: false, code: "network_error", error: "Impossible de joindre Sendwo." };
  } finally {
    clearTimeout(timer);
  }
}
