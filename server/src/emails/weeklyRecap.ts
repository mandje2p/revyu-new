/** Récap hebdomadaire des avis Google et des réponses automatiques, envoyé au gérant. */

import { EMAIL_COLORS, emailButton, emailPanel, emailText, escapeHtml, renderNinaEmail } from "./layout.js";

export type WeeklyRecapInput = {
  businessName: string | null;
  periodLabel: string;
  rating: number | null;
  ratingDelta: number | null;
  totalCount: number | null;
  newReviewsCount: number;
  weekReviews: Array<{ author: string; rating: number; comment: string; needsApproval: boolean }>;
  autoRepliesTotal: number;
  hoursSaved: number;
  autoRepliesEnabled: boolean;
  validatedThisWeek: number;
  pendingCount: number;
  appUrl: string;
  origin: string | null;
};

const FONT_TITLE = "Caprasimo, Georgia, 'Times New Roman', serif";

const stars = (rating: number) =>
  `<span style="color:#D99A2B; letter-spacing:2px;">${"★".repeat(rating)}</span><span style="color:${EMAIL_COLORS.sand}; letter-spacing:2px;">${"★".repeat(5 - rating)}</span>`;

const formatNumber = (value: number, digits = 0) =>
  value.toLocaleString("fr-FR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

function kpi(label: string, value: string, hint: string): string {
  return `<td width="50%" valign="top" style="padding:5px;">
    <div style="background:${EMAIL_COLORS.field}; border-radius:20px; padding:16px 18px;">
      <div style="font-size:12px; font-weight:700; color:${EMAIL_COLORS.muted};">${escapeHtml(label)}</div>
      <div style="font-family:${FONT_TITLE}; font-size:28px; line-height:1.2; color:${EMAIL_COLORS.bordeaux}; margin-top:4px;">${value}</div>
      <div style="font-size:12px; color:${EMAIL_COLORS.muted}; margin-top:2px;">${hint}</div>
    </div>
  </td>`;
}

export function buildWeeklyRecapEmail(input: WeeklyRecapInput): { subject: string; html: string; text: string } {
  const place = input.businessName ?? "votre établissement";
  const subject = `📊 Votre semaine sur Google — ${place}`;
  const delta =
    input.ratingDelta === null || Math.abs(input.ratingDelta) < 0.05
      ? "stable cette semaine"
      : `${input.ratingDelta > 0 ? "+" : "−"}${formatNumber(Math.abs(input.ratingDelta), 1)} cette semaine`;

  const kpis = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 18px;">
    <tr>
      ${kpi("Note Google", input.rating === null ? "—" : `${formatNumber(input.rating, 1)} ★`, escapeHtml(delta))}
      ${kpi("Nouveaux avis", formatNumber(input.newReviewsCount), input.totalCount === null ? "cette semaine" : `${formatNumber(input.totalCount)} au total`)}
    </tr>
    <tr>
      ${kpi("Réponses automatiques", formatNumber(input.autoRepliesTotal), input.autoRepliesEnabled ? "publiées depuis l'activation" : "service désactivé")}
      ${kpi("Temps gagné", `${formatNumber(input.hoursSaved, input.hoursSaved % 1 ? 1 : 0)} h`, "vs réponses rédigées à la main")}
    </tr>
  </table>`;

  const reviewsHtml = input.weekReviews.length
    ? input.weekReviews
        .map((review) =>
          emailPanel(
            `<div style="font-size:15px; font-weight:700; color:${EMAIL_COLORS.ink}; margin:0 0 4px;">${escapeHtml(review.author)} &nbsp;${stars(review.rating)}</div>` +
              `<p style="margin:0; font-size:14px; line-height:1.6; color:${EMAIL_COLORS.ink};">${review.comment ? escapeHtml(review.comment.length > 280 ? `${review.comment.slice(0, 277)}…` : review.comment).replace(/\n/g, "<br />") : `<em style="color:${EMAIL_COLORS.muted};">Note sans commentaire</em>`}</p>` +
              (review.needsApproval
                ? `<div style="margin-top:10px; display:inline-block; background:${EMAIL_COLORS.tint}; color:${EMAIL_COLORS.bordeaux}; border-radius:999px; padding:4px 10px; font-size:12px; font-weight:700;">À valider</div>`
                : ""),
          ),
        )
        .join(`<div style="height:10px;"></div>`)
    : emailPanel(emailText.small("Aucun nouvel avis cette semaine. Pensez à présenter votre QR code en caisse pour en récolter davantage."));

  const pendingLine = input.pendingCount
    ? `<strong style="color:${EMAIL_COLORS.bordeaux};">${input.pendingCount} avis ${input.pendingCount === 1 ? "attend" : "attendent"} votre validation.</strong> Rédigez votre réponse ou laissez Nina la proposer.`
    : input.validatedThisWeek
      ? `Vous avez validé ${input.validatedThisWeek} réponse${input.validatedThisWeek > 1 ? "s" : ""} cette semaine. Aucun avis en attente.`
      : "Aucun avis en attente de validation.";

  const html = renderNinaEmail({
    title: subject,
    preheader: `${input.newReviewsCount} nouvel${input.newReviewsCount > 1 ? "s" : ""} avis · ${formatNumber(input.hoursSaved, input.hoursSaved % 1 ? 1 : 0)} h gagnées`,
    eyebrow: `Récap hebdo · ${input.periodLabel}`,
    heading: "Votre semaine sur Google",
    origin: input.origin,
    bodyHtml: [
      emailText.paragraph(`Voici ce qui s'est passé cette semaine sur la fiche Google de ${escapeHtml(place)}.`),
      kpis,
      `<h2 style="margin:8px 0 12px; font-family:${FONT_TITLE}; font-weight:400; font-size:21px; color:${EMAIL_COLORS.ink};">Les avis de la semaine</h2>`,
      reviewsHtml,
      `<div style="height:18px;"></div>`,
      emailText.paragraph(pendingLine),
      `<div style="margin:6px 0 0;">${emailButton(input.pendingCount ? "Répondre sur Nina" : "Voir mes avis", input.appUrl)}</div>`,
    ].join(""),
    footerNote: "Vous recevez ce récap chaque lundi car votre établissement est connecté à Google sur Nina.",
  });

  const text = [
    `Votre semaine sur Google — ${place} (${input.periodLabel})`,
    "",
    `Note Google : ${input.rating === null ? "—" : formatNumber(input.rating, 1)} (${delta})`,
    `Nouveaux avis : ${input.newReviewsCount}`,
    `Réponses automatiques : ${input.autoRepliesTotal}`,
    `Temps gagné : ${formatNumber(input.hoursSaved, 1)} h`,
    "",
    ...input.weekReviews.map((review) => `${review.author} — ${review.rating}/5${review.needsApproval ? " (à valider)" : ""}\n${review.comment || "(note sans commentaire)"}\n`),
    pendingLine.replace(/<[^>]+>/g, ""),
    "",
    `${input.pendingCount ? "Répondre sur Nina" : "Voir mes avis"} : ${input.appUrl}`,
  ].join("\n");

  return { subject, html, text };
}
