/**
 * Template HTML de l'email de confirmation de changement d'adresse e-mail.
 *
 * Réutilise la charte graphique de l'email "Gain remporté" (fond sombre `#0b0b0d`,
 * carte dégradée, accent ambré `#ffc44f`, bouton CTA arrondi, lien de secours).
 *
 * Variables Supabase supportées :
 * - `{{ .ConfirmationURL }}` : lien à cliquer pour valider le changement
 * - `{{ .Email }}`          : nouvelle adresse e-mail saisie par l'utilisateur
 * - `{{ .SiteURL }}`        : URL de base de l'application
 *
 * @param {object} input                Données injectées dans le template.
 * @param {string} input.confirmationUrl Lien de confirmation (équivalent `{{ .ConfirmationURL }}`).
 * @param {string} input.newEmail        Adresse e-mail cible (équivalent `{{ .Email }}`).
 * @param {string} [input.appName]       Nom du produit (défaut : "Revyu").
 * @returns {string} HTML complet, prêt à coller dans Supabase (Email Templates → Change Email Address).
 * @throws {never} Ne lève pas d'erreur ; toutes les entrées sont assainies via `escapeHtml`.
 * @example
 * buildVerifyEmailHtml({
 *   confirmationUrl: "https://app.revyu.co/#email_confirmed=true",
 *   newEmail: "alice@nouveau.fr",
 * });
 */
export function buildVerifyEmailHtml(input: {
  confirmationUrl: string;
  newEmail: string;
  appName?: string | null;
}): string {
  const safeNewEmail = escapeHtml(input.newEmail.trim() || "votre nouvelle adresse");
  const safeUrl = escapeHtml(input.confirmationUrl.trim());
  const safeAppName = escapeHtml((input.appName ?? "Revyu").trim() || "Revyu");

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Confirmez votre nouvelle adresse e-mail — ${safeAppName}</title>
  </head>
  <body style="font-family: Inter, Arial, sans-serif; background:#0b0b0d; margin:0; padding:24px; color:#f5f5f5;">
    <div style="max-width:620px; margin:0 auto; background:linear-gradient(180deg,#141418 0%,#0f0f12 100%); border-radius:28px; padding:32px; border:1px solid rgba(255,255,255,0.08); box-shadow:0 22px 60px rgba(0,0,0,0.35);">
      <div style="display:inline-block; padding:8px 14px; border-radius:999px; background:rgba(255,196,79,0.14); color:#ffc44f; font-size:12px; font-weight:700; letter-spacing:0.04em; text-transform:uppercase;">
        Confirmation e-mail
      </div>
      <h1 style="margin:18px 0 8px; font-size:28px; line-height:1.2; color:#ffffff;">Confirmez votre nouvelle adresse</h1>
      <p style="margin:0 0 6px; color:#d1d5db; font-size:14px;">Bonjour,</p>
      <p style="margin:0 0 22px; color:#d1d5db; font-size:14px;">
        Vous avez demandé le changement de votre adresse e-mail vers
        <strong style="color:#ffc44f;">${safeNewEmail}</strong>.
        Cliquez sur le bouton ci-dessous pour valider ce changement.
      </p>
      <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:24px; padding:24px; text-align:center;">
        <p style="margin:0 0 18px; color:#f9fafb; font-size:15px; font-weight:600;">Le lien de confirmation est valable 24 heures.</p>
        <a
          href="${safeUrl}"
          style="display:inline-block; padding:14px 28px; border-radius:999px; background:#ffc44f; color:#111827; font-size:14px; font-weight:700; text-decoration:none;"
        >
          Confirmer mon adresse e-mail
        </a>
        <p style="margin:18px 0 0; color:#9ca3af; font-size:13px;">Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre adresse actuelle restera inchangée.</p>
      </div>
      <div style="margin-top:24px; padding:18px 20px; border-radius:20px; background:rgba(255,196,79,0.08); border:1px solid rgba(255,196,79,0.18);">
        <p style="margin:0 0 8px; color:#f9fafb; font-size:14px; font-weight:600;">Lien de secours</p>
        <p style="margin:0 0 12px; color:#d1d5db; font-size:13px;">Si le bouton ne s'affiche pas correctement, utilisez ce lien direct :</p>
        <p style="margin:0; font-size:13px; word-break:break-all;"><a href="${safeUrl}" style="color:#8ab4ff; text-decoration:none;">${safeUrl}</a></p>
      </div>
      <p style="margin:24px 0 0; color:#6b7280; font-size:12px; text-align:center;">
        Cet e-mail a été envoyé par ${safeAppName}. Pour votre sécurité, ne transférez jamais ce lien à un tiers.
      </p>
    </div>
  </body>
</html>`;
}

/**
 * Version texte brut du template de confirmation d'e-mail (fallback pour clients mail sans HTML).
 *
 * @param {object} input                Données injectées dans le template.
 * @param {string} input.confirmationUrl Lien de confirmation.
 * @param {string} input.newEmail        Adresse e-mail cible.
 * @param {string} [input.appName]       Nom du produit (défaut : "Revyu").
 * @returns {string} Texte brut prêt à coller dans Supabase.
 * @example
 * buildVerifyEmailText({
 *   confirmationUrl: "https://app.revyu.co/#email_confirmed=true",
 *   newEmail: "alice@nouveau.fr",
 * });
 */
export function buildVerifyEmailText(input: {
  confirmationUrl: string;
  newEmail: string;
  appName?: string | null;
}): string {
  const appName = (input.appName ?? "Revyu").trim() || "Revyu";
  const newEmail = input.newEmail.trim() || "votre nouvelle adresse";

  return [
    `${appName} — Confirmation de votre nouvelle adresse e-mail`,
    "",
    "Bonjour,",
    "",
    `Vous avez demandé le changement de votre adresse e-mail vers ${newEmail}.`,
    "Cliquez sur le lien ci-dessous pour valider ce changement (valable 24 heures) :",
    input.confirmationUrl,
    "",
    "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre adresse actuelle restera inchangée.",
    "",
    `— L'équipe ${appName}`,
  ].join("\n");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
