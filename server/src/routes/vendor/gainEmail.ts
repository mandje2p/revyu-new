import { EMAIL_COLORS, emailButton, emailPanel, emailText, originOf, renderNinaEmail } from "../../emails/layout.js";

export type GainEmailTemplateInput = {
  fullName: string | null;
  prizeLabel: string;
  businessName: string | null;
  gameName?: string | null;
  redeemUrl: string;
  qrDataUrl: string;
  /** Nombre de jours pour utiliser le gain (réglage « Envoi du gain », 365 par défaut). */
  validityDays?: number | null;
};

function validityLabel(days: number | null | undefined): string {
  const value = Number.isFinite(days) && (days as number) > 0 ? Math.round(days as number) : 365;
  return `À utiliser sous ${value} jour${value > 1 ? "s" : ""}`;
}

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

export function buildGainEmailHtml(input: GainEmailTemplateInput): string {
  const safePrize = escapeHtml(input.prizeLabel);
  const safeBusinessName = escapeHtml(input.businessName?.trim() ? input.businessName : "Votre commerce");
  const gameName = input.gameName?.trim() ? input.gameName.trim() : "Roue de la fortune";
  const safeQrSrc = escapeHtml(input.qrDataUrl);

  const prizeBlock = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px;">
    <tr>
      <td style="background:${EMAIL_COLORS.bordeaux}; border-radius:22px; padding:20px 22px;">
        <div style="font-size:13px; font-weight:700; color:${EMAIL_COLORS.tint};">Votre gain chez ${safeBusinessName}</div>
        <div style="margin-top:4px; font-family:Caprasimo, Georgia, serif; font-size:28px; line-height:1.15; color:${EMAIL_COLORS.card};">${safePrize}</div>
      </td>
    </tr>
  </table>`;

  const qrBlock = emailPanel(
    // Tableau centré (align="center") : Apple Mail / Outlook ignorent souvent margin:auto sur une image.
    `<div style="text-align:center;">
      <table role="presentation" align="center" cellspacing="0" cellpadding="0" border="0" style="margin:0 auto 14px;">
        <tr>
          <td align="center" style="background:#ffffff; border-radius:18px; padding:10px;">
            <img src="${safeQrSrc}" alt="QR code de remise" width="220" height="220" style="display:block; width:220px; height:220px; border:0;" />
          </td>
        </tr>
      </table>
      <div style="font-size:15px; font-weight:700; color:${EMAIL_COLORS.ink};">Présentez ce QR code en caisse</div>
      <div style="margin-top:4px; font-size:13px; color:${EMAIL_COLORS.muted};">${validityLabel(input.validityDays)}, une seule fois.</div>
    </div>`,
  );

  return renderNinaEmail({
    title: `${gameName} · ${input.prizeLabel}`,
    preheader: `Votre gain : ${input.prizeLabel}. Présentez votre QR code en caisse.`,
    eyebrow: gameName,
    heading: `${input.fullName?.trim() ? input.fullName.trim() : "Bravo"}, vous avez gagné !`,
    origin: originOf(input.redeemUrl),
    footerNote: `Vous recevez cet e-mail suite à votre participation chez ${input.businessName?.trim() || "votre commerce"}.`,
    bodyHtml: [
      emailText.paragraph("Merci d'avoir joué ! Voici votre bon à présenter en caisse."),
      prizeBlock,
      qrBlock,
      `<div style="margin:24px 0 20px;">${emailButton("Ouvrir mon QR code", input.redeemUrl)}</div>`,
      emailText.small(`L'image ne s'affiche pas ? Ouvrez ce lien : ${emailText.link(input.redeemUrl)}`),
    ].join(""),
  });
}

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
    `${validityLabel(input.validityDays)}, une seule fois.`,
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
