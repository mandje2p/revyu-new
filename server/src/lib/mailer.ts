import nodemailer from "nodemailer";

/** Utilitaires partagés d'envoi d'emails (SMTP IONOS) et de construction des liens vers le front. */

function trim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t ? t : null;
}

/** Normalise une origine (« ninaapp.co », « https://ninaapp.co/ »…) en « https://ninaapp.co ». */
export function normalizeOrigin(value: unknown): string | null {
  let text = trim(value);
  if (!text) return null;
  if (!/^https?:\/\//i.test(text)) {
    text = `${/^(localhost|127\.0\.0\.1)(:|$)/i.test(text) ? "http" : "https"}://${text}`;
  }
  try {
    const url = new URL(text);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    // Un vrai domaine contient un point (ninaapp.co) ou est localhost : on écarte les valeurs
    // collées par erreur (clé secrète, hash…) qui produiraient des liens morts.
    const host = url.hostname;
    if (host !== "localhost" && host !== "127.0.0.1" && !host.includes(".")) return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** Domaine principal de l'app : utilisé dans tous les liens et QR codes envoyés par e-mail. */
export const PRIMARY_APP_ORIGIN = "https://ninaapp.co";

/** Anciens domaines (Revyu) : les liens envoyés sont réécrits vers le domaine principal. */
const isLegacyOrigin = (origin: string) => /(^|\.)revyu\.(co|com)$/i.test(new URL(origin).hostname);

function readAllowedOrigins(): string[] {
  const list = [
    PRIMARY_APP_ORIGIN,
    process.env.APP_ORIGIN,
    ...(process.env.APP_ORIGINS ?? "").split(/[\s,]+/),
    ...(process.env.CORS_ORIGINS ?? "").split(","),
    // Domaine de production fourni automatiquement par Vercel (ex. ninaapp.co).
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]
    .map(normalizeOrigin)
    .filter((o): o is string => Boolean(o));
  return [...new Set(list)];
}

/**
 * Origine utilisée dans les liens et QR codes des emails : toujours une URL absolue (https://…),
 * sinon les téléphones lancent une recherche au lieu d'ouvrir la page.
 */
export function resolveFrontendOrigin(headers: Record<string, string | string[] | undefined>): string | null {
  const allowed = readAllowedOrigins();
  const raw = headers.origin ?? headers.referer;
  const candidate = normalizeOrigin(Array.isArray(raw) ? raw[0] : raw);
  if (candidate && allowed.includes(candidate) && !isLegacyOrigin(candidate)) return candidate;
  const fallback = PRIMARY_APP_ORIGIN;
  if (candidate && isLegacyOrigin(candidate)) return fallback;
  if (candidate && fallback !== candidate) {
    console.warn(`⚠️  Origine ${candidate} non autorisée pour les liens d'email, utilisation de ${fallback}`);
  }
  return fallback;
}

export function readSmtp() {
  const port = Number.parseInt(trim(process.env.IONOS_SMTP_PORT) ?? "465", 10) || 465;
  return {
    host: trim(process.env.IONOS_SMTP_HOST) ?? "smtp.ionos.fr",
    port,
    secure: port === 465,
    user: trim(process.env.IONOS_SMTP_USER),
    pass: trim(process.env.IONOS_SMTP_PASSWORD),
    from: trim(process.env.IONOS_SMTP_FROM) ?? trim(process.env.IONOS_SMTP_USER),
  };
}

export type SmtpConfig = ReturnType<typeof readSmtp>;

export function isSmtpConfigured(smtp: SmtpConfig = readSmtp()): boolean {
  return Boolean(smtp.user && smtp.pass && smtp.from);
}

export function createMailTransport(smtp: SmtpConfig = readSmtp()) {
  return nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: { user: smtp.user ?? undefined, pass: smtp.pass ?? undefined },
  });
}

export async function sendMail(message: { to: string; subject: string; html: string; text: string }): Promise<void> {
  const smtp = readSmtp();
  if (!isSmtpConfigured(smtp)) throw new Error("Missing IONOS_SMTP_HOST/USER/PASSWORD/FROM configuration");
  const info = await createMailTransport(smtp).sendMail({ from: smtp.from ?? undefined, ...message });
  // Trace de livraison (visible dans les logs Vercel) : « accepté » ne veut dire que « pris en charge par IONOS ».
  // Si le destinataire ne reçoit rien alors qu'il figure dans `accepted`, c'est le domaine d'envoi
  // (SPF / DKIM / DMARC) ou le filtre anti-spam du destinataire qui est en cause, pas l'application.
  console.log(
    `📨 SMTP from=${smtp.from} to=${message.to} accepted=${JSON.stringify(info.accepted ?? [])} rejected=${JSON.stringify(info.rejected ?? [])} response=${info.response ?? "-"}`,
  );
  if (Array.isArray(info.rejected) && info.rejected.length > 0) {
    throw new Error(`Adresse refusée par le serveur d'envoi : ${info.rejected.join(", ")}`);
  }
}
