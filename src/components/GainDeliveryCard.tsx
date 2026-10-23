import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckIcon, LockIcon, MailIcon, MessageCircleIcon } from "lucide-react";
import { Card, Tag } from "./nina";
import { useToast } from "./Toast";
import { useAuth } from "../hooks/useAuth";
import { usePlanTier } from "../hooks/usePlanTier";
import { db, isDbConfigured } from "../lib/dbClient";
import { ensureDefaultOrgForUser } from "../lib/org";
import { DEFAULT_GAIN_VALIDITY_DAYS, loadGainDelivery, saveGainDelivery, type GainChannel } from "../lib/gainDelivery";

const OPTIONS: Array<{ value: GainChannel; label: string; hint: (days: number) => string; icon: typeof MailIcon }> = [
  { value: "email", label: "Par e-mail", hint: (days) => `Le joueur reçoit son QR code par e-mail, à utiliser sous ${days} jours.`, icon: MailIcon },
  { value: "whatsapp", label: "Par WhatsApp", hint: (days) => `Le joueur reçoit le lien de son QR code sur WhatsApp, à utiliser sous ${days} jours.`, icon: MessageCircleIcon },
];

/** Choix du canal d'envoi du gain : e-mail pour tous, WhatsApp réservé à la formule Pro. */
export function GainDeliveryCard({ className, style }: { className?: string; style?: React.CSSProperties }): JSX.Element {
  const { user } = useAuth();
  const { badge, isLoading: isPlanLoading } = usePlanTier();
  const { pushToast } = useToast();
  const isPro = badge?.tier === "pro";
  const [orgId, setOrgId] = useState<string | null>(null);
  const [channel, setChannel] = useState<GainChannel>("email");
  const [validityDays, setValidityDays] = useState(DEFAULT_GAIN_VALIDITY_DAYS);
  const [validityDaysCustom, setValidityDaysCustom] = useState(false);
  const [daysInput, setDaysInput] = useState(String(DEFAULT_GAIN_VALIDITY_DAYS));
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!user || !isDbConfigured || !db) return;
    let cancelled = false;
    void (async () => {
      const id = await ensureDefaultOrgForUser(db, user as never).catch(() => null);
      if (!id || cancelled) return;
      setOrgId(id);
      const saved = await loadGainDelivery(db, id).catch(() => null);
      if (!saved || cancelled) return;
      setChannel(saved.channel);
      setValidityDays(saved.validityDays);
      setValidityDaysCustom(Boolean(saved.validityDaysCustom));
      setDaysInput(String(saved.validityDays));
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Hors Pro, l'envoi se fait toujours par e-mail, même si WhatsApp avait été choisi.
  const effective: GainChannel = isPro ? channel : "email";

  const choose = async (next: GainChannel) => {
    if (next === effective || isSaving) return;
    if (next === "whatsapp" && !isPro) return;
    if (!orgId || !db) {
      pushToast({ tone: "error", message: "Établissement introuvable : rechargez la page." });
      return;
    }
    const previous = channel;
    setChannel(next);
    setIsSaving(true);
    const ok = await saveGainDelivery(db, orgId, { channel: next, validityDays, validityDaysCustom }).catch(() => false);
    setIsSaving(false);
    if (ok) {
      pushToast({ tone: "success", message: next === "whatsapp" ? "Les gains seront envoyés par WhatsApp." : "Les gains seront envoyés par e-mail." });
    } else {
      setChannel(previous);
      pushToast({ tone: "error", message: "Impossible d'enregistrer le choix. Réessayez." });
    }
  };

  const saveValidity = async () => {
    const days = Math.round(Number(daysInput));
    if (!Number.isFinite(days) || days < 1 || days > 365) {
      setDaysInput(String(validityDays));
      pushToast({ tone: "error", message: "Indiquez une durée entre 1 et 365 jours." });
      return;
    }
    if (days === validityDays || !orgId || !db) return;
    setIsSaving(true);
    const ok = await saveGainDelivery(db, orgId, { channel, validityDays: days, validityDaysCustom: true }).catch(() => false);
    setIsSaving(false);
    if (ok) {
      setValidityDays(days);
      setValidityDaysCustom(true);
      pushToast({ tone: "success", message: `Gain à utiliser sous ${days} jour${days > 1 ? "s" : ""}.` });
    } else {
      setDaysInput(String(validityDays));
      pushToast({ tone: "error", message: "Impossible d'enregistrer la durée. Réessayez." });
    }
  };

  return (
    <Card className={className} style={style}>
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="font-display text-[22px] font-normal leading-tight">Envoi du gain</h2>
        {!isPlanLoading && !isPro ? <Tag tone="neutral">Starter : e-mail</Tag> : null}
      </div>
      <p className="text-[14px] leading-relaxed text-nina-muted">Comment le joueur reçoit son QR code après avoir gagné.</p>

      <div role="radiogroup" aria-label="Canal d'envoi du gain" className="mt-4 flex flex-col gap-2">
        {OPTIONS.map((option) => {
          const Icon = option.icon;
          const locked = option.value === "whatsapp" && !isPro;
          const active = effective === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              aria-disabled={locked}
              onClick={() => void choose(option.value)}
              disabled={isSaving || (locked && !isPlanLoading)}
              className={`flex w-full items-center gap-3 rounded-[20px] px-4 py-3 text-left transition-colors ${
                active ? "bg-nina-bordeaux text-nina-card" : "bg-nina-field hover:bg-nina-sand disabled:hover:bg-nina-field"
              } ${locked ? "cursor-not-allowed opacity-70" : ""}`}
            >
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${active ? "bg-nina-card text-nina-bordeaux" : "bg-nina-card text-nina-bordeaux"}`}>
                <Icon className="h-4 w-4" strokeWidth={2.5} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[15px] font-bold">
                  {option.label}
                  {locked ? <Tag tone="bordeaux">Pro</Tag> : null}
                </span>
                <span className={`block text-[13px] ${active ? "text-nina-tint" : "text-nina-muted"}`}>{option.hint(validityDays)}</span>
              </span>
              {active ? <CheckIcon className="h-5 w-5 shrink-0" strokeWidth={3} /> : locked ? <LockIcon className="h-4 w-4 shrink-0 text-nina-muted" strokeWidth={2.5} /> : null}
            </button>
          );
        })}
      </div>

      {!isPlanLoading && !isPro ? (
        <p className="mt-3 text-[13px] text-nina-muted">
          L'envoi par WhatsApp est inclus dans la formule Pro.{" "}
          <Link to="/settings?abonnement=1" className="font-bold text-nina-bordeaux hover:underline">
            Passer en Pro
          </Link>
        </p>
      ) : effective === "whatsapp" ? (
        <>
          <label className="mt-4 flex items-center justify-between gap-3 rounded-[20px] bg-nina-field px-4 py-3">
            <span className="text-[14px] font-bold">Gain à utiliser sous</span>
            <span className="flex items-center gap-2 text-[14px] text-nina-muted">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={365}
                value={daysInput}
                onChange={(event) => setDaysInput(event.target.value)}
                onBlur={() => void saveValidity()}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
                disabled={isSaving}
                aria-label="Nombre de jours pour utiliser le gain"
                className="h-9 w-16 rounded-full bg-nina-card px-3 text-center text-[14px] font-bold text-nina-ink outline-none focus:ring-2 focus:ring-nina-bordeaux"
              />
              jours
            </span>
          </label>
          <p className="mt-3 text-[13px] text-nina-muted">
            Le message WhatsApp contient le lien du QR code. Il part si le joueur a coché la case WhatsApp ; sinon, ou en cas d'échec, le gain part par e-mail.
          </p>
        </>
      ) : null}
    </Card>
  );
}
