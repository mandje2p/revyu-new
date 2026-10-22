import { AlertTriangleIcon } from "lucide-react";

export const GOOGLE_REVIEW_LINK_PLACEHOLDER = "https://g.page/r/…/review";

/**
 * `true` pour un lien qui ouvre directement la fenêtre « laisser un avis » : le « Lien de l'avis »
 * de Google (`https://g.page/r/<id>/review`) ou son équivalent `search.google.com/local/writereview`.
 */
export function isGoogleReviewLink(value: string): boolean {
  const url = value.trim();
  return /^https:\/\/g\.page\/r\/[^/\s]+\/review\/?(\?.*)?$/i.test(url) || /^https:\/\/search\.google\.com\/local\/writereview\?/i.test(url);
}

/**
 * Explique où copier le lien d'avis Google : fiche « Votre établissement sur Google »
 * → « Demander des avis » → « Lien de l'avis ». Avertit si le lien collé n'est pas celui-là.
 */
export function GoogleReviewLinkGuide({ value, className = "" }: { value?: string; className?: string }): JSX.Element {
  const showWarning = Boolean(value?.trim()) && !isGoogleReviewLink(value ?? "");
  return (
    <div className={`rounded-[20px] bg-nina-field p-4 text-[13px] leading-5 text-nina-brown ${className}`} data-testid="google-review-link-guide">
      <p className="font-bold text-nina-ink">Où trouver le bon lien ?</p>
      <ol className="mt-1.5 list-decimal space-y-0.5 pl-5">
        <li>Sur Google, connecté au compte qui gère votre fiche, ouvrez « Votre établissement sur Google ».</li>
        <li>Cliquez sur « Demander des avis ».</li>
        <li>
          Copiez le « Lien de l'avis » : il ressemble à <span className="font-semibold text-nina-ink">https://g.page/r/…/review</span>.
        </li>
      </ol>
      <p className="mt-2 font-semibold text-nina-bordeaux">
        C'est ce lien-là et pas un autre : ni l'adresse Google Maps de la fiche, ni un lien de recherche Google. Lui seul ouvre
        directement la fenêtre pour laisser un avis.
      </p>
      {showWarning ? (
        <p role="alert" className="mt-2 flex items-start gap-2 rounded-[14px] bg-nina-tint px-3 py-2 font-semibold text-nina-bordeaux">
          <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.5} />
          Ce lien ne ressemble pas au « Lien de l'avis » de Google. Vérifiez qu'il commence par https://g.page/r/ et finit par /review.
        </p>
      ) : null}
    </div>
  );
}
