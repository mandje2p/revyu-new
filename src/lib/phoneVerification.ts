export type SendPhoneOtpResult = {
  ok: boolean;
  phone: string;
  maskedPhone: string;
  expiresAt: string;
  cooldownSeconds: number;
  requestId: string | null;
};

export type VerifyPhoneOtpResult = {
  ok: boolean;
  phone: string;
  verifiedAt: string;
};

type PhoneVerificationErrorPayload = {
  error?: string;
};

/**
 * Normalise un numéro de téléphone pour l'envoi OTP.
 *
 * Le helper supprime les espaces/caractères décoratifs, convertit un préfixe `00`
 * en `+` et valide un format international ou national simple.
 *
 * @param {string} value Saisie brute fournie par l'utilisateur.
 * @returns {string | null} Numéro normalisé, ou `null` si le format n'est pas exploitable.
 * @throws {never} Ne lève pas d'erreur ; retourne `null` si la valeur est invalide.
 * @example
 * normalizePhoneNumber("06 12 34 56 78"); // "0612345678"
 */
export function normalizePhoneNumber(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const compact = trimmed.replace(/[\s().-]+/g, "");
  const normalized = compact.startsWith("00") ? `+${compact.slice(2)}` : compact;

  if (!/^\+?\d{8,15}$/.test(normalized)) {
    return null;
  }

  return normalized;
}

/**
 * Masque partiellement un numéro de téléphone pour l'interface.
 *
 * @param {string} phone Numéro déjà normalisé.
 * @returns {string} Version masquée conservant uniquement le début et la fin.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * maskPhoneNumber("+33612345678"); // "+336•••••78"
 */
export function maskPhoneNumber(phone: string): string {
  if (phone.length <= 4) return "••••";
  return `${phone.slice(0, 4)}${"•".repeat(Math.max(2, phone.length - 6))}${phone.slice(-2)}`;
}

async function parseError(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as PhoneVerificationErrorPayload;
    if (typeof payload.error === "string" && payload.error.trim()) {
      return payload.error.trim();
    }
  } catch {
    // Réponse non JSON : on garde le message générique ci-dessous.
  }

  return "Une erreur est survenue pendant la vérification du téléphone.";
}

async function postPhoneVerification<T>(path: string, accessToken: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return (await response.json()) as T;
}

/**
 * Appelle l'API backend chargée d'envoyer un OTP SMS pour le compte connecté.
 *
 * @param {string} accessToken Jeton d'accès la base MySQL de la session courante.
 * @param {{ phone: string }} payload Corps envoyé à l'API.
 * @param {string} payload.phone Numéro à vérifier.
 * @returns {Promise<SendPhoneOtpResult>} Métadonnées du code OTP créé côté backend.
 * @throws {Error} Si l'API rejette la requête ou si le réseau échoue.
 * @example
 * await sendPhoneOtp(session.access_token, { phone: "+33612345678" });
 */
export async function sendPhoneOtp(accessToken: string, payload: { phone: string }): Promise<SendPhoneOtpResult> {
  return postPhoneVerification<SendPhoneOtpResult>("/api/send-phone-otp", accessToken, payload);
}

/**
 * Appelle l'API backend chargée de valider un OTP SMS pour le compte connecté.
 *
 * @param {string} accessToken Jeton d'accès la base MySQL de la session courante.
 * @param {{ code: string; phone?: string }} payload Corps envoyé à l'API.
 * @param {string} payload.code Code OTP saisi par l'utilisateur.
 * @param {string} [payload.phone] Numéro associé au code en cours de vérification.
 * @returns {Promise<VerifyPhoneOtpResult>} Horodatage et numéro validés côté backend.
 * @throws {Error} Si le code est invalide/expiré ou si le backend échoue.
 * @example
 * await verifyPhoneOtp(session.access_token, { code: "123456" });
 */
export async function verifyPhoneOtp(
  accessToken: string,
  payload: { code: string; phone?: string },
): Promise<VerifyPhoneOtpResult> {
  return postPhoneVerification<VerifyPhoneOtpResult>("/api/verify-phone-otp", accessToken, payload);
}
