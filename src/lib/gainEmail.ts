/**
 * Valeurs attendues pour construire l'email de remise d'un gain.
 */
export type GainEmailTemplateInput = {
  fullName: string | null;
  prizeLabel: string;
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
 * Reconstitue l'origine publique de l'application à partir des headers proxy Vercel.
 *
 * @param {Record<string, string | string[] | undefined>} headers Headers HTTP entrants côté Node/Vercel.
 * @param {string | null | undefined} fallbackOrigin Origine de secours fournie par configuration.
 * @returns {string | null} Origine publique utilisable pour générer les liens de redemption.
 * @throws {never} Ne lève pas d'erreur ; retourne `null` si aucune origine valide n'est disponible.
 * @example
 * const origin = resolveAppOriginFromHeaders({ host: "localhost:5173" }, "https://app.revyu.fr");
 */
export function resolveAppOriginFromHeaders(
  headers: Record<string, string | string[] | undefined>,
  fallbackOrigin?: string | null,
): string | null {
  const explicitFallback = sanitizeAppOrigin(fallbackOrigin);

  const forwardedHost = readHeaderValue(headers["x-forwarded-host"]) ?? readHeaderValue(headers.host);
  const forwardedProto =
    readHeaderValue(headers["x-forwarded-proto"]) ??
    (forwardedHost?.startsWith("localhost") || forwardedHost?.startsWith("127.0.0.1") ? "http" : "https");

  if (forwardedHost) {
    const reconstructed = sanitizeAppOrigin(`${forwardedProto}://${forwardedHost}`);
    if (reconstructed) return reconstructed;
  }

  const originHeader = sanitizeAppOrigin(readHeaderValue(headers.origin));
  if (originHeader) return originHeader;

  const refererHeader = readHeaderValue(headers.referer);
  if (refererHeader) {
    const refererOrigin = sanitizeAppOrigin(refererHeader);
    if (refererOrigin) return refererOrigin;
  }

  return explicitFallback;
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
  const safeUrl = escapeHtml(input.redeemUrl);
  const safeQrDataUrl = escapeHtml(input.qrDataUrl);

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Votre gain</title>
  </head>
  <body style="font-family: Inter, Arial, sans-serif; background:#f6f6fb; margin:0; padding:24px;">
    <div style="max-width:520px; margin:0 auto; background:#ffffff; border-radius:16px; padding:24px; border:1px solid #e7e7ef;">
      <h1 style="margin:0 0 8px; font-size:20px; color:#111827;">${safeName}, voici votre gain</h1>
      <p style="margin:0 0 16px; color:#374151; font-size:14px;">Gain : <strong>${safePrize}</strong></p>
      <p style="margin:0 0 16px; color:#374151; font-size:14px;">Présentez ce QR code en caisse pour le remettre. Il reste valable une seule fois.</p>
      <div style="text-align:center; margin:18px 0;">
        <img src="${safeQrDataUrl}" alt="QR code de remise" style="width:240px; height:240px; border-radius:12px; border:1px solid #e7e7ef;" />
      </div>
      <p style="margin:0 0 8px; color:#6b7280; font-size:12px;">Si l'image ne s'affiche pas, utilisez ce lien :</p>
      <p style="margin:0; font-size:12px;"><a href="${safeUrl}" style="color:#2563eb;">${safeUrl}</a></p>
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

  return [
    `${safeName}, voici votre gain : ${input.prizeLabel}`,
    "",
    "Présentez ce lien ou le QR code reçu pour récupérer votre lot :",
    input.redeemUrl,
    "",
    "QR code embarqué dans la version HTML du message.",
  ].join("\n");
}
