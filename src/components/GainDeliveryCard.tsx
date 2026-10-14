import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckIcon, LockIcon, MailIcon, MessageCircleIcon } from "lucide-react";
import { Card, Tag } from "./nina";
import { useToast } from "./Toast";
import { useAuth } from "../hooks/useAuth";
import { usePlanTier } from "../hooks/usePlanTier";
import { db, isDbConfigured } from "../lib/dbClient";
import { ensureDefaultOrgForUser } from "../lib/org";
import { loadGainChannel, saveGainChannel, type GainChannel } from "../lib/gainDelivery";

const OPTIONS: Array<{ value: GainChannel; label: string; hint: string; icon: typeof MailIcon }> = [
  { value: "email", label: "Par e-mail", hint: "Le joueur reçoit son QR code par e-mail.", icon: MailIcon },
  { value: "whatsapp", label: "Par WhatsApp", hint: "Le joueur reçoit le lien de son QR code sur WhatsApp.", icon: MessageCircleIcon },
];

/** Choix du canal d'envoi du gain : e-mail pour tous, WhatsApp réservé à la formule Pro. */
export function GainDeliveryCard({ className, style }: { className?: string; style?: React.CSSProperties }): JSX.Element {
  const { user } = useAuth();
  const { badge, isLoading: isPlanLoading } = usePlanTier();
  const { pushToast } = useToast();
  const isPro = badge?.tier === "pro";
  const [orgId, setOrgId] = useState<string | null>(null);
  const [channel, setChannel] = useState<GainChannel>("email");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!user || !isDbConfigured || !db) return;
    let cancelled = false;
    void (async () => {
      const id = await ensureDefaultOrgForUser(db, user as never).catch(() => null);
      if (!id || cancelled) return;
      setOrgId(id);
      const saved = await loadGainChannel(db, id).catch(() => "email" as const);
      if (!cancelled) setChannel(saved);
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
    const ok = await saveGainChannel(db, orgId, next).catch(() => false);
    setIsSaving(false);
    if (ok) {
      pushToast({ tone: "success", message: next === "whatsapp" ? "Les gains seront envoyés par WhatsApp." : "Les gains seront envoyés par e-mail." });
    } else {
      setChannel(previous);
      pushToast({ tone: "error", message: "Impossible d'enregistrer le choix. Réessayez." });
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
                <span className={`block text-[13px] ${active ? "text-nina-tint" : "text-nina-muted"}`}>{option.hint}</span>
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
        <p className="mt-3 text-[13px] text-nina-muted">Si l'envoi WhatsApp échoue (numéro invalide…), le gain part automatiquement par e-mail.</p>
      ) : null}
    </Card>
  );
}
