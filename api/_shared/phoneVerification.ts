import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export type ApiRequest = {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
};

export type ApiResponse = {
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponse;
  json(body: unknown): void;
  end(body?: string): void;
};

export type ProfilePhoneRow = {
  id: string;
  phone: string | null;
  phone_verified_at: string | null;
};

export type PhoneOtpRow = {
  id: string;
  user_id: string;
  phone: string;
  code_hash: string;
  attempts: number;
  max_attempts: number;
  provider_message_id: string | null;
  expires_at: string;
  verified_at: string | null;
  created_at: string;
};

type SmsPartnerConfig = {
  apiKey: string | null;
  sender: string;
  gamme: number;
  sandbox: boolean;
  baseUrl: string;
};

export const OTP_EXPIRY_MINUTES = 10;
export const OTP_COOLDOWN_SECONDS = 60;
export const OTP_MAX_ATTEMPTS = 5;

/**
 * Nettoie une valeur texte optionnelle lue depuis les headers/env/body.
 *
 * @param {unknown} value Valeur candidate.
 * @returns {string | null} Chaîne trimée ou `null`.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * safeTrim("  demo "); // "demo"
 */
export function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/**
 * Extrait un header `Authorization: Bearer ...` depuis la requête.
 *
 * @param {Record<string, string | string[] | undefined>} headers Ensemble de headers HTTP.
 * @returns {string | null} Access token Supabase ou `null` si absent/invalide.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * readBearerToken({ authorization: "Bearer token" }); // "token"
 */
export function readBearerToken(headers: Record<string, string | string[] | undefined>): string | null {
  const rawValue = headers.authorization;
  const value = Array.isArray(rawValue) ? rawValue[0] : rawValue;
  const trimmed = safeTrim(value);
  if (!trimmed) return null;
  const match = trimmed.match(/^Bearer\s+(.+)$/i);
  return safeTrim(match?.[1]);
}

/**
 * Normalise un numéro de téléphone en supprimant les séparateurs usuels.
 *
 * @param {string} value Numéro saisi.
 * @returns {string | null} Numéro exploitable pour SMSPartner ou `null`.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * normalizePhoneNumber("06 12 34 56 78"); // "0612345678"
 */
export function normalizePhoneNumber(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const compact = trimmed.replace(/[\s().-]+/g, "");
  const normalized = compact.startsWith("00") ? `+${compact.slice(2)}` : compact;
  if (!/^\+?\d{8,15}$/.test(normalized)) return null;
  return normalized;
}

/**
 * Masque partiellement un numéro afin de pouvoir l'afficher sans l'exposer entièrement.
 *
 * @param {string} phone Numéro déjà normalisé.
 * @returns {string} Numéro masqué.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * maskPhoneNumber("+33612345678"); // "+336•••••78"
 */
export function maskPhoneNumber(phone: string): string {
  if (phone.length <= 4) return "••••";
  return `${phone.slice(0, 4)}${"•".repeat(Math.max(2, phone.length - 6))}${phone.slice(-2)}`;
}

/**
 * Lit la configuration Supabase nécessaire aux API Vercel.
 *
 * @returns {{ url: string | null; anonKey: string | null }} URL et clé anon résolues depuis l'environnement.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const { url, anonKey } = readSupabaseConfig();
 */
export function readSupabaseConfig(): { url: string | null; anonKey: string | null } {
  return {
    url: safeTrim(process.env.SUPABASE_URL) ?? safeTrim(process.env.VITE_SUPABASE_URL),
    anonKey: safeTrim(process.env.SUPABASE_ANON_KEY) ?? safeTrim(process.env.VITE_SUPABASE_ANON_KEY),
  };
}

function parseBooleanFlag(value: string | null): boolean {
  if (!value) return false;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

/**
 * Lit la configuration SMSPartner depuis les variables d'environnement.
 *
 * @returns {{ apiKey: string | null; sender: string; gamme: number; sandbox: boolean; baseUrl: string }} Paramètres normalisés d'envoi.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const sms = readSmsPartnerConfig();
 */
export function readSmsPartnerConfig(): SmsPartnerConfig {
  const gammeValue = Number.parseInt(safeTrim(process.env.SMSPARTNER_GAMME) ?? "1", 10);
  return {
    apiKey: safeTrim(process.env.SMSPARTNER_API_KEY),
    sender: safeTrim(process.env.SMSPARTNER_SENDER) ?? "REVYU",
    gamme: Number.isFinite(gammeValue) ? gammeValue : 1,
    sandbox: parseBooleanFlag(safeTrim(process.env.SMSPARTNER_SANDBOX)),
    baseUrl: (safeTrim(process.env.SMSPARTNER_BASE_URL) ?? "https://api.smspartner.fr/v1").replace(/\/+$/, ""),
  };
}

/**
 * Crée un client Supabase backend contextualisé avec le token du compte connecté.
 *
 * @param {string} accessToken JWT de session Supabase du compte courant.
 * @returns {import("@supabase/supabase-js").SupabaseClient} Client Supabase prêt à exécuter des requêtes RLS.
 * @throws {Error} Si la configuration Supabase serveur est absente.
 * @example
 * const supabase = createAuthenticatedSupabaseClient(token);
 */
export function createAuthenticatedSupabaseClient(accessToken: string) {
  const { url, anonKey } = readSupabaseConfig();
  if (!url) {
    throw new Error("Missing SUPABASE_URL (or VITE_SUPABASE_URL)");
  }
  if (!anonKey) {
    throw new Error("Missing SUPABASE_ANON_KEY (or VITE_SUPABASE_ANON_KEY)");
  }

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

/**
 * Génère un OTP numérique à 6 chiffres.
 *
 * @returns {string} Code OTP zéro-padé.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const code = generateOtpCode(); // "482193"
 */
export function generateOtpCode(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/**
 * Hache un OTP pour éviter de stocker le code en clair en base.
 *
 * @param {string} code OTP à hacher.
 * @returns {string} Empreinte SHA-256 hexadécimale.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const hash = hashOtpCode("123456");
 */
export function hashOtpCode(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}

/**
 * Construit le message SMS transactionnel envoyé à l'utilisateur.
 *
 * @param {string} code OTP généré côté backend.
 * @returns {string} Message SMS prêt à être transmis à SMSPartner.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * buildOtpSmsMessage("123456");
 */
export function buildOtpSmsMessage(code: string): string {
  return `Revyu : votre code de verification est ${code}. Il expire dans ${OTP_EXPIRY_MINUTES} min.`;
}

/**
 * Envoie un OTP via l'API SMSPartner.
 *
 * @param {string} phone Numéro du destinataire.
 * @param {string} code OTP généré.
 * @returns {Promise<{ messageId: string | null }>} Identifiant éventuel renvoyé par le provider.
 * @throws {Error} Si la configuration SMSPartner est absente ou si l'appel provider échoue.
 * @example
 * await sendOtpViaSmsPartner("+33612345678", "123456");
 */
export async function sendOtpViaSmsPartner(phone: string, code: string): Promise<{ messageId: string | null }> {
  const config = readSmsPartnerConfig();
  if (!config.apiKey) {
    throw new Error("Missing SMSPARTNER_API_KEY");
  }

  const response = await fetch(`${config.baseUrl}/send`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      apiKey: config.apiKey,
      phoneNumbers: phone,
      sender: config.sender,
      gamme: config.gamme,
      message: buildOtpSmsMessage(code),
      sandbox: config.sandbox ? 1 : undefined,
      _format: "json",
    }),
  });

  const responseText = await response.text();
  let payload: Record<string, unknown> | null = null;
  try {
    payload = responseText ? (JSON.parse(responseText) as Record<string, unknown>) : null;
  } catch {}

  if (!response.ok) {
    const providerError =
      safeTrim(payload?.error) ??
      safeTrim(payload?.message) ??
      safeTrim(payload?.response) ??
      "SMSPartner request failed";
    throw new Error(providerError);
  }

  return {
    messageId: safeTrim(payload?.message_id) ?? safeTrim(payload?.messageId),
  };
}
