/** Emails d'authentification (confirmation d'adresse, réinitialisation du mot de passe). */

import { emailButton, emailPanel, emailText, escapeHtml, originOf, renderNinaEmail } from "./layout.js";

type AuthEmailInput = {
  badge: string;
  title: string;
  intro: string;
  buttonLabel: string;
  url: string;
  note: string;
};

function buildAuthEmail(input: AuthEmailInput): { html: string; text: string } {
  const html = renderNinaEmail({
    title: input.title,
    preheader: input.intro,
    eyebrow: input.badge,
    heading: input.title,
    origin: originOf(input.url),
    bodyHtml: [
      emailText.paragraph(escapeHtml(input.intro)),
      `<div style="margin:0 0 26px;">${emailButton(input.buttonLabel, input.url)}</div>`,
      emailPanel(
        [
          emailText.small(escapeHtml(input.note)),
          `<div style="height:10px;"></div>`,
          emailText.small(`Le bouton ne fonctionne pas ? Copiez ce lien : ${emailText.link(input.url)}`),
        ].join(""),
      ),
    ].join(""),
  });
  const text = `${input.title}\n\n${input.intro}\n\n${input.buttonLabel} : ${input.url}\n\n${input.note}\n\nNina`;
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
