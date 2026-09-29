/** Emails d'authentification (confirmation d'adresse, réinitialisation du mot de passe). */

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type AuthEmailInput = {
  badge: string;
  title: string;
  intro: string;
  buttonLabel: string;
  url: string;
  note: string;
};

function buildAuthEmail(input: AuthEmailInput): { html: string; text: string } {
  const url = escapeHtml(input.url);
  const html = `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(input.title)}</title>
  </head>
  <body style="margin:0; padding:24px; background:#F4E7D7; font-family:Inter, Arial, sans-serif; color:#000000;">
    <div style="max-width:560px; margin:0 auto; background:#FDF1E5; border:2px solid #791F1D; border-radius:20px; padding:28px;">
      <div style="display:inline-block; padding:6px 12px; border-radius:999px; background:#F4E7D7; color:#791F1D; font-size:12px; font-weight:700; letter-spacing:0.06em; text-transform:uppercase;">${escapeHtml(input.badge)}</div>
      <h1 style="margin:16px 0 8px; font-size:24px; line-height:1.25; color:#791F1D;">${escapeHtml(input.title)}</h1>
      <p style="margin:0 0 22px; font-size:15px; line-height:1.5;">${escapeHtml(input.intro)}</p>
      <p style="margin:0 0 22px; text-align:center;">
        <a href="${url}" style="display:inline-block; padding:14px 26px; border-radius:14px; background:#791F1D; color:#FFFFFF; font-size:15px; font-weight:700; text-decoration:none;">${escapeHtml(input.buttonLabel)}</a>
      </p>
      <p style="margin:0 0 8px; font-size:13px;">${escapeHtml(input.note)}</p>
      <p style="margin:0; font-size:12px; word-break:break-all;">Lien : <a href="${url}" style="color:#791F1D;">${url}</a></p>
    </div>
    <p style="max-width:560px; margin:14px auto 0; text-align:center; font-size:11px; color:#5c4a4a;">Nina · Revyu</p>
  </body>
</html>`;
  const text = `${input.title}\n\n${input.intro}\n\n${input.buttonLabel} : ${input.url}\n\n${input.note}\n\nNina · Revyu`;
  return { html, text };
}

export function buildVerifyEmail(url: string): { subject: string; html: string; text: string } {
  return {
    subject: "Confirmez votre adresse e-mail — Nina",
    ...buildAuthEmail({
      badge: "Confirmation",
      title: "Confirmez votre adresse e-mail",
      intro: "Bienvenue sur Nina ! Cliquez sur le bouton ci-dessous pour confirmer votre adresse et configurer votre établissement.",
      buttonLabel: "Confirmer mon adresse",
      url,
      note: "Ce lien est valable 24 heures. Si vous n'avez pas créé de compte, ignorez cet e-mail.",
    }),
  };
}

export function buildResetPasswordEmail(url: string): { subject: string; html: string; text: string } {
  return {
    subject: "Réinitialisez votre mot de passe — Nina",
    ...buildAuthEmail({
      badge: "Mot de passe",
      title: "Réinitialisez votre mot de passe",
      intro: "Vous avez demandé à réinitialiser votre mot de passe. Cliquez sur le bouton ci-dessous pour en choisir un nouveau.",
      buttonLabel: "Choisir un nouveau mot de passe",
      url,
      note: "Ce lien est valable 1 heure et ne peut servir qu'une fois. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe reste inchangé.",
    }),
  };
}
