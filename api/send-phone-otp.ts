import {
  OTP_COOLDOWN_SECONDS,
  OTP_EXPIRY_MINUTES,
  OTP_MAX_ATTEMPTS,
  createAuthenticatedSupabaseClient,
  generateOtpCode,
  hashOtpCode,
  maskPhoneNumber,
  normalizePhoneNumber,
  readBearerToken,
  type ApiRequest,
  type ApiResponse,
  type PhoneOtpRow,
  type ProfilePhoneRow,
  sendOtpViaSmsPartner,
} from "./_shared/phoneVerification.js";

type SendPhoneOtpRequestBody = {
  phone?: string | null;
};

/**
 * Valide le payload entrant pour l'envoi d'un OTP SMS.
 *
 * @param {unknown} body Corps JSON brut reçu par l'API.
 * @returns {{ ok: true; value: { phone: string | null } } | { ok: false; error: string }} Résultat discriminé de validation.
 * @throws {never} Ne lève pas d'erreur ; renvoie une erreur métier lisible.
 * @example
 * const parsed = parseSendPhoneOtpBody({ phone: "+33612345678" });
 */
export function parseSendPhoneOtpBody(
  body: unknown,
): { ok: true; value: { phone: string | null } } | { ok: false; error: string } {
  if (body === undefined || body === null) {
    return { ok: true, value: { phone: null } };
  }

  if (typeof body !== "object") {
    return { ok: false, error: "Corps JSON invalide." };
  }

  const rawBody = body as SendPhoneOtpRequestBody;
  if (rawBody.phone == null) {
    return { ok: true, value: { phone: null } };
  }

  if (typeof rawBody.phone !== "string") {
    return { ok: false, error: "Le numéro de téléphone est invalide." };
  }

  const normalizedPhone = normalizePhoneNumber(rawBody.phone);
  if (!normalizedPhone) {
    return { ok: false, error: "Le numéro de téléphone est invalide." };
  }

  return {
    ok: true,
    value: {
      phone: normalizedPhone,
    },
  };
}

/**
 * Point d'entrée Vercel pour créer et envoyer un OTP SMS au compte authentifié.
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

  const parsedBody = parseSendPhoneOtpBody(req.body);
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

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, phone, phone_verified_at")
      .eq("id", user.id)
      .maybeSingle<ProfilePhoneRow>();

    if (profileError) {
      res.status(500).json({ error: "Impossible de charger le profil." });
      return;
    }

    const normalizedPhone = parsedBody.value.phone ?? normalizePhoneNumber(profile?.phone ?? "") ?? null;
    if (!normalizedPhone) {
      res.status(400).json({ error: "Ajoutez un numéro de téléphone avant de demander un code SMS." });
      return;
    }

    if (profile?.phone_verified_at && normalizedPhone === profile.phone) {
      res.status(409).json({ error: "Ce numéro de téléphone est déjà vérifié." });
      return;
    }

    const { data: recentOtps, error: recentOtpError } = await supabase
      .from("phone_otps")
      .select("id, phone, code_hash, attempts, max_attempts, provider_message_id, expires_at, verified_at, created_at, user_id")
      .eq("user_id", user.id)
      .is("verified_at", null)
      .order("created_at", { ascending: false })
      .limit(1);

    if (recentOtpError) {
      res.status(500).json({ error: "Impossible de vérifier les codes OTP existants." });
      return;
    }

    const latestOtp = (recentOtps?.[0] ?? null) as PhoneOtpRow | null;
    if (latestOtp && latestOtp.phone === normalizedPhone) {
      const elapsedSeconds = Math.floor((Date.now() - new Date(latestOtp.created_at).getTime()) / 1000);
      if (elapsedSeconds < OTP_COOLDOWN_SECONDS) {
        res.status(429).json({
          error: `Veuillez patienter ${OTP_COOLDOWN_SECONDS - elapsedSeconds} seconde(s) avant de renvoyer un code.`,
        });
        return;
      }
    }

    const { error: profileUpsertError } = await supabase.from("profiles").upsert({
      id: user.id,
      phone: normalizedPhone,
      phone_verified_at: null,
    });

    if (profileUpsertError) {
      res.status(500).json({ error: "Impossible de mettre à jour le téléphone du profil." });
      return;
    }

    const code = generateOtpCode();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60_000).toISOString();
    const { data: insertedOtp, error: insertError } = await supabase
      .from("phone_otps")
      .insert({
        user_id: user.id,
        phone: normalizedPhone,
        code_hash: hashOtpCode(code),
        attempts: 0,
        max_attempts: OTP_MAX_ATTEMPTS,
        expires_at: expiresAt,
      })
      .select("id, phone, code_hash, attempts, max_attempts, provider_message_id, expires_at, verified_at, created_at, user_id")
      .single<PhoneOtpRow>();

    if (insertError || !insertedOtp) {
      res.status(500).json({ error: "Impossible de créer le code OTP." });
      return;
    }

    try {
      const providerResult = await sendOtpViaSmsPartner(normalizedPhone, code);
      if (providerResult.messageId) {
        await supabase.from("phone_otps").update({ provider_message_id: providerResult.messageId }).eq("id", insertedOtp.id);
      }
    } catch (error) {
      await supabase.from("phone_otps").delete().eq("id", insertedOtp.id);
      throw error;
    }

    res.status(200).json({
      ok: true,
      phone: normalizedPhone,
      maskedPhone: maskPhoneNumber(normalizedPhone),
      expiresAt,
      cooldownSeconds: OTP_COOLDOWN_SECONDS,
      requestId: insertedOtp.id,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible d'envoyer le code OTP.";
    const status = /Missing SMSPARTNER_API_KEY|Missing SUPABASE_/i.test(message) ? 500 : 502;
    res.status(status).json({ error: message });
  }
}
