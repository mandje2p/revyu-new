import { API_BASE_URL, getStoredToken } from "./apiClient";

/** Clés des templates WhatsApp exposés par le backend (voir `server/src/routes/whatsapp.ts`). */
export type WhatsAppTemplateKey = "gain_reminder";

export type WhatsAppConfig = {
  /** `false` tant que la clé Sendwo, le numéro ou l'identifiant du template manquent côté serveur. */
  configured: boolean;
  templates: Array<{ key: WhatsAppTemplateKey; label: string }>;
};

export type WhatsAppSendResult = { ok: true; messageId: string | null; status: "sent" };

/** Erreur renvoyée par l'API : `code` permet à l'interface d'adapter son message. */
export class WhatsAppApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number,
  ) {
    super(message);
    this.name = "WhatsAppApiError";
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  let payload: { error?: string; code?: string } | null = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    throw new WhatsAppApiError(payload?.error || `Erreur ${response.status}`, payload?.code || "http_error", response.status);
  }
  return payload as T;
}

/** Indique si l'envoi WhatsApp est disponible et quels templates peuvent être utilisés. */
export function fetchWhatsAppConfig(): Promise<WhatsAppConfig> {
  return request<WhatsAppConfig>("/api/whatsapp/config");
}

/**
 * Envoie le rappel de gain à un contact.
 *
 * @param playerId Contact (table `players`) ayant donné son consentement WhatsApp.
 * @param dateLimite Date limite de remise du gain, au format `YYYY-MM-DD`.
 * @throws {WhatsAppApiError} Refus du serveur (consentement manquant, pas de gain, Sendwo indisponible…).
 */
export function sendGainReminder(playerId: string, dateLimite: string): Promise<WhatsAppSendResult> {
  return request<WhatsAppSendResult>("/api/whatsapp/send", {
    method: "POST",
    body: JSON.stringify({ playerId, template: "gain_reminder" satisfies WhatsAppTemplateKey, params: { date_limite: dateLimite } }),
  });
}
