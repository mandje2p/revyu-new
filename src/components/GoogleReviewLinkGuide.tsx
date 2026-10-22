import { AlertTriangleIcon, ExternalLinkIcon } from "lucide-react";

export const GOOGLE_REVIEW_LINK_PLACEHOLDER = "https://g.page/r/…/review";

/**
 * `true` pour le « Lien de l'avis » que Google donne dans « Demander des avis »
 * (`https://g.page/r/<id>/review`) : c'est le seul lien que l'on demande de coller.
 */
export function isGoogleReviewLink(value: string): boolean {
  return /^https:\/\/g\.page\/r\/[^/\s]+\/review\/?(\?.*)?$/i.test(value.trim());
}

/** Recherche Google de l'établissement : connecté au compte propriétaire, elle affiche « Votre établissement sur Google ». */
export function googleBusinessSearchUrl(query: string | null | undefined): string | null {
  const q = query?.trim();
  return q ? `https://www.google.com/search?q=${encodeURIComponent(q)}` : null;
}

/**
 * Explique où copier le lien d'avis Google : fiche « Votre établissement sur Google »
 * → « Demander des avis » → « Lien de l'avis ». Avertit si le lien collé n'est pas celui-là.
 */
export function GoogleReviewLinkGuide({
  value,
  searchQuery,
  className = "",
}: {
  value?: string;
  /** Nom + adresse de l'établissement : affiche le bouton qui ouvre la fiche Google. */
  searchQuery?: string | null;
  className?: string;
}): JSX.Element {
  const showWarning = Boolean(value?.trim()) && !isGoogleReviewLink(value ?? "");
  const searchUrl = googleBusinessSearchUrl(searchQuery);
  return (
    <div className={`rounded-[20px] bg-nina-field p-4 text-[13px] leading-5 text-nina-brown ${className}`} data-testid="google-review-link-guide">
      <p className="font-bold text-nina-ink">Où trouver le bon lien ?</p>
      {searchUrl ? (
        <a
          href={searchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-flex h-10 items-center gap-2 rounded-full bg-nina-bordeaux px-4 text-[14px] font-bold text-nina-card hover:bg-nina-bordeaux-hover"
        >
          Récupérer mon lien d'avis sur Google
          <ExternalLinkIcon className="h-4 w-4" strokeWidth={2.5} />
        </a>
      ) : null}
      <ol className="mt-1.5 list-decimal space-y-0.5 pl-5">
        <li>
          {searchUrl ? "Le bouton ouvre votre fiche sur Google" : "Sur Google, ouvrez votre fiche"} (connecté au compte qui gère l'établissement) : « Votre
          établissement sur Google ».
        </li>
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
          Ce n'est pas le « Lien de l'avis » de Google. Collez le lien copié dans « Demander des avis » : il commence par https://g.page/r/ et finit par /review.
        </p>
      ) : null}
    </div>
  );
}
