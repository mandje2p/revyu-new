"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { useAnimate, useReducedMotion } from "motion/react";
import { AlarmClock, Cake, Check, CircleCheck, Gift, MapPin, Stamp, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDashboard, type Automation, type AutomationKey, type Program } from "./store";
import { Eyebrow, Panel, PanelTitle } from "./ui";
import { withBase } from "@/lib/base-path";

// "Automatisé" tab of the notifications page: six automatic pushes per
// programme, each with an editable title/message and an on/off switch.

type Spec = {
  key: AutomationKey;
  icon: LucideIcon;
  name: string;
  about: string;
  defaults: Automation;
  /** Extra number setting (delay or stamps left). */
  setting?: { label: string; unit: string; min: number; max: number };
  /** Only the message can be changed (the wallet shows the shop name as title). */
  messageOnly?: boolean;
  note?: string;
  variables: string;
};

export const AUTOMATIONS: Spec[] = [
  {
    key: "birthday",
    icon: Cake,
    name: "Joyeux anniversaire",
    about: "Un message le jour de l’anniversaire du client.",
    defaults: { enabled: true, title: "Joyeux anniversaire 🎂", message: "Joyeux anniversaire {firstName} ! Passez nous voir, une petite attention vous attend 🎁" },
    variables: "{firstName} (prénom)",
  },
  {
    key: "inactivity",
    icon: AlarmClock,
    name: "Relance d’inactivité",
    about: "Reconquérir un client qui n’est pas venu depuis un moment.",
    defaults: { enabled: false, title: "Vous nous manquez 💜", message: "Ça fait un moment {firstName} ! Revenez profiter de vos avantages fidélité.", value: 30 },
    setting: { label: "Jours d’inactivité", unit: "jours", min: 7, max: 365 },
    variables: "{firstName} (prénom)",
  },
  {
    key: "nearReward",
    icon: Stamp,
    name: "Proche de la récompense",
    about: "Encourager quand il ne reste que quelques tampons.",
    defaults: { enabled: false, title: "Plus que quelques tampons ☕", message: "Bientôt une récompense {firstName} ! Votre carte est presque complète.", value: 2 },
    setting: { label: "Tampons restants", unit: "tampons", min: 1, max: 10 },
    variables: "{firstName} (prénom)",
  },
  {
    key: "newStamp",
    icon: CircleCheck,
    name: "Nouveau tampon",
    about: "Remercier le client à chaque passage enregistré.",
    defaults: { enabled: true, title: "Merci de votre visite ✨", message: "Merci {firstName} ! Vous avez reçu {earned} ({balance})." },
    variables: "{firstName} (prénom), {earned} (gagné), {balance} (solde)",
  },
  {
    key: "rewardUnlocked",
    icon: Gift,
    name: "Récompense débloquée",
    about: "Prévenir le client dès que sa carte est complète.",
    defaults: { enabled: true, title: "Carte complète 🎁", message: "Bravo {firstName}, votre carte est complète ! Une récompense vous attend." },
    variables: "{firstName} (prénom)",
  },
  {
    key: "nearby",
    icon: MapPin,
    name: "À proximité",
    about: "Le message affiché sur l’écran verrouillé quand le client passe près de votre commerce.",
    defaults: { enabled: true, title: "", message: "Vous êtes tout près ! Votre carte de fidélité est prête, vos avantages vous attendent." },
    messageOnly: true,
    note: "Le wallet affiche le nom de votre commerce comme titre : seul le message se personnalise. Désactiver cette automatisation retire la géolocalisation des cartes. Sur Google Wallet, le texte est géré par Google.",
    variables: "{location} (nom du commerce)",
  },
];

/**
 * « À proximité » when it is on: a bordeaux and gold glow turns around the row, like a radar
 * sweep. The sweep is a spinning conic gradient behind the row, showing as a 2px ring.
 * Played imperatively so a parent that skips mount animations can't freeze it.
 */
function NearbyGlow({ children }: { children: ReactNode }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce || !scope.current) return;
    const controls = animate(scope.current, { rotate: [0, 360] }, { duration: 3.2, ease: "linear", repeat: Infinity });
    return () => controls.stop();
  }, [animate, scope, reduce]);
  return (
    <span className="relative block overflow-hidden rounded-[18px] p-[2px]">
      <span
        ref={scope}
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 aspect-square w-[160%] -translate-x-1/2 -translate-y-1/2"
        style={{ background: "conic-gradient(from 0deg, #7b1f1f, #d99a2b, #f3e2bd, #d99a2b, #7b1f1f)" }}
      />
      {/* Solid backing, so the row's see-through hover colour doesn't show the gradient. */}
      <span className="relative block rounded-[16px] bg-card2 [&>button]:w-full">{children}</span>
    </span>
  );
}

const TITLE_MAX = 54;
const MESSAGE_MAX = 156;

export const automationOf = (p: Program, spec: Spec): Automation => ({ ...spec.defaults, ...p.automations?.[spec.key] });

// Remounted (key) per programme + automation, so the draft starts from the saved values.
function Editor({ program, spec }: { program: Program; spec: Spec }) {
  const { saveAutomation } = useDashboard();
  const saved = automationOf(program, spec);
  const [draft, setDraft] = useState(saved);
  const changed = draft.title !== saved.title || draft.message !== saved.message || draft.value !== saved.value;
  const valid = draft.message.trim() && (spec.messageOnly || draft.title.trim());

  return (
    <Panel>
      <div className="mb-[14px] flex items-start gap-[10px]">
        <span className="flex size-[40px] shrink-0 items-center justify-center rounded-[12px] bg-card2">
          <spec.icon className="size-[18px]" />
        </span>
        <div>
          <div className="flex flex-wrap items-center gap-[6px]">
            <h3 className="font-heading text-[19px] leading-[22px]">{spec.name}</h3>
            <span className={cn("rounded-[6px] px-[6px] py-[2px] text-[10.5px] font-medium", saved.enabled ? "bg-sage text-olive-dark" : "bg-tile text-ink/60")}>
              {saved.enabled ? "Activé" : "Inactif"}
            </span>
          </div>
          <p className="mt-[2px] text-[12.5px] text-ink/60">{spec.about}</p>
        </div>
      </div>

      {spec.note && <p className="mb-[12px] rounded-[12px] bg-card2 px-[11px] py-[9px] text-[12px] text-ink/60">{spec.note}</p>}

      {!spec.messageOnly && (
        <label className="mb-[10px] block">
          <span className="mb-[4px] flex justify-between px-[2px] text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase">
            Titre <span className="tracking-normal">{draft.title.length}/{TITLE_MAX}</span>
          </span>
          <input
            maxLength={TITLE_MAX}
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            className="h-[42px] w-full rounded-[12px] bg-card2 px-[12px] text-[14px] font-semibold outline-none focus:ring-1 focus:ring-bordeaux/40"
          />
        </label>
      )}
      <label className="block">
        <span className="mb-[4px] flex justify-between px-[2px] text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase">
          Message <span className="tracking-normal">{draft.message.length}/{MESSAGE_MAX}</span>
        </span>
        <textarea
          maxLength={MESSAGE_MAX}
          value={draft.message}
          onChange={(e) => setDraft({ ...draft, message: e.target.value })}
          className="h-[96px] w-full resize-none rounded-[12px] bg-card2 px-[12px] py-[10px] text-[14px] font-medium outline-none focus:ring-1 focus:ring-bordeaux/40"
        />
      </label>

      {spec.setting && (
        <label className="mt-[10px] block">
          <span className="mb-[4px] block px-[2px] text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase">{spec.setting.label}</span>
          <span className="flex items-center gap-[8px]">
            <input
              type="number"
              min={spec.setting.min}
              max={spec.setting.max}
              value={draft.value ?? ""}
              onChange={(e) => setDraft({ ...draft, value: Math.max(spec.setting!.min, Math.min(spec.setting!.max, Number(e.target.value) || spec.setting!.min)) })}
              className="h-[42px] w-[100px] rounded-[12px] bg-card2 px-[12px] text-[14px] font-semibold outline-none focus:ring-1 focus:ring-bordeaux/40"
            />
            <span className="text-[13px] text-ink/60">{spec.setting.unit}</span>
          </span>
        </label>
      )}

      <p className="mt-[8px] px-[2px] text-[11.5px] text-ink/50">Variables : {spec.variables}</p>

      <div className="mt-[14px] flex flex-col gap-[6px]">
        {saved.enabled && changed && (
          <button
            disabled={!valid}
            onClick={() => saveAutomation(program.id, spec.key, draft)}
            className="h-[44px] rounded-[14px] bg-bordeaux text-[14.5px] font-semibold text-cream hover:bg-bordeaux/90 disabled:opacity-40"
          >
            Enregistrer les modifications
          </button>
        )}
        <button
          disabled={!valid}
          onClick={() => saveAutomation(program.id, spec.key, { ...draft, enabled: !saved.enabled })}
          className={cn(
            "h-[44px] rounded-[14px] text-[14.5px] font-semibold transition-colors disabled:opacity-40",
            saved.enabled ? "bg-card2 hover:bg-tile" : "bg-green text-cream hover:bg-green/90",
          )}
        >
          {saved.enabled ? "Désactiver" : "Activer"}
        </button>
      </div>
    </Panel>
  );
}

/**
 * The automations a programme offers: a Cashback card has no stamps to count or card to fill;
 * a Points card has no stamps either, but its threshold works like a full card; a Réduction card has neither.
 */
export function automationsFor(type: Program["type"]): Spec[] {
  if (type === "Tampons") return AUTOMATIONS;
  return AUTOMATIONS.filter((a) => a.key !== "nearReward" && (type === "Points" || a.key !== "rewardUnlocked")).map((a) =>
    a.key === "newStamp"
      ? { ...a, name: "Nouvel achat", about: "Remercier le client à chaque achat enregistré." }
      : a.key === "rewardUnlocked"
        ? { ...a, name: "Palier atteint", about: "Prévenir le client dès qu’il a assez de points pour son cadeau." }
        : a,
  );
}

export function AutomationsTab({ switcher }: { switcher: React.ReactNode }) {
  const { programs } = useDashboard();
  const [programId, setProgramId] = useState(programs[0]?.id);
  const [key, setKey] = useState<AutomationKey>("birthday");
  const program = programs.find((p) => p.id === programId) ?? programs[0];
  const spec = AUTOMATIONS.find((a) => a.key === key)!;

  return (
    <div className="grid flex-1 grid-cols-1 gap-[12px] lg:grid-cols-[370fr_594fr_472fr]">
      <Panel>
        <PanelTitle eyebrow="Programme" title="Fidélité" size="lg" />
        {switcher}
        <div className="flex flex-col gap-[7px]">
          {programs.map((p) => (
            <button
              key={p.id}
              onClick={() => setProgramId(p.id)}
              className={cn("flex items-center gap-[10px] rounded-[16px] p-[10px] text-left transition-colors", p.id === program?.id ? "bg-tile" : "bg-card2 hover:bg-tile/60")}
            >
              <span className="flex size-[44px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-cream">
                {p.design?.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- user-uploaded data URL
                  <img src={p.design.logo} alt="" className="size-full object-contain" />
                ) : (
                  <Image src={withBase("/sites/ninaapp/nina-head.png")} alt="" width={147} height={132} className="w-[85%] object-contain" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.4px] font-semibold">{p.name}</span>
                <span className="block truncate text-[12px] text-ink/60">{p.description || p.type}</span>
              </span>
              {p.id === program?.id && <Check className="size-[16px] text-ink/60" />}
            </button>
          ))}
        </div>
      </Panel>

      {program ? (
        <>
          <Panel>
            <PanelTitle eyebrow={program.name} title="Automatisations" size="lg" badge={<span className="rounded-[8px] bg-card2 px-[8px] py-[3px] text-[11.5px]">{automationsFor(program.type).length} disponibles</span>} />
            <p className="-mt-[4px] mb-[12px] text-[12.8px] text-ink/60">
              Ces notifications partent toutes seules vers vos membres quand l’événement se produit. Sélectionnez-en une pour la personnaliser et l’activer.
            </p>
            <div className="flex max-h-[430px] flex-col gap-[8px] overflow-y-auto pr-[2px]">
              {automationsFor(program.type).map((a) => {
                const state = automationOf(program, a);
                const row = (
                  <button
                    key={a.key}
                    onClick={() => setKey(a.key)}
                    className={cn("flex items-center gap-[11px] rounded-[16px] p-[11px] text-left transition-colors", a.key === key ? "bg-tile" : "bg-card2 hover:bg-tile/60")}
                  >
                    <span className="flex size-[36px] shrink-0 items-center justify-center rounded-[11px] bg-cream">
                      <a.icon className="size-[16px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold">{a.name}</span>
                      <span className="block truncate text-[12px] text-ink/60">{state.enabled ? state.message : a.about}</span>
                    </span>
                    {state.enabled && <span className="shrink-0 rounded-[6px] bg-sage px-[6px] py-[2px] text-[10.5px] font-medium text-olive-dark">Activé</span>}
                  </button>
                );
                return a.key === "nearby" && state.enabled ? <NearbyGlow key={a.key}>{row}</NearbyGlow> : row;
              })}
            </div>
            <Eyebrow className="mt-[12px] text-[10.5px] text-ink/45">L’envoi réel sur les téléphones arrivera avec les vrais passes Wallet.</Eyebrow>
          </Panel>
          <Editor key={`${program.id}-${key}`} program={program} spec={spec} />
        </>
      ) : (
        <Panel className="flex items-center justify-center text-center text-[13px] text-ink/60 lg:col-span-2">
          Créez un programme de fidélité pour configurer des notifications automatiques.
        </Panel>
      )}
    </div>
  );
}
