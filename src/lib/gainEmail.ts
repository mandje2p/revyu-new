/**
 * Valeurs attendues pour construire l'email de remise d'un gain.
 */
export type GainEmailTemplateInput = {
  fullName: string | null;
  prizeLabel: string;
  businessName: string | null;
  gameName?: string | null;
  redeemUrl: string;
  qrDataUrl: string;
};

function safeTrim(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function readHeaderValue(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const trimmed = safeTrim(item);
      if (trimmed) return trimmed;
    }
    return null;
  }

  return safeTrim(value);
}

/**
 * Normalise une origine HTTP(S) et rejette les schémas non sûrs.
 *
 * @param {unknown} value Valeur candidate issue d'un header, d'une variable d'environnement ou d'un body JSON.
 * @returns {string | null} Origine normalisée sans slash final, sinon `null`.
 * @throws {never} Ne lève pas d'erreur ; retourne `null` si l'URL est invalide.
 * @example
 * sanitizeAppOrigin("https://revyu.fr/app/");
 * // => "https://revyu.fr"
 */
export function sanitizeAppOrigin(value: unknown): string | null {
  const trimmed = safeTrim(value);
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/**
 * Parse une liste d'origines d'application configurées et supprime les doublons.
 *
 * @param {unknown} value Valeur brute d'une variable d'environnement (`APP_ORIGINS`).
 * @returns {string[]} Origines HTTP(S) normalisées prêtes à être utilisées dans une allowlist.
 * @throws {never} Ne lève pas d'erreur ; ignore les entrées invalides.
 * @example
 * parseConfiguredAppOrigins("https://app.revyu.fr https://preview.revyu.fr");
 */
export function parseConfiguredAppOrigins(value: unknown): string[] {
  if (typeof value !== "string") return [];

  return value
    .split(/[,\s]+/)
    .map((entry) => sanitizeAppOrigin(entry))
    .filter((entry): entry is string => Boolean(entry))
    .filter((entry, index, list) => list.indexOf(entry) === index);
}

/**
 * Reconstitue l'origine publique de l'application à partir des headers proxy Vercel.
 *
 * @param {Record<string, string | string[] | undefined>} headers Headers HTTP entrants côté Node/Vercel.
 * @param {string | null | undefined} fallbackOrigin Origine de secours fournie par configuration.
 * @param {string[] | undefined} allowedOrigins Origines explicitement autorisées pour éviter les hosts non approuvés.
 * @returns {string | null} Origine publique utilisable pour générer les liens de redemption.
 * @throws {never} Ne lève pas d'erreur ; retourne `null` si aucune origine valide n'est disponible.
 * @example
 * const origin = resolveAppOriginFromHeaders({ host: "localhost:5173" }, "https://app.revyu.fr");
 */
export function resolveAppOriginFromHeaders(
  headers: Record<string, string | string[] | undefined>,
  fallbackOrigin?: string | null,
  allowedOrigins?: string[],
): string | null {
  const explicitFallback = sanitizeAppOrigin(fallbackOrigin);
  const normalizedAllowedOrigins = Array.isArray(allowedOrigins)
    ? allowedOrigins
        .map((origin) => sanitizeAppOrigin(origin))
        .filter((origin): origin is string => Boolean(origin))
        .filter((origin, index, list) => list.indexOf(origin) === index)
    : [];

  const pickOrigin = (candidate: string | null): string | null => {
    if (!candidate) return null;
    if (normalizedAllowedOrigins.length === 0) return candidate;
    return normalizedAllowedOrigins.includes(candidate) ? candidate : null;
  };

  const forwardedHost = readHeaderValue(headers["x-forwarded-host"]) ?? readHeaderValue(headers.host);
  const forwardedProto =
    readHeaderValue(headers["x-forwarded-proto"]) ??
    (forwardedHost?.startsWith("localhost") || forwardedHost?.startsWith("127.0.0.1") ? "http" : "https");

  if (forwardedHost) {
    const reconstructed = sanitizeAppOrigin(`${forwardedProto}://${forwardedHost}`);
    const allowedReconstructed = pickOrigin(reconstructed);
    if (allowedReconstructed) return allowedReconstructed;
  }

  const originHeader = sanitizeAppOrigin(readHeaderValue(headers.origin));
  const allowedOriginHeader = pickOrigin(originHeader);
  if (allowedOriginHeader) return allowedOriginHeader;

  const refererHeader = readHeaderValue(headers.referer);
  if (refererHeader) {
    const refererOrigin = sanitizeAppOrigin(refererHeader);
    const allowedRefererOrigin = pickOrigin(refererOrigin);
    if (allowedRefererOrigin) return allowedRefererOrigin;
  }

  const allowedFallback = pickOrigin(explicitFallback);
  if (allowedFallback) return allowedFallback;

  return normalizedAllowedOrigins[0] ?? explicitFallback;
}

/**
 * Génère le HTML transactionnel envoyé au joueur pour récupérer son lot.
 *
 * @param {GainEmailTemplateInput} input Données du lot, du lien de redemption et du QR code.
 * @returns {string} Markup HTML prêt à être transmis au transport SMTP.
 * @throws {never} Ne lève pas d'erreur ; échappe les champs dynamiques potentiellement dangereux.
 * @example
 * const html = buildGainEmailHtml({
 *   fullName: "Alice",
 *   prizeLabel: "Café offert",
 *   redeemUrl: "https://app.revyu.fr/redeem?token=abc",
 *   qrDataUrl: "data:image/png;base64,AAA",
 * });
 */
export function buildGainEmailHtml(input: GainEmailTemplateInput): string {
  const safeName = escapeHtml(input.fullName?.trim() ? input.fullName : "Bonjour");
  const safePrize = escapeHtml(input.prizeLabel);
  const safeBusinessName = escapeHtml(input.businessName?.trim() ? input.businessName : "Votre commerce");
  const safeGameName = escapeHtml(input.gameName?.trim() ? input.gameName : "Roue de la fortune");
  const safeUrl = escapeHtml(input.redeemUrl);
  const safeQrDataUrl = escapeHtml(input.qrDataUrl);

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${safeGameName}</title>
  </head>
  <body style="font-family: Inter, Arial, sans-serif; background:#0b0b0d; margin:0; padding:24px; color:#f5f5f5;">
    <div style="max-width:620px; margin:0 auto; background:linear-gradient(180deg,#141418 0%,#0f0f12 100%); border-radius:28px; padding:32px; border:1px solid rgba(255,255,255,0.08); box-shadow:0 22px 60px rgba(0,0,0,0.35);">
      <div style="display:inline-block; padding:8px 14px; border-radius:999px; background:rgba(255,196,79,0.14); color:#ffc44f; font-size:12px; font-weight:700; letter-spacing:0.04em; text-transform:uppercase;">
        ${safeGameName}
      </div>
      <h1 style="margin:18px 0 8px; font-size:28px; line-height:1.2; color:#ffffff;">${safeName}, votre QR code est prêt</h1>
      <p style="margin:0 0 6px; color:#d1d5db; font-size:14px;">Commerce : <strong style="color:#ffffff;">${safeBusinessName}</strong></p>
      <p style="margin:0 0 22px; color:#d1d5db; font-size:14px;">Gain remporté : <strong style="color:#ffc44f;">${safePrize}</strong></p>
      <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:24px; padding:24px; text-align:center;">
        <img src="${safeQrDataUrl}" alt="QR code de remise" style="width:240px; height:240px; border-radius:18px; background:#ffffff; padding:12px; display:block; margin:0 auto 18px;" />
        <p style="margin:0 0 10px; color:#f9fafb; font-size:15px; font-weight:600;">Présentez ce QR code en caisse pour récupérer votre gain.</p>
        <p style="margin:0; color:#9ca3af; font-size:13px;">Le QR code est valable une seule fois.</p>
      </div>
      <div style="margin-top:24px; text-align:center;">
        <a
          href="${safeUrl}"
          style="display:inline-block; padding:14px 24px; border-radius:999px; background:#ffc44f; color:#111827; font-size:14px; font-weight:700; text-decoration:none;"
        >
          Ouvrir mon QR code
        </a>
      </div>
      <div style="margin-top:24px; padding:18px 20px; border-radius:20px; background:rgba(255,196,79,0.08); border:1px solid rgba(255,196,79,0.18);">
        <p style="margin:0 0 8px; color:#f9fafb; font-size:14px; font-weight:600;">Lien de secours</p>
        <p style="margin:0 0 12px; color:#d1d5db; font-size:13px;">Si l'image ne s'affiche pas, utilisez ce lien direct :</p>
        <p style="margin:0; font-size:13px; word-break:break-all;"><a href="${safeUrl}" style="color:#8ab4ff; text-decoration:none;">${safeUrl}</a></p>
      </div>
    </div>
  </body>
</html>`;
}

/**
 * Génère une version texte du message transactionnel pour les clients mail sans HTML.
 *
 * @param {GainEmailTemplateInput} input Données du lot, du lien de redemption et du QR code.
 * @returns {string} Corps texte lisible du message SMTP.
 * @throws {never} Ne lève pas d'erreur.
 * @example
 * const text = buildGainEmailText({
 *   fullName: "Alice",
 *   prizeLabel: "Café offert",
 *   redeemUrl: "https://app.revyu.fr/redeem?token=abc",
 *   qrDataUrl: "data:image/png;base64,AAA",
 * });
 */
export function buildGainEmailText(input: GainEmailTemplateInput): string {
  const safeName = input.fullName?.trim() ? input.fullName.trim() : "Bonjour";
  const businessName = input.businessName?.trim() ? input.businessName.trim() : "Votre commerce";
  const gameName = input.gameName?.trim() ? input.gameName.trim() : "Roue de la fortune";

  return [
    `${gameName}`,
    "",
    `${safeName}, votre QR code est prêt.`,
    `Commerce : ${businessName}`,
    `Gain remporté : ${input.prizeLabel}`,
    "",
    "Ouvrez votre QR code :",
    input.redeemUrl,
    "",
    "Présentez ce lien ou le QR code reçu pour récupérer votre gain :",
    input.redeemUrl,
    "",
    "QR code embarqué dans la version HTML du message.",
  ].join("\n");
}
