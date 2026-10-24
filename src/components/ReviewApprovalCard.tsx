import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon, ExternalLinkIcon, InboxIcon, SparklesIcon, SquareIcon } from "lucide-react";
import { Button, Card, CardTitle, Stars, Tag, Textarea } from "./nina";
import { useToast } from "./Toast";
import { LENGTH_MAX_CHARS, type AutoReplySettings } from "../lib/autoReply";
import { saveReviewReply, streamReplyDraft } from "../lib/reviewReplies";
import { publishGoogleReviewReply } from "../lib/googleBusiness";

export type PendingReview = {
  id: string;
  author: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  createdAt: string | null;
};

type Props = {
  reviews: PendingReview[];
  settings: AutoReplySettings;
  businessName: string | null;
  reviewUrl: string | null;
  onValidated: (reviewId: string) => void;
  /** Fiche Google reliée : la réponse validée est publiée directement sur Google. */
  publishToGoogle?: boolean;
  className?: string;
  style?: React.CSSProperties;
};

const formatDate = (value: string | null) =>
  value ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value)) : "";

// Vitesse d'affichage du texte généré : le rendu reste fluide même si le réseau livre le texte par gros paquets.
const REVEAL_CHARS_PER_FRAME = 3;

const ReviewApprovalItem = ({
  review,
  settings,
  businessName,
  reviewUrl,
  onValidated,
  publishToGoogle = false,
}: { review: PendingReview } & Omit<Props, "reviews" | "className" | "style">) => {
  const { pushToast } = useToast();
  const [text, setText] = useState("");
  const [source, setSource] = useState<"ai" | "manual">("manual");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const received = useRef("");
  const shownRef = useRef("");
  const streamDone = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const frameRef = useRef<number | null>(null);
  const maxChars = LENGTH_MAX_CHARS[settings.length];

  useEffect(
    () => () => {
      abortRef.current?.abort();
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  const reveal = () => {
    const target = received.current;
    if (shownRef.current.length < target.length) {
      shownRef.current = target.slice(0, shownRef.current.length + REVEAL_CHARS_PER_FRAME);
      setText(shownRef.current);
      frameRef.current = requestAnimationFrame(reveal);
    } else if (streamDone.current) {
      if (shownRef.current !== target) {
        shownRef.current = target;
        setText(target);
      }
      setIsGenerating(false);
      frameRef.current = null;
    } else {
      frameRef.current = requestAnimationFrame(reveal);
    }
  };

  const generate = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    received.current = "";
    shownRef.current = "";
    streamDone.current = false;
    setText("");
    setSource("ai");
    setIsGenerating(true);
    if (!frameRef.current) frameRef.current = requestAnimationFrame(reveal);
    try {
      await streamReplyDraft(
        { review: { author: review.author, rating: review.rating, comment: review.comment }, settings, businessName },
        (chunk) => {
          received.current += chunk;
        },
        controller.signal,
      );
    } catch (error) {
      if (!controller.signal.aborted) {
        pushToast({ tone: "error", message: error instanceof Error ? error.message : "La génération a échoué." });
      }
    } finally {
      received.current = received.current.trim();
      streamDone.current = true;
    }
  };

  const stop = () => {
    abortRef.current?.abort();
    received.current = shownRef.current;
    streamDone.current = true;
  };

  const validate = async () => {
    setIsSaving(true);
    try {
      if (publishToGoogle) {
        await publishGoogleReviewReply({ reviewId: review.id, comment: text.trim(), source });
        pushToast({ tone: "success", message: `Réponse à ${review.author} publiée sur Google.` });
      } else {
        await saveReviewReply({ reviewId: review.id, reply: text.trim(), source });
        pushToast({ tone: "success", message: `Réponse à ${review.author} validée.` });
      }
      onValidated(review.id);
    } catch (error) {
      pushToast({ tone: "error", message: error instanceof Error ? error.message : "Impossible d'enregistrer la réponse." });
      setIsSaving(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text.trim());
      pushToast({ tone: "success", message: "Réponse copiée." });
    } catch {
      pushToast({ tone: "error", message: "Copie impossible depuis ce navigateur." });
    }
  };

  const isOverLimit = text.length > maxChars;

  return (
    <div className="rounded-[22px] bg-nina-field p-4">
      <div className="flex gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-nina-bordeaux text-[15px] font-bold text-nina-card">
          {(review.author || "?").trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="truncate text-[16px] font-bold">{review.author}</span>
            <Stars value={review.rating} size={13} />
            <span className="ml-auto text-[13px] text-nina-muted">{formatDate(review.createdAt)}</span>
          </div>
          <p className="mt-1 whitespace-pre-line text-[14px] leading-relaxed text-nina-ink">{review.comment || "—"}</p>
        </div>
      </div>

      <div className="relative mt-4">
        <Textarea
          surface="card"
          aria-label={`Réponse à ${review.author}`}
          value={text}
          readOnly={isGenerating}
          onChange={(event) => {
            setText(event.target.value);
            if (!text) setSource("manual");
          }}
          placeholder="Rédigez votre réponse, ou générez-la avec Nina…"
          className="min-h-[120px]"
        />
        {isGenerating ? (
          <span className="pointer-events-none absolute bottom-3 left-5 inline-flex items-center gap-1.5 text-[12px] font-bold text-nina-bordeaux">
            <span className="h-2 w-2 animate-pulse rounded-full bg-nina-bordeaux" />
            Nina rédige…
          </span>
        ) : null}
        <span className={`pointer-events-none absolute bottom-3 right-5 text-[12px] font-semibold ${isOverLimit ? "text-nina-bordeaux" : "text-nina-muted"}`}>
          {text.length} / {maxChars}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {isGenerating ? (
          <Button variant="secondary" size="sm" onClick={stop}>
            <SquareIcon className="h-3.5 w-3.5" fill="currentColor" strokeWidth={2.5} />
            Arrêter
          </Button>
        ) : (
          <Button variant="secondary" size="sm" onClick={generate} disabled={isSaving}>
            <SparklesIcon className="h-4 w-4" strokeWidth={2.5} />
            {text ? "Régénérer avec Nina" : "Générer avec Nina"}
          </Button>
        )}
        <Button size="sm" onClick={validate} disabled={!text.trim() || isGenerating || isSaving}>
          <CheckIcon className="h-4 w-4" strokeWidth={3} />
          {publishToGoogle ? (isSaving ? "Publication…" : "Publier sur Google") : isSaving ? "Validation…" : "Valider la réponse"}
        </Button>
        <Button variant="ghost" size="sm" onClick={copy} disabled={!text.trim() || isGenerating}>
          <CopyIcon className="h-4 w-4" strokeWidth={2.5} />
          Copier
        </Button>
        {reviewUrl ? (
          <a
            href={reviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto inline-flex items-center gap-1.5 text-[13px] font-bold text-nina-bordeaux hover:underline"
          >
            Voir sur Google
            <ExternalLinkIcon className="h-3.5 w-3.5" strokeWidth={2.5} />
          </a>
        ) : null}
      </div>
    </div>
  );
};

/** Avis dont la note est réglée sur « À valider » : réponse manuelle ou générée par Nina, puis validation. */
export const ReviewApprovalCard = ({ reviews, settings, businessName, reviewUrl, onValidated, publishToGoogle, className, style }: Props): JSX.Element => (
  <Card className={className} style={style}>
    <CardTitle aside={<Tag tone={reviews.length ? "gold" : "sage"}>{reviews.length ? `${reviews.length} à valider` : "À jour"}</Tag>}>
      Avis à valider
    </CardTitle>
    {reviews.length === 0 ? (
      <div className="flex items-center gap-3 rounded-[20px] bg-nina-field px-4 py-3 text-[14px] text-nina-muted">
        <InboxIcon className="h-5 w-5 shrink-0 text-nina-bordeaux" strokeWidth={2.25} />
        Aucun avis en attente. Les avis dont la note est réglée sur « À valider » apparaîtront ici.
      </div>
    ) : (
      <div className="flex flex-col gap-3">
        <p className="-mt-2 text-[13px] text-nina-muted">
          Rédigez votre réponse ou laissez Nina la proposer, avec le ton et la longueur réglés dans vos réponses automatiques.
        </p>
        {reviews.map((review) => (
          <ReviewApprovalItem
            key={review.id}
            review={review}
            settings={settings}
            businessName={businessName}
            reviewUrl={reviewUrl}
            onValidated={onValidated}
            publishToGoogle={publishToGoogle}
          />
        ))}
      </div>
    )}
  </Card>
);
