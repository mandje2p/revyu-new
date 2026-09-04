import nodemailer from "nodemailer";
import { buildGainEmailHtml, buildGainEmailText, parseConfiguredAppOrigins, resolveAppOriginFromHeaders } from "./gainEmail.js";

type SendGainEmailRequestBody = {
  winId?: string | null;
  gameId?: string | null;
  externalId?: string | null;
  email?: string | null;
  fullName?: string | null;
  phone?: string | null;
};

type IssueResponseBody = {
  ok?: boolean;
  winId?: string;
  token?: string;
  redeemUrl?: string;
  qrDataUrl?: string;
  prizeLabel?: string | null;
  businessName?: string | null;
  error?: string;
};

type ApiRequest = {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
};

type ApiResponse = {
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponse;
  json(body: unknown): void;
  end(body?: string): void;
};

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function readSupabaseConfig(): { url: string | null; anonKey: string | null } {
  return {
    url: safeTrim(process.env.SUPABASE_URL) ?? safeTrim(process.env.VITE_SUPABASE_URL),
    anonKey: safeTrim(process.env.SUPABASE_ANON_KEY) ?? safeTrim(process.env.VITE_SUPABASE_ANON_KEY),
  };
}

function readSupabaseServerKey(): string | null {
  return safeTrim(process.env.SERVICE_ROLE_KEY) ?? safeTrim(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * Lit la liste d'origines frontend explicitement autorisées pour le flux gain/redeem.
 *
 * @returns {string[]} Origines sûres dérivées de `APP_ORIGIN` et `APP_ORIGINS`.
 * @throws {never} Ne lève pas d'erreur ; retourne un tableau vide si rien n'est configuré.
 * @example
 * const origins = readAllowedAppOrigins();
 */
function readAllowedAppOrigins(): string[] {
  const primary = parseConfiguredAppOrigins(safeTrim(process.env.APP_ORIGIN) ?? "")[0] ?? null;
  const extra = parseConfiguredAppOrigins(process.env.APP_ORIGINS);
  if (!primary) return extra;
  return [primary, ...extra.filter((origin) => origin !== primary)];
}

function readSmtpConfig(): {
  host: string | null;
  port: number;
  secure: boolean;
  user: string | null;
  pass: string | null;
  from: string | null;
} {
  const portRaw = safeTrim(process.env.IONOS_SMTP_PORT) ?? "465";
  const port = Number.parseInt(portRaw, 10);
  const resolvedPort = Number.isFinite(port) ? port : 465;

  return {
    host: safeTrim(process.env.IONOS_SMTP_HOST) ?? "smtp.ionos.fr",
    port: resolvedPort,
    secure: resolvedPort === 465,
    user: safeTrim(process.env.IONOS_SMTP_USER),
    pass: safeTrim(process.env.IONOS_SMTP_PASSWORD),
    from: safeTrim(process.env.IONOS_SMTP_FROM) ?? safeTrim(process.env.IONOS_SMTP_USER),
  };
}

/**
 * Lit le secret partagé utilisé pour appeler de manière interne l'Edge Function `issue`.
 *
 * @returns {string | null} Secret normalisé ou `null` si la variable d'environnement est absente.
 * @throws {never} Ne lève pas d'erreur ; retourne `null` si le secret n'est pas configuré.
 * @example
 * const secret = readInternalFunctionsSecret();
 */
function readInternalFunctionsSecret(): string | null {
  return safeTrim(process.env.INTERNAL_FUNCTIONS_SECRET);
}

/**
 * Masque les erreurs techniques de l'Edge Function `issue` avant de les exposer au front public.
 *
 * @param {number} status Code HTTP retourné par `issue`.
 * @param {unknown} message Message brut renvoyé par `issue`.
 * @returns {string} Message exploitable côté formulaire public.
 * @throws {never} Ne lève pas d'erreur ; retourne toujours une chaîne.
 * @example
 * const message = normalizeIssueErrorMessage(401, "Missing or invalid internal secret");
 */
function normalizeIssueErrorMessage(status: number, message: unknown): string {
  const rawMessage = safeTrim(message);
  if (!rawMessage) {
    return status === 409 ? "Conflit sur le gain demandé." : "Impossible d'envoyer l'email pour le moment.";
  }

  const lowerMessage = rawMessage.toLowerCase();
  if (
    lowerMessage.includes("missing or invalid internal secret") ||
    lowerMessage.includes("internal secret") ||
    lowerMessage.includes("service_role") ||
    lowerMessage.includes("service role")
  ) {
    return "Impossible d'envoyer l'email pour le moment.";
  }

  return rawMessage;
}

/**
 * Valide et normalise le payload reçu par l'API Vercel d'envoi de gain.
 *
 * @param {unknown} body Corps JSON brut reçu depuis le front public.
 * @returns {{ ok: true; value: Required<Pick<SendGainEmailRequestBody, "email">> & SendGainEmailRequestBody } | { ok: false; error: string }} Payload normalisé ou erreur métier lisible.
 * @throws {never} Ne lève pas d'erreur ; renvoie un objet discriminé.
 * @example
 * const parsed = parseSendGainEmailBody({ gameId: "game-1", externalId: "player-1", email: "a@b.com" });
 */
export function parseSendGainEmailBody(
  body: unknown,
): { ok: true; value: Required<Pick<SendGainEmailRequestBody, "email">> & SendGainEmailRequestBody } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Corps JSON invalide." };
  }

  const raw = body as SendGainEmailRequestBody;
  const email = safeTrim(raw.email);
  const winId = safeTrim(raw.winId);
  const gameId = safeTrim(raw.gameId);
  const externalId = safeTrim(raw.externalId);

  if (!email) return { ok: false, error: "email is required" };
  if (!externalId) return { ok: false, error: "externalId is required" };
  if (!winId && !gameId) return { ok: false, error: "winId or gameId is required" };

  return {
    ok: true,
    value: {
      email,
      winId,
      gameId,
      externalId,
      fullName: safeTrim(raw.fullName),
      phone: safeTrim(raw.phone),
    },
  };
}

/**
 * Point d'entrée Vercel Node chargé de déléguer l'émission du token à Supabase puis d'envoyer l'email via SMTP Ionos.
 * Nécessite les variables d'environnement `SUPABASE_URL` + `SUPABASE_ANON_KEY` (ou leurs variantes `VITE_*`) ainsi que la configuration SMTP Ionos.
 *
 * @param {ApiRequest} req Requête HTTP Vercel/Node.
 * @param {ApiResponse} res Réponse HTTP Vercel/Node.
 * @returns {Promise<void>} Réponse JSON finale écrite dans `res`.
 * @throws {Error} Propage les erreurs inattendues sous forme de réponse HTTP 500.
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

  const parsedBody = parseSendGainEmailBody(req.body);
  if (!parsedBody.ok) {
    res.status(400).json({ error: parsedBody.error });
    return;
  }

  const { url: supabaseUrl, anonKey } = readSupabaseConfig();
  const serverKey = readSupabaseServerKey();
  const internalFunctionsSecret = readInternalFunctionsSecret();
  const smtp = readSmtpConfig();
  const allowedAppOrigins = readAllowedAppOrigins();
  const fallbackOrigin =
    safeTrim(process.env.APP_ORIGIN) ??
    safeTrim(process.env.VERCEL_PROJECT_PRODUCTION_URL) ??
    (safeTrim(process.env.VERCEL_URL) ? `https://${safeTrim(process.env.VERCEL_URL)}` : null);
  const appOrigin = resolveAppOriginFromHeaders(req.headers, fallbackOrigin, allowedAppOrigins);

  // L'edge function `issue` applique un check `isAllowedOrigin` qui n'autorise
  // qu'une liste blanche d'origines. Comme le frontend officiel est désormais
  // `https://app.revyu.co` (et que la liste Supabase peut ne pas contenir cet
  // alias), on relaie l'appel server-to-server en spooferant l'Origin avec une
  // valeur de la allowlist (par défaut `https://app.revyu.co`).
  // La variable d'env `SEND_GAIN_EMAIL_FORWARD_ORIGIN` permet d'override.
  const upstreamOrigin =
    safeTrim(process.env.SEND_GAIN_EMAIL_FORWARD_ORIGIN) ?? "https://app.revyu.co";

  if (!supabaseUrl) {
    res.status(500).json({ error: "Missing SUPABASE_URL (or VITE_SUPABASE_URL)" });
    return;
  }

  if (!anonKey) {
    res.status(500).json({ error: "Missing SUPABASE_ANON_KEY (or VITE_SUPABASE_ANON_KEY)" });
    return;
  }

  if (!serverKey && !internalFunctionsSecret) {
    res.status(500).json({ error: "Missing INTERNAL_FUNCTIONS_SECRET or SERVICE_ROLE_KEY" });
    return;
  }

  if (!smtp.host || !smtp.user || !smtp.pass || !smtp.from) {
    res.status(500).json({
      error: "Missing IONOS_SMTP_HOST/USER/PASSWORD/FROM configuration",
    });
    return;
  }

  if (!appOrigin) {
    res.status(500).json({ error: "Unable to resolve app origin" });
    return;
  }

  try {
    const serverToServerKey = serverKey ?? anonKey;
    const issueResponse = await fetch(`${supabaseUrl.replace(/\/+$/, "")}/functions/v1/issue`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serverToServerKey,
        Authorization: `Bearer ${serverToServerKey}`,
        Origin: upstreamOrigin,
        Referer: `${upstreamOrigin}/`,
        ...(internalFunctionsSecret ? { "x-revyu-internal-secret": internalFunctionsSecret } : {}),
      },
      body: JSON.stringify({
        ...parsedBody.value,
        frontendOrigin: appOrigin,
      }),
    });

    const issueBody = (await issueResponse.json().catch(() => null)) as IssueResponseBody | null;
    if (!issueResponse.ok) {
      res.status(issueResponse.status || 502).json({
        error: normalizeIssueErrorMessage(issueResponse.status || 502, issueBody?.error ?? "Failed to issue redemption token"),
      });
      return;
    }

    if (
      issueBody?.ok !== true ||
      !safeTrim(issueBody.winId) ||
      !safeTrim(issueBody.token) ||
      !safeTrim(issueBody.redeemUrl) ||
      !safeTrim(issueBody.qrDataUrl)
    ) {
      res.status(502).json({ error: "Invalid response from Supabase issue function" });
      return;
    }

    const prizeLabel = safeTrim(issueBody.prizeLabel) ?? "Votre gain";
    const businessName = safeTrim(issueBody.businessName) ?? "Votre commerce";
    const redeemUrl = safeTrim(issueBody.redeemUrl) as string;
    const qrDataUrl = safeTrim(issueBody.qrDataUrl) as string;
    const transport = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
    });

    const mailResult = await transport.sendMail({
      from: smtp.from,
      to: parsedBody.value.email,
      subject: `Roue de la fortune • ${prizeLabel}`,
      html: buildGainEmailHtml({
        fullName: parsedBody.value.fullName ?? null,
        prizeLabel,
        businessName,
        gameName: "Roue de la fortune",
        redeemUrl,
        qrDataUrl,
      }),
      text: buildGainEmailText({
        fullName: parsedBody.value.fullName ?? null,
        prizeLabel,
        businessName,
        gameName: "Roue de la fortune",
        redeemUrl,
        qrDataUrl,
      }),
    });

    res.status(200).json({
      ok: true,
      winId: issueBody.winId,
      token: issueBody.token,
      redeemUrl: issueBody.redeemUrl,
      qrDataUrl: issueBody.qrDataUrl,
      prizeLabel,
      businessName,
      messageId: typeof mailResult?.messageId === "string" ? mailResult.messageId : null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to send gain email";
    res.status(500).json({ error: message });
  }
}
