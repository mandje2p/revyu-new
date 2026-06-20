import {
  createAuthenticatedSupabaseClient,
  hashOtpCode,
  normalizePhoneNumber,
  readBearerToken,
  type ApiRequest,
  type ApiResponse,
  type PhoneOtpRow,
} from "./_shared/phoneVerification.js";

type VerifyPhoneOtpRequestBody = {
  code?: string | null;
  phone?: string | null;
};

/**
 * Valide le payload entrant pour la vérification d'un OTP SMS.
 *
 * @param {unknown} body Corps JSON brut reçu par l'API.
 * @returns {{ ok: true; value: { code: string; phone: string | null } } | { ok: false; error: string }} Résultat discriminé de validation.
 * @throws {never} Ne lève pas d'erreur ; renvoie une erreur métier lisible.
 * @example
 * const parsed = parseVerifyPhoneOtpBody({ code: "123456" });
 */
export function parseVerifyPhoneOtpBody(
  body: unknown,
): { ok: true; value: { code: string; phone: string | null } } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Corps JSON invalide." };
  }

  const rawBody = body as VerifyPhoneOtpRequestBody;
  const code = typeof rawBody.code === "string" ? rawBody.code.trim() : "";
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, error: "Le code OTP doit contenir 6 chiffres." };
  }

  if (rawBody.phone != null && typeof rawBody.phone !== "string") {
    return { ok: false, error: "Le numéro de téléphone est invalide." };
  }

  const normalizedPhone = rawBody.phone ? normalizePhoneNumber(rawBody.phone) : null;
  if (rawBody.phone && !normalizedPhone) {
    return { ok: false, error: "Le numéro de téléphone est invalide." };
  }

  return {
    ok: true,
    value: {
      code,
      phone: normalizedPhone,
    },
  };
}

/**
 * Point d'entrée Vercel pour vérifier un OTP SMS et marquer le profil comme vérifié.
 *
 * @param {ApiRequest} req Requête HTTP Vercel/Node.
 * @param {ApiResponse} res Réponse HTTP Vercel/Node.
 * @returns {Promise<void>} Réponse JSON écrite dans `res`.
 * @throws {Error} Les erreurs inattendues sont converties en réponse HTTP 500.
 * @example
 * await handler(req, res);
 */
export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  res.setHeader("Allow", "POST, OPTIONS");

  if (req.method === "OPTIONS") {
    res.status(204);
    res.end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const accessToken = readBearerToken(req.headers);
  if (!accessToken) {
    res.status(401).json({ error: "Authentification requise." });
    return;
  }

  const parsedBody = parseVerifyPhoneOtpBody(req.body);
  if (!parsedBody.ok) {
    res.status(400).json({ error: parsedBody.error });
    return;
  }

  try {
    const supabase = createAuthenticatedSupabaseClient(accessToken);
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(accessToken);

    if (userError || !user) {
      res.status(401).json({ error: "Session invalide ou expirée." });
      return;
    }

    const { data: pendingOtps, error: otpError } = await supabase
      .from("phone_otps")
      .select("id, phone, code_hash, attempts, max_attempts, provider_message_id, expires_at, verified_at, created_at, user_id")
      .eq("user_id", user.id)
      .is("verified_at", null)
      .order("created_at", { ascending: false })
      .limit(1);

    if (otpError) {
      res.status(500).json({ error: "Impossible de charger le code OTP." });
      return;
    }

    const latestOtp = (pendingOtps?.[0] ?? null) as PhoneOtpRow | null;
    if (!latestOtp) {
      res.status(404).json({ error: "Aucun code OTP actif n'a été trouvé." });
      return;
    }

    if (parsedBody.value.phone && parsedBody.value.phone !== latestOtp.phone) {
      res.status(400).json({ error: "Le numéro saisi ne correspond pas au dernier code envoyé." });
      return;
    }

    if (latestOtp.attempts >= latestOtp.max_attempts) {
      res.status(429).json({ error: "Le nombre maximal d'essais a été atteint. Demandez un nouveau code." });
      return;
    }

    if (new Date(latestOtp.expires_at).getTime() <= Date.now()) {
      res.status(410).json({ error: "Ce code OTP a expiré. Demandez-en un nouveau." });
      return;
    }

    const hashedCode = hashOtpCode(parsedBody.value.code);
    if (hashedCode !== latestOtp.code_hash) {
      const nextAttempts = latestOtp.attempts + 1;
      await supabase.from("phone_otps").update({ attempts: nextAttempts }).eq("id", latestOtp.id);

      if (nextAttempts >= latestOtp.max_attempts) {
        res.status(429).json({ error: "Le nombre maximal d'essais a été atteint. Demandez un nouveau code." });
        return;
      }

      res.status(400).json({ error: "Le code OTP est invalide." });
      return;
    }

    const verifiedAt = new Date().toISOString();
    const { error: verifyOtpError } = await supabase
      .from("phone_otps")
      .update({ verified_at: verifiedAt })
      .eq("user_id", user.id)
      .is("verified_at", null);

    if (verifyOtpError) {
      res.status(500).json({ error: "Impossible de valider le code OTP." });
      return;
    }

    const { error: profileUpdateError } = await supabase
      .from("profiles")
      .update({
        phone: latestOtp.phone,
        phone_verified_at: verifiedAt,
      })
      .eq("id", user.id);

    if (profileUpdateError) {
      res.status(500).json({ error: "Impossible de mettre à jour le profil vérifié." });
      return;
    }

    res.status(200).json({
      ok: true,
      phone: latestOtp.phone,
      verifiedAt,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de vérifier le code OTP.";
    const status = /Missing SUPABASE_/i.test(message) ? 500 : 502;
    res.status(status).json({ error: message });
  }
}
