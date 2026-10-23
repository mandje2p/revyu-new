/**
 * Gabarit commun des e-mails Nina, aligné sur l'interface : fond crème, bandeau bordeaux
 * avec le logo, carte arrondie, titre Caprasimo (repli Georgia) et bouton pilule.
 * Styles en ligne et tableaux pour rester compatible avec les clients mail.
 */

export const EMAIL_COLORS = {
  bg: "#F3E7D7",
  card: "#FBF4EB",
  field: "#F3E7D7",
  sand: "#EBD9C2",
  bordeaux: "#7B1F1F",
  tint: "#F6E4DF",
  ink: "#201e1d",
  muted: "#6B5F55",
} as const;

const FONT_BODY = "Figtree, 'Helvetica Neue', Helvetica, Arial, sans-serif";
const FONT_TITLE = "Caprasimo, Georgia, 'Times New Roman', serif";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Origine (https://domaine) d'une URL absolue, pour charger le logo depuis l'app. */
export function originOf(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

export type NinaEmailInput = {
  /** Titre de l'onglet et texte d'aperçu dans la boîte de réception. */
  title: string;
  preheader?: string;
  /** Petit libellé bordeaux au-dessus du titre. */
  eyebrow?: string;
  heading: string;
  /** Contenu HTML (déjà échappé) placé sous le titre. */
  bodyHtml: string;
  /** Origine de l'app, pour afficher le logo. */
  origin?: string | null;
  footerNote?: string;
  /** Mise en page resserrée (e-mail de gain) : tout l'essentiel tient sur un écran de téléphone. */
  compact?: boolean;
};

/** Bouton pilule bordeaux. */
export function emailButton(label: string, href: string): string {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:0 auto;">
  <tr>
    <td style="border-radius:999px; background:${EMAIL_COLORS.bordeaux};">
      <a href="${escapeHtml(href)}" style="display:inline-block; padding:15px 30px; border-radius:999px; font-family:${FONT_BODY}; font-size:15px; font-weight:700; color:${EMAIL_COLORS.card}; text-decoration:none;">${escapeHtml(label)}</a>
    </td>
  </tr>
</table>`;
}

/** Encart arrondi (fond crème foncé). */
export function emailPanel(innerHtml: string, background: string = EMAIL_COLORS.field): string {
  return `<div style="background:${background}; border-radius:20px; padding:18px 20px;">${innerHtml}</div>`;
}

export function renderNinaEmail(input: NinaEmailInput): string {
  const compact = input.compact === true;
  const logoHeight = compact ? 28 : 44;
  const logo = input.origin
    ? `<img src="${escapeHtml(input.origin)}/icons/ninalogo-png.png" alt="Nina" height="${logoHeight}" style="display:block; height:${logoHeight}px; width:auto; border:0;" />`
    : `<span style="font-family:${FONT_TITLE}; font-size:28px; color:${EMAIL_COLORS.card};">Nina</span>`;

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <!-- Charte Nina : toujours en clair, même quand la messagerie est en mode sombre. -->
    <meta name="color-scheme" content="light only" />
    <meta name="supported-color-schemes" content="light only" />
    <style>
      :root { color-scheme: light only; supported-color-schemes: light only; }
      body, .nina-bg { background-color: ${EMAIL_COLORS.bg} !important; }
      @media (prefers-color-scheme: dark) {
        body, .nina-bg { background-color: ${EMAIL_COLORS.bg} !important; color: ${EMAIL_COLORS.ink} !important; }
        .nina-card { background-color: ${EMAIL_COLORS.card} !important; }
        .nina-header { background-color: ${EMAIL_COLORS.bordeaux} !important; }
        .nina-ink { color: ${EMAIL_COLORS.ink} !important; }
      }
      /* Outlook (applis et web) en mode sombre */
      [data-ogsc] .nina-bg, [data-ogsb] .nina-bg { background-color: ${EMAIL_COLORS.bg} !important; }
      [data-ogsc] .nina-card, [data-ogsb] .nina-card { background-color: ${EMAIL_COLORS.card} !important; }
      [data-ogsc] .nina-header, [data-ogsb] .nina-header { background-color: ${EMAIL_COLORS.bordeaux} !important; }
      [data-ogsc] .nina-ink { color: ${EMAIL_COLORS.ink} !important; }
    </style>
    <title>${escapeHtml(input.title)}</title>
    <link href="https://fonts.googleapis.com/css2?family=Caprasimo&family=Figtree:wght@400;600;700&display=swap" rel="stylesheet" />
  </head>
  <body class="nina-bg" style="margin:0; padding:0; background:${EMAIL_COLORS.bg}; font-family:${FONT_BODY}; color:${EMAIL_COLORS.ink};">
    ${input.preheader ? `<div style="display:none; max-height:0; overflow:hidden; opacity:0;">${escapeHtml(input.preheader)}</div>` : ""}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="nina-bg" bgcolor="${EMAIL_COLORS.bg}" style="background:${EMAIL_COLORS.bg};">
      <tr>
        <td align="center" style="padding:${compact ? "12px 8px" : "28px 14px"};">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;">
            <tr>
              <td class="nina-header" bgcolor="${EMAIL_COLORS.bordeaux}" style="background:${EMAIL_COLORS.bordeaux}; border-radius:${compact ? "22px 22px" : "28px 28px"} 0 0; padding:${compact ? "12px 18px" : "22px 28px"};">${logo}</td>
            </tr>
            <tr>
              <td class="nina-card" bgcolor="${EMAIL_COLORS.card}" style="background:${EMAIL_COLORS.card}; border-radius:0 0 ${compact ? "22px 22px; padding:16px 16px 20px" : "28px 28px; padding:30px 28px 32px"};">
                ${input.eyebrow ? `<div style="font-size:13px; font-weight:700; color:${EMAIL_COLORS.bordeaux}; margin:0 0 6px;">${escapeHtml(input.eyebrow)}</div>` : ""}
                <h1 class="nina-ink" style="margin:0 0 ${compact ? 12 : 14}px; font-family:${FONT_TITLE}; font-weight:400; font-size:${compact ? 24 : 30}px; line-height:1.15; color:${EMAIL_COLORS.ink};">${escapeHtml(input.heading)}</h1>
                ${input.bodyHtml}
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:18px 10px 0; font-size:12px; line-height:1.5; color:${EMAIL_COLORS.muted};">
                ${input.footerNote ? `${escapeHtml(input.footerNote)}<br />` : ""}Nina · Plus d'avis, plus de clients fidèles, en un scan.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export const emailText = {
  paragraph: (html: string) =>
    `<p style="margin:0 0 20px; font-size:15px; line-height:1.6; color:${EMAIL_COLORS.muted};">${html}</p>`,
  small: (html: string) => `<p style="margin:0; font-size:13px; line-height:1.55; color:${EMAIL_COLORS.muted};">${html}</p>`,
  link: (href: string) =>
    `<a href="${escapeHtml(href)}" style="color:${EMAIL_COLORS.bordeaux}; font-weight:700; word-break:break-all;">${escapeHtml(href)}</a>`,
};
