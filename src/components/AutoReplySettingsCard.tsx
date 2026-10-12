import { useEffect, useState } from "react";
import { ClockIcon, MessageSquareReplyIcon, StarIcon } from "lucide-react";
import { Button, Card, SegmentedControl, Stars, Tag, Toggle } from "./nina";
import { useToast } from "./Toast";
import { db, isDbConfigured } from "../lib/dbClient";
import {
  DEFAULT_AUTO_REPLY_SETTINGS,
  LENGTH_MAX_CHARS,
  MANUAL_REPLY_MINUTES,
  RATINGS,
  hoursSaved,
  loadAutoReplySettings,
  loadAutoReplyStats,
  saveAutoReplySettings,
  type AutoReplyLength,
  type AutoReplyMode,
  type AutoReplySettings,
  type AutoReplyTone,
} from "../lib/autoReply";

const MODE_OPTIONS: { value: AutoReplyMode; label: string }[] = [
  { value: "auto", label: "Automatique" },
  { value: "approval", label: "À valider" },
];

const TONE_OPTIONS: { value: AutoReplyTone; label: string }[] = [
  { value: "friendly", label: "Friendly" },
  { value: "professional", label: "Professionnel" },
];

const LENGTH_OPTIONS: { value: AutoReplyLength; label: string }[] = [
  { value: "short", label: "Court" },
  { value: "medium", label: "Moyen" },
  { value: "long", label: "Long" },
];

const formatHours = (hours: number) =>
  `${hours.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} h`;

const Section = ({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) => (
  <div className="mt-6">
    <h3 className="text-[15px] font-bold text-nina-ink">{title}</h3>
    {hint ? <p className="mt-0.5 text-[13px] text-nina-muted">{hint}</p> : null}
    <div className="mt-3">{children}</div>
  </div>
);

type Props = {
  orgId: string | null;
  gameId: string | null;
  className?: string;
};

/** Réglages des réponses automatiques aux avis Google (configurables avant l'activation du service). */
export const AutoReplySettingsCard = ({
  orgId,
  gameId,
  className,
}: Props): JSX.Element => {
  const { pushToast } = useToast();
  const [settings, setSettings] = useState<AutoReplySettings>(
    DEFAULT_AUTO_REPLY_SETTINGS,
  );
  const [postedCount, setPostedCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (!orgId || !isDbConfigured || !db) {
      setIsLoading(!orgId && isDbConfigured);
      return;
    }
    let isMounted = true;
    setIsLoading(true);
    Promise.all([
      loadAutoReplySettings(db, orgId),
      loadAutoReplyStats(db, orgId),
    ])
      .then(([nextSettings, stats]) => {
        if (!isMounted) return;
        setSettings(nextSettings);
        setPostedCount(stats.postedCount);
        setIsDirty(false);
      })
      .catch(() => null)
      .finally(() => isMounted && setIsLoading(false));
    return () => {
      isMounted = false;
    };
  }, [orgId]);

  const update = (patch: Partial<AutoReplySettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
    setIsDirty(true);
  };

  const handleSave = async () => {
    if (!orgId || !db) {
      pushToast({
        tone: "error",
        message: "Établissement introuvable : rechargez la page.",
      });
      return;
    }
    setIsSaving(true);
    const ok = await saveAutoReplySettings(db, {
      orgId,
      gameId,
      settings,
    }).catch(() => false);
    setIsSaving(false);
    if (ok) {
      setIsDirty(false);
      pushToast({
        tone: "success",
        message: "Réglages des réponses automatiques enregistrés.",
      });
    } else {
      pushToast({
        tone: "error",
        message: "Impossible d'enregistrer les réglages. Réessayez.",
      });
    }
  };

  const disabled = isLoading || isSaving;

  return (
    <Card tone="sand" className={className}>
      <div className="grid grid-cols-1 gap-x-8 lg:grid-cols-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Tag tone="neutral" className="bg-nina-card text-nina-bordeaux">
              Bientôt disponible
            </Tag>
          </div>
          <h2 className="mt-4 font-display text-[22px] font-normal leading-tight">
            Réponses automatiques
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-nina-muted">
            Configurez-les dès maintenant : vos réglages seront appliqués dès
            l'ouverture du service.
          </p>

          <div className="mt-5 flex items-center justify-between gap-4 rounded-[20px] bg-nina-card px-4 py-3">
            <div>
              <div className="text-[15px] font-bold">
                Activer les réponses automatiques
              </div>
              <div className="text-[13px] text-nina-muted">
                {settings.enabled ? "Activées" : "Désactivées"}
              </div>
            </div>
            <Toggle
              checked={settings.enabled}
              onChange={(enabled) => update({ enabled })}
              disabled={disabled}
              label="Activer les réponses automatiques"
            />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-[20px] bg-nina-card px-4 py-3">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-nina-muted">
                <MessageSquareReplyIcon className="h-4 w-4" strokeWidth={2.5} />
                Réponses publiées
              </div>
              <div className="mt-1 font-display text-[28px] leading-none">
                {postedCount}
              </div>
            </div>
            <div className="rounded-[20px] bg-nina-card px-4 py-3">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-nina-muted">
                <ClockIcon className="h-4 w-4" strokeWidth={2.5} />
                Temps gagné
              </div>
              <div className="mt-1 font-display text-[28px] leading-none">
                {formatHours(hoursSaved(postedCount))}
              </div>
            </div>
          </div>
          <p className="mt-2 text-[12px] text-nina-muted">
            Estimation : {MANUAL_REPLY_MINUTES} min par réponse rédigée à la
            main.
          </p>

          <Section
            title="Règles par note"
            hint="Automatique : publiée sans intervention. À valider : vous relisez avant publication."
          >
            <div className="flex flex-col gap-2">
              {RATINGS.map((rating) => (
                <div
                  key={rating}
                  className="flex items-center justify-between gap-2 rounded-[20px] bg-nina-card py-2 pl-4 pr-2"
                >
                  <span className="flex items-center gap-1.5 text-[14px] font-bold">
                    {rating}
                    <StarIcon className="h-4 w-4 fill-nina-star text-nina-star sm:hidden" />
                    <span className="hidden sm:inline-flex">
                      <Stars value={rating} size={13} />
                    </span>
                  </span>
                  <div
                    role="radiogroup"
                    aria-label={`Avis ${rating} étoile${rating > 1 ? "s" : ""}`}
                    className="inline-flex shrink-0 gap-1 rounded-full bg-nina-track p-1"
                  >
                    {MODE_OPTIONS.map((option) => {
                      const active = settings.rules[rating] === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() =>
                            update({
                              rules: {
                                ...settings.rules,
                                [rating]: option.value,
                              },
                            })
                          }
                          className={`h-8 whitespace-nowrap rounded-full px-3 text-[13px] font-bold transition-colors ${
                            active
                              ? "bg-nina-bordeaux text-nina-card"
                              : "text-nina-bordeaux hover:bg-nina-sand"
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </Section>
        </div>

        <div className="lg:-mt-6">
          <Section title="Ton de la réponse">
            <SegmentedControl<AutoReplyTone>
              ariaLabel="Ton de la réponse"
              value={settings.tone}
              options={TONE_OPTIONS}
              onChange={(tone) => update({ tone })}
            />
          </Section>

          <Section title="Émojis">
            <div className="flex items-center justify-between gap-4 rounded-[20px] bg-nina-card px-4 py-3">
              <span className="text-[14px] font-bold">
                {settings.useEmojis ? "Avec émojis 😊" : "Sans émojis"}
              </span>
              <Toggle
                checked={settings.useEmojis}
                onChange={(useEmojis) => update({ useEmojis })}
                disabled={disabled}
                label="Utiliser des émojis"
              />
            </div>
          </Section>

          <Section title="Langue de la réponse">
            <div className="flex items-center justify-between gap-3 rounded-[20px] bg-nina-card px-4 py-3">
              <span className="text-[14px] font-bold">
                Identique à la langue de l'avis
              </span>
              <Tag tone="sage">Automatique</Tag>
            </div>
          </Section>

          <Section
            title="Longueur de la réponse"
            hint={`${LENGTH_MAX_CHARS[settings.length]} caractères maximum`}
          >
            <SegmentedControl<AutoReplyLength>
              ariaLabel="Longueur de la réponse"
              value={settings.length}
              options={LENGTH_OPTIONS.map((option) => ({
                ...option,
                label: `${option.label} · ${LENGTH_MAX_CHARS[option.value]}`,
              }))}
              onChange={(length) => update({ length })}
            />
          </Section>

          <Button
            className="mt-6 w-full"
            onClick={handleSave}
            disabled={disabled || !isDirty}
          >
            {isSaving
              ? "Enregistrement…"
              : isDirty
                ? "Enregistrer"
                : "Enregistré"}
          </Button>
        </div>
      </div>
    </Card>
  );
};
