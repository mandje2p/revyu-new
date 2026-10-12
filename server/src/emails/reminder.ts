/** Relance envoyée par le super admin aux clients qui n'ont pas fini de démarrer. */

import { emailButton, emailPanel, emailText, escapeHtml, renderNinaEmail } from "./layout.js";

export type ReminderKind = "onboarding" | "payment" | "launch";

export function buildReminderEmail(input: {
  kind: ReminderKind;
  name: string | null;
  businessName: string | null;
  url: string;
  origin: string | null;
}): { subject: string; html: string; text: string } {
  const hello = input.name ? `Bonjour ${input.name},` : "Bonjour,";
  const place = input.businessName ? ` pour ${input.businessName}` : "";
  const content =
    input.kind === "onboarding"
      ? {
          subject: "Votre espace Nina vous attend — finissez votre inscription",
          eyebrow: "Inscription",
          heading: "Plus que quelques minutes",
          intro: `${hello} vous avez commencé à configurer Nina${place} mais l'inscription n'est pas terminée. Reprenez exactement là où vous vous êtes arrêté : vos informations sont enregistrées.`,
          button: "Reprendre mon inscription",
          note: "Il reste à compléter les étapes manquantes (établissement, fiche Google, roue et gains, formule). Une question ? Répondez simplement à cet e-mail.",
        }
      : input.kind === "payment"
        ? {
            subject: "Dernière étape : choisissez votre formule Nina",
            eyebrow: "Abonnement",
            heading: "Plus qu'une étape pour activer Nina",
            intro: `${hello} votre espace Nina${place} est configuré, mais votre abonnement n'a pas été finalisé : aucune formule n'a été choisie ni payée. Choisissez la vôtre pour activer votre jeu et commencer à collecter des avis.`,
            button: "Finaliser mon abonnement",
            note: "Starter ou Pro, au mois ou à l'année, sans engagement sur les formules mensuelles. Le paiement est sécurisé par Stripe. Une question ? Répondez simplement à cet e-mail.",
          }
        : {
          subject: "Votre roue Nina est prête — lancez-la auprès de vos clients",
          eyebrow: "Lancement",
          heading: "Votre jeu est prêt à être lancé",
          intro: `${hello} votre espace Nina${place} est configuré, mais aucun client n'a encore joué. Il ne reste qu'à afficher votre QR code en caisse ou sur vos tables.`,
          button: "Récupérer mon QR code",
          note: "Téléchargez le QR code, imprimez-le et placez-le là où vos clients attendent : chaque partie vous rapporte des avis Google et des abonnés.",
        };

  const html = renderNinaEmail({
    title: content.subject,
    preheader: content.intro,
    eyebrow: content.eyebrow,
    heading: content.heading,
    origin: input.origin,
    bodyHtml: [
      emailText.paragraph(escapeHtml(content.intro)),
      `<div style="margin:0 0 26px;">${emailButton(content.button, input.url)}</div>`,
      emailPanel(emailText.small(escapeHtml(content.note))),
    ].join(""),
  });
  const text = `${content.heading}\n\n${content.intro}\n\n${content.button} : ${input.url}\n\n${content.note}\n\nNina`;
  return { subject: content.subject, html, text };
}
