/**
 * Template HTML de l'email de réinitialisation de mot de passe.
 *
 * Réutilise exactement la charte graphique de l'email "Gain remporté" et "Confirmation e-mail" :
 * fond sombre `#0b0b0d`, carte dégradée `#141418 → #0f0f12`, accent ambré `#ffc44f`,
 * bouton CTA arrondi et bloc "Lien de secours".
 *
 * Variables Supabase supportées :
 * - `{{ .ConfirmationURL }}` : lien à cliquer pour définir le nouveau mot de passe
 * - `{{ .Email }}`          : adresse e-mail du compte
 * - `{{ .SiteURL }}`        : URL de base de l'application
 *
 * @param {object} input                Données injectées dans le template.
 * @param {string} input.resetUrl        Lien de réinitialisation (équivalent `{{ .ConfirmationURL }}`).
 * @param {string} input.email           Adresse e-mail du compte (équivalent `{{ .Email }}`).
 * @param {string} [input.appName]       Nom du produit (défaut : "Revyu").
 * @returns {string} HTML complet prêt à coller dans Supabase (Email Templates → Reset Password).
 * @throws {never} Ne lève pas d'erreur ; toutes les entrées sont assainies via `escapeHtml`.
 * @example
 * buildResetPasswordHtml({
 *   resetUrl: "https://app.revyu.co/auth/reset?token=abc",
 *   email: "alice@revyu.fr",
 * });
 */
export function buildResetPasswordHtml(input: {
  resetUrl: string;
  email: string;
  appName?: string | null;
}): string {
  const safeEmail = escapeHtml(input.email.trim() || "votre compte");
  const safeUrl = escapeHtml(input.resetUrl.trim());
  const safeAppName = escapeHtml((input.appName ?? "Revyu").trim() || "Revyu");

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Réinitialisation de votre mot de passe — ${safeAppName}</title>
  </head>
  <body style="font-family: Inter, Arial, sans-serif; background:#0b0b0d; margin:0; padding:24px; color:#f5f5f5;">
    <div style="max-width:620px; margin:0 auto; background:linear-gradient(180deg,#141418 0%,#0f0f12 100%); border-radius:28px; padding:32px; border:1px solid rgba(255,255,255,0.08); box-shadow:0 22px 60px rgba(0,0,0,0.35);">
      <div style="display:inline-block; padding:8px 14px; border-radius:999px; background:rgba(255,196,79,0.14); color:#ffc44f; font-size:12px; font-weight:700; letter-spacing:0.04em; text-transform:uppercase;">
        Réinitialisation
      </div>
      <h1 style="margin:18px 0 8px; font-size:28px; line-height:1.2; color:#ffffff;">Réinitialisez votre mot de passe</h1>
      <p style="margin:0 0 6px; color:#d1d5db; font-size:14px;">Bonjour,</p>
      <p style="margin:0 0 22px; color:#d1d5db; font-size:14px;">
        Une demande de réinitialisation de mot de passe a été reçue pour le compte
        <strong style="color:#ffc44f;">${safeEmail}</strong>.
        Cliquez sur le bouton ci-dessous pour définir un nouveau mot de passe.
      </p>
      <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); border-radius:24px; padding:24px; text-align:center;">
        <p style="margin:0 0 18px; color:#f9fafb; font-size:15px; font-weight:600;">Le lien est valable 1 heure.</p>
        <a
          href="${safeUrl}"
          style="display:inline-block; padding:14px 28px; border-radius:999px; background:#ffc44f; color:#111827; font-size:14px; font-weight:700; text-decoration:none;"
        >
          Définir un nouveau mot de passe
        </a>
        <p style="margin:18px 0 0; color:#9ca3af; font-size:13px;">Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe restera inchangé.</p>
      </div>
      <div style="margin-top:24px; padding:18px 20px; border-radius:20px; background:rgba(255,196,79,0.08); border:1px solid rgba(255,196,79,0.18);">
        <p style="margin:0 0 8px; color:#f9fafb; font-size:14px; font-weight:600;">Lien de secours</p>
        <p style="margin:0 0 12px; color:#d1d5db; font-size:13px;">Si le bouton ne s'affiche pas correctement, utilisez ce lien direct :</p>
        <p style="margin:0; font-size:13px; word-break:break-all;"><a href="${safeUrl}" style="color:#8ab4ff; text-decoration:none;">${safeUrl}</a></p>
      </div>
      <div style="margin-top:24px; padding:18px 20px; border-radius:20px; background:rgba(220,38,38,0.08); border:1px solid rgba(220,38,38,0.22);">
        <p style="margin:0 0 6px; color:#fecaca; font-size:13px; font-weight:600;">Conseil de sécurité</p>
        <p style="margin:0; color:#d1d5db; font-size:12px; line-height:1.55;">
          Choisissez un mot de passe d'au moins 8 caractères, avec majuscule, minuscule et chiffre.
          ${safeAppName} ne vous demandera jamais votre mot de passe par e-mail ou par téléphone.
        </p>
      </div>
      <p style="margin:24px 0 0; color:#6b7280; font-size:12px; text-align:center;">
        Cet e-mail a été envoyé par ${safeAppName}. Pour votre sécurité, ne transférez jamais ce lien à un tiers.
      </p>
    </div>
  </body>
</html>`;
}

/**
 * Version texte brut du template de réinitialisation de mot de passe (fallback clients mail sans HTML).
 *
 * @param {object} input                Données injectées dans le template.
 * @param {string} input.resetUrl        Lien de réinitialisation.
 * @param {string} input.email           Adresse e-mail du compte.
 * @param {string} [input.appName]       Nom du produit (défaut : "Revyu").
 * @returns {string} Texte brut prêt à coller dans Supabase.
 * @example
 * buildResetPasswordText({
 *   resetUrl: "https://app.revyu.co/auth/reset?token=abc",
 *   email: "alice@revyu.fr",
 * });
 */
export function buildResetPasswordText(input: {
  resetUrl: string;
  email: string;
  appName?: string | null;
}): string {
  const appName = (input.appName ?? "Revyu").trim() || "Revyu";
  const email = input.email.trim() || "votre compte";

  return [
    `${appName} — Réinitialisation de votre mot de passe`,
    "",
    "Bonjour,",
    "",
    `Une demande de réinitialisation de mot de passe a été reçue pour le compte ${email}.`,
    "Cliquez sur le lien ci-dessous pour définir un nouveau mot de passe (valable 1 heure) :",
    input.resetUrl,
    "",
    "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe restera inchangé.",
    "",
    `Conseil de sécurité : choisissez un mot de passe d'au moins 8 caractères, avec majuscule, minuscule et chiffre.`,
    `${appName} ne vous demandera jamais votre mot de passe par e-mail ou par téléphone.`,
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
