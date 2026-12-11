"use client";

import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, CircleHelp, ImageUp, Minus, Plus, Repeat, Trash2, Wand2, X } from "lucide-react";
import {
  DEFAULT_DESIGN,
  DesignedPass,
  DesignedPassBack,
  QUICK_ACTIONS,
  type WalletView,
} from "@/components/sites/dashboard/designed-pass";
import { PROGRAM_TYPES, ProgramTypeGuide, TYPE_COLOR } from "@/components/sites/dashboard/program-type-guide";
import { useDashboard, type PassDesign, type PointReward, type Program, type ProgramType, type VipSettings } from "@/components/sites/dashboard/store";
import { cn } from "@/lib/utils";
import { withBase } from "@/lib/base-path";
import { LogoEditor, readImage } from "@/components/sites/dashboard/logo-cropper";
import { StampStyleEditor } from "@/components/sites/dashboard/stamp-style-editor";
import { TiltCard } from "@/components/sites/dashboard/tilt-card";
import { FlipCard } from "@/components/sites/dashboard/flip-card";
import { DEFAULT_VIP, vipPerks, vipPerkText, vipRule } from "@/lib/vip";
import { referralRewards } from "@/lib/referral";
import { cashbackReferral, discountReferral, isPurchaseProgram, noStamps, pointsPerEuro, pointsReferral } from "@/lib/purchases";
import { TipNote } from "@/components/sites/dashboard/tip-note";
import { TYPE_PASS_COLORS, inkOn } from "@/lib/pass-design";
import { effectBackground, PASS_EFFECTS } from "@/lib/pass-effects";
import type { PassEffect } from "@/components/sites/dashboard/store";

// Full-page loyalty programme wizard, used to create (/programmes/nouveau) and
// to edit (/programmes/<id>/modifier, which skips the type step): 13 steps on
// the left, live wallet pass preview on the right, then a review screen and a
// "published" screen.

/** « Effet de fond » tiles in the « Fond du bandeau » step: each drawn on the chosen strip colour. */
function EffectPicker({ value, bandColor, onChange }: { value: PassEffect; bandColor: string; onChange: (e: PassEffect) => void }) {
  return (
    <div className="w-full">
      <p className="mb-[2px] text-left text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase">Effet de fond</p>
      <p className="mb-[8px] text-left text-[11.5px] text-ink/55">Un motif derrière les tampons (Apple n’autorise qu’une couleur unie sur le reste de la carte).</p>
      <div className="grid grid-cols-3 gap-[8px]">
        {PASS_EFFECTS.map((fx) => {
          const active = value === fx.value;
          return (
            <button
              key={fx.value}
              type="button"
              onClick={() => onChange(fx.value)}
              className={cn("overflow-hidden rounded-[14px] text-left ring-2 transition", active ? "ring-bordeaux" : "ring-transparent hover:ring-tile")}
            >
              <span
                className="block h-[54px]"
                style={{ backgroundColor: bandColor, backgroundImage: effectBackground(fx.value, inkOn(bandColor), 120, 60), backgroundSize: "cover" }}
              />
              <span className={cn("block px-[8px] py-[5px] text-[12px] font-semibold", active ? "bg-bordeaux text-cream" : "bg-card2")}>{fx.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const STEPS = [
  { title: "Type de programme", heading: "Choisissez un type de programme", sub: "Tampons, cashback, réduction ou points" },
  { title: "Informations", heading: "Nommez votre programme", sub: "Le titre affiché sur le pass" },
  { title: "Objectif", heading: "", sub: "" },
  { title: "Expiration", heading: "Choisissez un délai d’expiration", sub: "Nombre de jours sans visite avant remise à zéro" },
  { title: "Parrainage", heading: "Activez le parrainage", sub: "Vos clients invitent leurs proches, et chacun reçoit une récompense" },
  { title: "Logo", heading: "Ajoutez votre logo", sub: "Affiché en haut du pass" },
  { title: "Couleur de fond", heading: "Choisissez la couleur du pass", sub: "Fond de la carte dans le téléphone" },
  { title: "Fond du bandeau", heading: "Choisissez le fond du bandeau", sub: "Couleur et effet, ou image, derrière les tampons" },
  { title: "Icônes tampons", heading: "Choisissez vos tampons", sub: "Forme, tampon et récompense" },
  { title: "Statut VIP", heading: "Récompensez vos meilleurs clients", sub: "Après combien de visites, et ce qu’ils gagnent" },
  { title: "Champs du pass", heading: "Organisez les champs du pass", sub: "Les informations visibles sur la carte" },
  { title: "Contenu verso", heading: "Ajoutez un message au verso", sub: "Horaires, réseaux sociaux et remerciement" },
  { title: "Affiche iOS 27", heading: "Passez en grand format", sub: "L’affichage plein écran des nouveaux iPhone" },
  { title: "Actions rapides", heading: "Ajoutez des actions rapides", sub: "Deux raccourcis sous le pass sur iOS 27" },
  // Points programmes only; shown right after « Points par euro » (see ORDER).
  { title: "Récompenses", heading: "Choisissez vos récompenses", sub: "Les lots et leur coût en points" },
];
/** Step indexes in the order they are shown: « Récompenses » (14) comes after the goal step,
 * and « Fond du bandeau » (7) before « Couleur de fond » (6). */
const ORDER = [0, 1, 2, 14, 3, 4, 5, 7, 6, 8, 9, 10, 11, 12, 13];
const REWARDS_STEP = 14;

const GOAL: Record<ProgramType, { step: string; heading: string; min: number; max: number; initial: number; unit: string; help: (n: number) => string }> = {
  Tampons: {
    step: "Nombre de tampons",
    heading: "Sélectionnez un nombre de tampons",
    min: 3,
    max: 15,
    initial: 10,
    unit: "tampons",
    help: (n) => `Votre client collecte ${n} tampons — la ${n + 1}e visite est offerte 🎁`,
  },
  Points: {
    step: "Points par euro",
    heading: "Définissez vos points",
    min: 50,
    max: 2000,
    initial: 250,
    unit: "points",
    help: (n) => `À ${n} points, le client échange ses points contre un cadeau 🎁`,
  },
  Cashback: {
    step: "Taux de cashback",
    heading: "Choisissez le taux de cashback",
    min: 1,
    max: 20,
    initial: 5,
    unit: "%",
    help: (n) => `Pour 20 € d’achat, ${((20 * n) / 100).toFixed(2).replace(".", ",")} € tombent dans la cagnotte du client`,
  },
  Réduction: {
    step: "Montant de la réduction",
    heading: "Choisissez la réduction",
    min: 1,
    max: 50,
    initial: 10,
    unit: "%",
    help: (n) => `Vos membres paient ${n} % de moins à chaque achat`,
  },
};

/** « Suggérer » ideas: a programme name and the description that goes with it. */
const NAME_IDEAS: Record<ProgramType, { name: string; description: string }[]> = {
  Tampons: [
    { name: "Carte café", description: "Un tampon à chaque passage, un café offert quand la carte est pleine." },
    { name: "Le 11e offert", description: "Collectez vos tampons : la visite suivante vous est offerte." },
    { name: "Carte des habitués", description: "Merci de votre fidélité : chaque visite vous rapproche d’un cadeau." },
  ],
  Points: [
    { name: "Club points", description: "Gagnez des points à chaque achat et échangez-les contre des cadeaux." },
    { name: "Mes points gourmands", description: "Chaque achat vous rapporte des points gourmands à dépenser chez nous." },
    { name: "Le club fidélité", description: "Cumulez des points et profitez de récompenses réservées aux membres." },
  ],
  Cashback: [
    { name: "Ma cagnotte", description: "Une partie de chaque achat revient dans votre cagnotte." },
    { name: "Cagnotte du quartier", description: "Vos achats alimentent votre cagnotte, à utiliser quand vous voulez." },
    { name: "Le cashback maison", description: "Récupérez un pourcentage de vos achats à chaque passage." },
  ],
  Réduction: [
    { name: "Carte privilège", description: "Une remise sur tous vos achats, réservée aux membres." },
    { name: "Membre −10 %", description: "Présentez votre carte et profitez d’une remise sur vos achats." },
    { name: "Carte VIP", description: "Des avantages exclusifs à chaque visite, rien que pour vous." },
  ],
};

const BG_PRESETS = ["#e8c98f", "#7b1f1f", "#201e1d", "#f0e2cf", "#a8b98a", "#d98c7a", "#d99a2b", "#e9a6e8", "#9ec5f0"];
const BANNER_PRESETS = ["#f3e2bd", "#fbf4eb", "#7b1f1f", "#201e1d", "#e1e8d2", "#f2c7b8"];
const FIELD_OPTIONS = ["Membre", "Tampons", "Membre n°", "Prochaine récompense", "Membre depuis", "Visites", "Programme", "Expiration"];

const BACK_INPUTS: [keyof PassDesign["back"], string, string][] = [
  ["phone", "Téléphone", "+33 6 12 34 56 78"],
  ["booking", "Réservation / commande", "Lien de réservation"],
  ["website", "Site web", "monsite.fr"],
  ["google", "Fiche Google", "Lien Google"],
  ["facebook", "Facebook", "facebook.com/…"],
  ["instagram", "Instagram", "instagram.com/…"],
  ["linkedin", "LinkedIn", "linkedin.com/…"],
  ["twitter", "X / Twitter", "x.com/…"],
];

const inputCls =
  "h-[44px] w-full rounded-[13px] bg-card2 px-[12px] text-[14.5px] font-semibold outline-none placeholder:font-medium placeholder:text-ink/40 focus:ring-1 focus:ring-bordeaux/40";

/** The goal number rolls like a counter: up when it grows, down when it shrinks. */
function RollingNumber({ value, label }: { value: number; label?: string }) {
  const previous = useRef(value);
  const up = value >= previous.current;
  useEffect(() => {
    previous.current = value;
  }, [value]);
  return (
    <span className="relative inline-flex overflow-hidden align-bottom">
      <AnimatePresence mode="popLayout" initial={false} custom={up}>
        <motion.span
          key={label ?? value}
          custom={up}
          variants={{ enter: (u: boolean) => ({ y: u ? "70%" : "-70%", opacity: 0 }), exit: (u: boolean) => ({ y: u ? "-70%" : "70%", opacity: 0 }) }}
          initial="enter"
          animate={{ y: "0%", opacity: 1 }}
          exit="exit"
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block"
        >
          {label ?? value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** Small 1-of-n picker (VIP bonus stamps, discount). */
function Choice<T extends number>({ value, options, onChange, format, label }: { value: T; options: T[]; onChange: (v: T) => void; format: (v: T) => string; label: string }) {
  return (
    <span role="radiogroup" aria-label={label} className="flex rounded-full bg-cream p-[3px]">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={value === o}
          onClick={() => onChange(o)}
          className={cn("h-[30px] min-w-[44px] rounded-full px-[8px] text-[13px] font-semibold transition-colors", value === o ? "bg-bordeaux text-cream" : "text-ink/50 hover:text-ink")}
        >
          {format(o)}
        </button>
      ))}
    </span>
  );
}

const PERK_HELP: Record<VipSettings["perk"], string> = {
  bonus: "Chaque nouvelle carte commence avec des tampons offerts.",
  double: "Chaque visite rapporte 2 tampons.",
  discount: "Affichée sur leur carte, à appliquer en caisse.",
  custom: "Écrivez l’avantage, il s’affiche sur leur carte.",
  none: "Juste l’étoile et la mention VIP sur la carte.",
};

/** « Statut VIP » step: after how many visits a customer becomes VIP, and their perk. */
function VipStep({ vip, type, goal, onChange }: { vip: VipSettings; type: ProgramType; goal: number; onChange: (patch: Partial<VipSettings>) => void }) {
  const perkText = vipPerkText(vip, type);
  return (
    <div className="flex w-full max-w-[360px] flex-col gap-[12px]">
      <Toggle on={vip.enabled} onChange={(v) => onChange({ enabled: v })} title="Activer le statut VIP" text="Vos meilleurs clients reçoivent une étoile sur leur carte et un avantage." />
      {vip.enabled && (
        <>
          <div className="rounded-[18px] bg-card2 p-[16px] text-center">
            <Label>Devenir VIP après</Label>
            <p className="font-heading text-[46px] leading-[50px]">
              <RollingNumber value={vip.visits} />
              <span className="ml-[6px] text-[24px] text-ink/50">visites</span>
            </p>
            <input type="range" min={5} max={100} value={vip.visits} onChange={(e) => onChange({ visits: Number(e.target.value) })} className="mt-[8px] w-full accent-bordeaux" aria-label="Nombre de visites pour devenir VIP" />
            <div className="mt-[8px] flex flex-wrap justify-center gap-[6px]">
              {[10, 20, 30, 50].map((v) => (
                <button key={v} type="button" onClick={() => onChange({ visits: v })} className={cn("rounded-full px-[12px] py-[5px] text-[12.5px] font-semibold", vip.visits === v ? "bg-bordeaux text-cream" : "bg-cream hover:bg-tile")}>
                  {v} visites
                </button>
              ))}
            </div>
            {type === "Tampons" && goal > 0 && (
              <p className="mt-[10px] text-[12.5px] text-ink/55">
                Soit {Math.round((vip.visits / goal) * 10) / 10} carte{vip.visits / goal >= 2 ? "s" : ""} complète{vip.visits / goal >= 2 ? "s" : ""} de {goal} tampons.
              </p>
            )}
          </div>

          <div role="radiogroup" aria-label="Avantage des clients VIP" className="flex flex-col gap-[6px]">
            <Label>Leur avantage</Label>
            {vipPerks(type).map(([perk, perkLabel]) => {
              const on = vip.perk === perk;
              return (
                <div key={perk} className={cn("rounded-[16px] p-[12px] text-left transition-colors", on ? "bg-card2 ring-2 ring-bordeaux" : "bg-card2/70 hover:bg-card2")}>
                  <button type="button" role="radio" aria-checked={on} onClick={() => onChange({ perk })} className="flex w-full items-start gap-[10px] text-left">
                    <span className={cn("mt-[3px] flex size-[16px] shrink-0 items-center justify-center rounded-full ring-2", on ? "ring-bordeaux" : "ring-ink/25")}>
                      {on && <span className="size-[8px] rounded-full bg-bordeaux" />}
                    </span>
                    <span className="flex-1">
                      <span className="block text-[14px] font-semibold">
                        {perkLabel}
                        {(perk === "bonus" || (noStamps(type) && perk === "double")) && (
                          <span className="ml-[6px] rounded-full bg-gold/25 px-[7px] py-[1px] text-[11px] text-gold">Conseillé</span>
                        )}
                      </span>
                      <span className="mt-[2px] block text-[12px] text-ink/55">{type === "Cashback" && perk === "double" ? "Chaque achat remplit leur cagnotte deux fois plus vite." : type === "Points" && perk === "double" ? "Chaque euro dépensé leur rapporte deux fois plus de points." : type === "Réduction" && perk === "double" ? "Leur réduction est doublée sur chaque achat (50 % maximum)." : type === "Réduction" && perk === "discount" ? "Une réduction plus forte que celle des autres membres." : PERK_HELP[perk]}</span>
                    </span>
                  </button>
                  {on && perk === "bonus" && (
                    <div className="mt-[10px] flex items-center justify-between gap-[8px] pl-[26px]">
                      <span className="text-[12.5px] text-ink/60">Tampons offerts</span>
                      <Choice label="Tampons offerts" value={vip.bonusStamps ?? 1} options={[1, 2, 3]} onChange={(v) => onChange({ bonusStamps: v })} format={(v) => `+${v}`} />
                    </div>
                  )}
                  {on && perk === "discount" && (
                    <div className="mt-[10px] flex items-center justify-between gap-[8px] pl-[26px]">
                      <span className="text-[12.5px] text-ink/60">Remise</span>
                      <Choice label="Remise" value={vip.discount ?? 10} options={[5, 10, 15, 20]} onChange={(v) => onChange({ discount: v })} format={(v) => `−${v} %`} />
                    </div>
                  )}
                  {on && perk === "custom" && (
                    <input
                      value={vip.text ?? ""}
                      maxLength={80}
                      onChange={(e) => onChange({ text: e.target.value })}
                      placeholder="Ex. Café offert le mardi"
                      className={cn(inputCls, "mt-[10px] bg-cream")}
                    />
                  )}
                </div>
              );
            })}
          </div>

          <p className="text-center text-[12.5px] leading-[17px] text-ink/55">
            Sur leur carte : <strong className="text-ink/75">⭐ VIP</strong> en haut à droite, une étoile dorée sur le bandeau
            {perkText ? <>, et « {perkText} » au verso.</> : "."}
          </p>
        </>
      )}
    </div>
  );
}

function Label({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <span className="mb-[5px] flex items-center justify-between px-[2px]">
      <span className="text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase">{children}</span>
      {aside}
    </span>
  );
}

function Toggle({ on, onChange, title, text }: { on: boolean; onChange: (v: boolean) => void; title: string; text: string }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="flex w-full max-w-[340px] items-center gap-[14px] rounded-[16px] bg-card2 p-[14px] text-left">
      <span className="flex-1">
        <span className="block text-[14px] font-semibold">{title}</span>
        <span className="mt-[2px] block text-[12px] text-ink/55">{text}</span>
      </span>
      <span className={cn("flex h-[26px] w-[44px] shrink-0 items-center rounded-full p-[3px] transition-colors", on ? "bg-bordeaux" : "bg-tile")}>
        <motion.span layout className={cn("size-[20px] rounded-full bg-cream shadow", on && "ml-auto")} transition={{ type: "spring", stiffness: 500, damping: 32 }} />
      </span>
    </button>
  );
}

/** "Le parrain reçoit / Le filleul reçoit": 0 to 3 bonus stamps. */
function RewardPicker({ title, text, value, onChange }: { title: string; text: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex w-full items-center gap-[12px] rounded-[16px] bg-card2 p-[14px] text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold">{title}</span>
        <span className="mt-[2px] block text-[12px] text-ink/55">{text}</span>
      </span>
      <span role="radiogroup" aria-label={`${title} (tampons)`} className="flex shrink-0 rounded-full bg-cream p-[3px]">
        {[0, 1, 2, 3].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} tampon${n > 1 ? "s" : ""}`}
            onClick={() => onChange(n)}
            className={cn("size-[32px] rounded-full text-[14px] font-semibold transition-colors", value === n ? "bg-bordeaux text-cream" : "text-ink/45 hover:text-ink")}
          >
            {n}
          </button>
        ))}
      </span>
    </div>
  );
}

/** One amount typed freely (euros or points), kept as text while typing so it can be emptied. */
function AmountField({ label, value, unit, max, onChange, min = 0 }: { label: string; value: number; unit: string; max: number; onChange: (n: number) => void; min?: number }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText((t) => (Number(t || 0) === value ? t : String(value))), [value]);
  return (
    <div className="min-w-0">
      <Label>{label}</Label>
      <label className="flex h-[52px] items-center gap-[6px] rounded-[16px] bg-card2 px-[14px] focus-within:ring-2 focus-within:ring-bordeaux/40">
        <input
          inputMode="numeric"
          value={text}
          aria-label={`${label} (${unit})`}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
            const n = Math.min(max, Number(digits || 0));
            setText(digits === "" ? "" : String(n));
            onChange(Math.max(min, n));
          }}
          className="min-w-0 flex-1 bg-transparent font-heading text-[22px] outline-none"
        />
        <span className="text-[15px] font-semibold text-ink/45">{unit}</span>
      </label>
    </div>
  );
}

/** « Récompenses » step of a Points programme: each gift and its cost in points (1 to 6 gifts). */
function RewardsStep({ rewards, onChange }: { rewards: PointReward[]; onChange: (list: PointReward[]) => void }) {
  const update = (id: string, patch: Partial<PointReward>) => onChange(rewards.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const next = Math.max(0, ...rewards.map((r) => r.cost));
  return (
    <div className="flex w-full max-w-[380px] flex-col gap-[10px]">
      {rewards.map((r, i) => (
        <div key={r.id} className="grid grid-cols-[1fr_118px_auto] items-end gap-[8px] rounded-[18px] bg-ink/[0.07] p-[10px] text-left">
          <div className="min-w-0">
            <Label>Récompense</Label>
            <input
              value={r.name}
              maxLength={40}
              onChange={(e) => update(r.id, { name: e.target.value })}
              placeholder={["Café offert", "Dessert offert", "Repas offert", "Cadeau surprise"][i] ?? "Cadeau"}
              aria-label={`Récompense ${i + 1}`}
              className="h-[48px] w-full rounded-[14px] bg-cream px-[12px] text-[15px] font-semibold outline-none placeholder:text-ink/35 focus:ring-2 focus:ring-bordeaux/40"
            />
          </div>
          <div className="[&_label]:h-[48px] [&_label]:bg-cream">
            <AmountField label="Coût" value={r.cost} unit="pts" min={1} max={100000} onChange={(n) => update(r.id, { cost: n })} />
          </div>
          <button
            type="button"
            aria-label={`Supprimer la récompense ${i + 1}`}
            disabled={rewards.length <= 1}
            onClick={() => onChange(rewards.filter((x) => x.id !== r.id))}
            className="flex size-[48px] items-center justify-center rounded-[14px] bg-cream text-ink/50 hover:text-bordeaux disabled:opacity-35"
          >
            <Trash2 className="size-[17px]" />
          </button>
        </div>
      ))}
      {rewards.length < 6 && (
        <button
          type="button"
          onClick={() => onChange([...rewards, { id: `r${Date.now().toString(36)}`, name: "", cost: next ? next * 2 : 100 }])}
          className="flex h-[48px] items-center justify-center gap-[8px] rounded-[16px] bg-card2 text-[14.5px] font-semibold hover:bg-tile"
        >
          <Plus className="size-[16px]" /> Ajouter une récompense
        </button>
      )}
      <p className="px-[2px] text-left text-[12.5px] leading-[17px] text-ink/55">
        Au comptoir, le client choisit la récompense à échanger dès qu’il a assez de points. Le coût est retiré de son solde.
      </p>
    </div>
  );
}

/** « Le parrain reçoit / Le filleul reçoit », side by side, with what it means underneath. */
function ReferralAmounts({ unit, max, referrer, referee, onReferrer, onReferee, note }: { unit: string; max: number; referrer: number; referee: number; onReferrer: (n: number) => void; onReferee: (n: number) => void; note: string }) {
  return (
    <div className="w-full">
      <div className="grid grid-cols-2 gap-[10px]">
        <AmountField label="Le parrain reçoit" value={referrer} unit={unit} max={max} onChange={onReferrer} />
        <AmountField label="Le filleul reçoit" value={referee} unit={unit} max={max} onChange={onReferee} />
      </div>
      <p className="mt-[8px] px-[2px] text-left text-[12.5px] leading-[17px] text-ink/55">{note}</p>
    </div>
  );
}

/** Parrainage of a Cashback programme: euros for both, and a boosted rate during the friend's first days. */
function CashbackReferralStep({ design, rate, onChange }: { design: PassDesign; rate: number; onChange: (patch: Partial<PassDesign>) => void }) {
  const ref = cashbackReferral(design);
  const boostOptions = [...new Set([rate * 2, rate + 5, rate + 10].map((r) => Math.min(50, r)))].filter((r) => r > rate);
  return (
    <>
      <ReferralAmounts
        unit="€"
        max={50}
        referrer={ref.referrer}
        referee={ref.referee}
        onReferrer={(n) => onChange({ referrerCredit: n })}
        onReferee={(n) => onChange({ refereeCredit: n })}
        note="Montant crédité dans la cagnotte, en plus du cashback de l’achat. Ajouté automatiquement au premier achat de l’ami : pour le parrain à chaque ami, et pour le filleul."
      />
      <Toggle
        on={ref.boost > rate}
        onChange={(v) => onChange({ refereeBoost: v ? boostOptions[0] ?? rate : 0 })}
        title="Taux boosté pour le filleul"
        text="Ses achats remplissent sa cagnotte plus vite pendant ses premiers jours."
      />
      {ref.boost > rate && (
        <div className="flex w-full flex-col gap-[10px] rounded-[16px] bg-card2 p-[14px]">
          <div className="flex items-center justify-between gap-[8px]">
            <span className="text-[13px] font-semibold">Taux</span>
            <Choice label="Taux boosté" value={ref.boost} options={[...new Set([...boostOptions, ref.boost])].sort((a, b) => a - b)} onChange={(v) => onChange({ refereeBoost: v })} format={(v) => `${v} %`} />
          </div>
          <div className="flex items-center justify-between gap-[8px]">
            <span className="text-[13px] font-semibold">Pendant</span>
            <Choice label="Durée du taux boosté" value={ref.boostDays} options={[...new Set([7, 30, 60, ref.boostDays])].sort((a, b) => a - b)} onChange={(v) => onChange({ refereeBoostDays: v })} format={(v) => `${v} j`} />
          </div>
          <p className="text-[12px] text-ink/60">
            Pendant {ref.boostDays} jours après son inscription, le filleul gagne {ref.boost} % au lieu de {rate} %.
          </p>
        </div>
      )}
    </>
  );
}

/** Parrainage of a Points programme: points for both, and doubled points during the friend's first days. */
function PointsReferralStep({ design, onChange }: { design: PassDesign; onChange: (patch: Partial<PassDesign>) => void }) {
  const ref = pointsReferral(design);
  return (
    <>
      <ReferralAmounts
        unit="pts"
        max={1000}
        referrer={ref.referrer}
        referee={ref.referee}
        onReferrer={(n) => onChange({ referrerPoints: n })}
        onReferee={(n) => onChange({ refereePoints: n })}
        note="Points ajoutés au solde, en plus de ceux de l’achat. Ajoutés automatiquement au premier achat de l’ami : pour le parrain à chaque ami, et pour le filleul."
      />
      <Toggle on={ref.double} onChange={(v) => onChange({ refereeDoublePoints: v })} title="Points doublés pour le filleul" text="Chaque euro lui rapporte deux fois plus de points pendant ses premiers jours." />
      {ref.double && (
        <div className="flex w-full flex-col gap-[10px] rounded-[16px] bg-card2 p-[14px]">
          <div className="flex items-center justify-between gap-[8px]">
            <span className="text-[13px] font-semibold">Pendant</span>
            <Choice label="Durée des points doublés" value={ref.boostDays} options={[...new Set([7, 30, 60, ref.boostDays])].sort((a, b) => a - b)} onChange={(v) => onChange({ refereeBoostDays: v })} format={(v) => `${v} j`} />
          </div>
          <p className="text-[12px] text-ink/60">
            Pendant {ref.boostDays} jours après son inscription, chaque euro rapporte {pointsPerEuro(design) * 2} points au filleul au lieu de {pointsPerEuro(design)}.
          </p>
        </div>
      )}
    </>
  );
}

function Swatches({ value, options, onChange }: { value: string; options: string[]; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-[8px]">
      {options.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Couleur ${c}`}
          onClick={() => onChange(c)}
          className={cn("size-[34px] rounded-full ring-offset-2 ring-offset-panel transition", value.toLowerCase() === c ? "ring-2 ring-bordeaux" : "ring-1 ring-ink/10")}
          style={{ background: c }}
        />
      ))}
      <label className="relative flex size-[34px] cursor-pointer items-center justify-center overflow-hidden rounded-full bg-card2 ring-1 ring-ink/10" title="Autre couleur">
        <Plus className="size-[15px]" />
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
    </div>
  );
}

function Select<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <span className="relative block flex-1">
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className={cn(inputCls, "appearance-none pr-[30px]")}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-[14px] right-[10px] size-[16px]" />
    </span>
  );
}

// Shrinks an uploaded image so it fits in the browser's storage.
function Upload({ label, hint, value, onChange, maxW, maxH, wide }: { label: string; hint: string; value?: string; onChange: (v?: string) => void; maxW: number; maxH: number; wide?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  return (
    <div className="w-full max-w-[340px]">
      <button
        type="button"
        onClick={() => input.current?.click()}
        className={cn("flex w-full flex-col items-center justify-center gap-[8px] rounded-[18px] border-2 border-dashed border-ink/20 bg-card2 p-[16px] hover:border-bordeaux/50", wide ? "min-h-[130px]" : "min-h-[170px]")}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element -- user-uploaded data URL
          <img src={value} alt="" className={cn("object-contain", wide ? "max-h-[110px] w-full rounded-[10px] object-cover" : "max-h-[90px] max-w-[220px]")} />
        ) : (
          <ImageUp className="size-[34px] text-ink/40" />
        )}
        <span className="text-[13.5px] font-semibold">{value ? "Changer l’image" : label}</span>
        <span className="max-w-[260px] text-center text-[11.5px] text-ink/55">{hint}</span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            setError("");
            onChange(await readImage(file, maxW, maxH));
          } catch {
            setError("Image illisible, essayez un PNG ou un JPG.");
          }
        }}
      />
      {value && (
        <button type="button" onClick={() => onChange(undefined)} className="mx-auto mt-[8px] flex items-center gap-[5px] text-[12.5px] font-semibold text-ink/55 hover:text-bordeaux">
          <Trash2 className="size-[13px]" /> Retirer l’image
        </button>
      )}
      {error && <p className="mt-[6px] text-center text-[12px] text-bordeaux">{error}</p>}
    </div>
  );
}

export function ProgramWizard({ editId }: { editId?: string }) {
  const { programs, hydrated } = useDashboard();
  if (!editId) return <Wizard />;
  if (!hydrated) return null;
  const program = programs.find((p) => p.id === editId);
  if (!program) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-[12px] bg-cream text-ink">
        <p className="text-[14px] text-ink/60">Ce programme n’existe pas ou plus.</p>
        <a href={withBase("/dashboard/loyalty")} className="rounded-[12px] bg-bordeaux px-[16px] py-[10px] text-[14px] font-semibold text-cream">
          Retour aux programmes
        </a>
      </main>
    );
  }
  return <Wizard editing={program} />;
}

function Wizard({ editing }: { editing?: Program }) {
  const router = useRouter();
  const { addProgram, updateProgram, business, businesses, programs, hydrated } = useDashboard();
  // The very first card goes back to the dashboard, where « Pour bien démarrer » shows the next step.
  const firstCard = useRef<boolean | null>(null);
  if (hydrated && firstCard.current === null) firstCard.current = !editing && programs.length === 0;
  // Editing skips the type step, like the source.
  const first = editing ? 1 : 0;
  // A Cashback, Points or Réduction card has no stamps: its wizard skips the stamp icons step.
  // Only a Points programme has the « Récompenses » step.
  const skipped = (i: number, t: ProgramType = type) => (noStamps(t) && i === 8) || (i === REWARDS_STEP && t !== "Points");
  const visible = () => ORDER.filter((i) => i >= first && !skipped(i));
  const near = (from: number, by: 1 | -1) => visible()[visible().indexOf(from) + by] ?? from;
  const [step, setStep] = useState(first);
  const [dir, setDir] = useState(1);
  const [type, setType] = useState<ProgramType>(editing?.type ?? "Tampons");
  const [name, setName] = useState(editing?.name ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [hours, setHours] = useState(editing?.hours ?? "");
  const [goal, setGoal] = useState(editing?.stampsGoal ?? 10);
  // New programmes start with the suggested VIP rule; older ones keep theirs until the step is changed.
  const [design, setDesign] = useState<PassDesign>(editing?.design ?? { ...DEFAULT_DESIGN, vip: DEFAULT_VIP });
  const [phase, setPhase] = useState<"edit" | "review" | "published">("edit");
  const [view, setView] = useState<WalletView>("ios26");
  const [back, setBack] = useState(false);
  const [guide, setGuide] = useState(false);
  const [quitting, setQuitting] = useState(false);
  const [bannerTab, setBannerTab] = useState<"color" | "image">("color");
  const ideaIndex = useRef(0);
  const pills = useRef<HTMLDivElement>(null);

  const set = <K extends keyof PassDesign>(k: K, v: PassDesign[K]) => setDesign((d) => ({ ...d, [k]: v }));
  const g = GOAL[type];
  const last = ORDER[ORDER.length - 1];
  const businessName = business?.name ?? "Mon commerce";
  const address = business?.address || business?.city || "";
  const content = { name, type, goal, businessName, hours, description, design };
  // What the pass preview shows: the design, plus the icon being hovered in the stamp step (never saved).
  const [hover, setHover] = useState<Partial<PassDesign> | null>(null);
  // Expiration step: each new delay replays a short demo on the pass (stamps fade away, or bounce for « Jamais »).
  const [demo, setDemo] = useState<{ kind: "expire" | "keep"; id: number } | null>(null);
  const [editingDays, setEditingDays] = useState(false);
  const setDays = (d: number) => {
    set("expirationDays", d);
    setDemo({ kind: d ? "expire" : "keep", id: Date.now() });
  };
  const withHover = hover && step === 8 ? { ...content, design: { ...design, ...hover } } : content;
  const withDemo = demo && step === 3 ? { ...withHover, demo } : withHover;
  // Opening the wizard: the card comes up into place, then its stamps pop in one by one (once).
  const reduceMotion = useReducedMotion();
  const [intro, setIntro] = useState(!reduceMotion);
  useEffect(() => {
    const id = setTimeout(() => setIntro(false), 2000);
    return () => clearTimeout(id);
  }, []);
  // VIP step: the preview shows the sample member as a VIP (⭐ VIP and a gold star).
  const vip = design.vip ?? vipRule({ type, stampsGoal: goal });
  const setVip = (patch: Partial<VipSettings>) => setDesign((d) => ({ ...d, vip: { ...(d.vip ?? vipRule({ type, stampsGoal: goal })), ...patch } }));
  const withVip = step === 9 && vip.enabled ? { ...withDemo, vip: true } : withDemo;
  const shown = intro ? { ...withVip, intro } : withVip;
  const [startState] = useState(() => JSON.stringify({ type, name, description, hours, goal, design }));
  const dirty = JSON.stringify({ type, name, description, hours, goal, design }) !== startState;

  const go = (i: number) => {
    setDir(i > step ? 1 : -1);
    setStep(i);
    setHover(null);
    // Show the matching side of the pass for steps about the back or iOS 27.
    setBack(i === 11);
    if (i === 12 || i === 13) setView("ios27");
  };

  useEffect(() => {
    pills.current?.querySelector<HTMLElement>(`[data-step="${step}"]`)?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [step]);

  // Picking a type: the preview card spins round to show its new face over a halo of the type's colour.
  const [cardScope, animateCard] = useAnimate<HTMLDivElement>();
  const pickType = (t: ProgramType, button?: HTMLElement) => {
    if (!reduceMotion) {
      if (button) animateCard(button, { scale: [0.9, 1.08, 1] }, { type: "spring", stiffness: 500, damping: 14 });
      if (t !== type && cardScope.current) {
        animateCard("[data-spin]", { rotateY: [0, 360], scale: [1, 0.86, 1] }, { duration: 0.85, ease: [0.22, 1, 0.36, 1] });
        animateCard("[data-halo]", { opacity: [0, 0.75, 0], scale: [0.6, 1.25, 1.4] }, { duration: 0.9, ease: "easeOut" });
      }
    }
    setType(t);
    setGoal(GOAL[t].initial);
    // The card takes the new type's background, unless the merchant picked their own colours.
    const defaults = Object.values(TYPE_PASS_COLORS);
    setDesign((d) => {
      const banner = d.banner.kind === "color" ? d.banner.color.toLowerCase() : null;
      return {
        ...d,
        bg: defaults.some((c) => c.bg === d.bg.toLowerCase()) ? TYPE_PASS_COLORS[t].bg : d.bg,
        banner: defaults.some((c) => c.banner === banner) ? { kind: "color", color: TYPE_PASS_COLORS[t].banner } : d.banner,
      };
    });
    // No stamps to offer on a Cashback, Points or Réduction card: its VIP perk becomes the doubled advantage.
    // No « Remise permanente » on a Points card either.
    if (noStamps(t))
      setDesign((d) => (d.vip?.perk === "bonus" || (t === "Points" && d.vip?.perk === "discount") ? { ...d, vip: { ...d.vip, perk: "double" } } : d));
  };

  const quit = () => (dirty ? setQuitting(true) : router.push("/dashboard/loyalty"));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !guide && (dirty ? setQuitting(true) : router.push("/dashboard/loyalty"));
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guide, dirty, router]);

  const publish = () => {
    const fields = { name: name.trim(), type, stampsGoal: goal, description: description.trim(), hours: hours.trim(), design };
    if (editing) updateProgram({ ...editing, ...fields });
    else addProgram({ ...fields, businessId: business?.id ?? "" });
    setPhase("published");
  };

  const infoMissing = !name.trim() ? "Donnez un nom au programme pour continuer." : !description.trim() ? "Ajoutez une description à votre programme." : "";
  const canNext = step !== 1 || !infoMissing;
  const heading = step === 2 ? g.heading : STEPS[step].heading;
  const sub =
    step === 2
      ? type === "Cashback"
        ? "Pourcentage crédité au client sur chaque achat"
        : type === "Points"
          ? "Points gagnés à chaque euro dépensé"
        : `Objectif du programme ${type.toLowerCase()}`
      : step === 7 && noStamps(type)
        ? `Image ou couleur derrière ${type === "Points" ? "le solde de points" : type === "Réduction" ? "la réduction" : "la cagnotte"}`
        : step === 4 && type === "Cashback"
          ? "Vos clients invitent leurs proches, et chacun reçoit de l’argent dans sa cagnotte"
          : step === 4 && type === "Points"
            ? "Vos clients invitent leurs proches, et chacun reçoit des points"
            : step === 4 && type === "Réduction"
              ? "Vos clients invitent leurs proches, et chacun profite d’une réduction en plus"
          : STEPS[step].sub;

  return (
    <main className="flex min-h-screen flex-col gap-[10px] bg-cream p-[10px] text-ink lg:h-screen lg:flex-row">
      <section className="relative flex flex-col rounded-[24px] bg-panel px-[20px] pt-[22px] pb-[20px] lg:w-[38%] lg:min-w-[420px]">
        <button onClick={quit} aria-label="Fermer" className="absolute top-[22px] left-[22px] z-10 flex size-[40px] items-center justify-center rounded-[12px] bg-card2 hover:bg-tile">
          <X className="size-[17px]" />
        </button>
        <button onClick={() => setGuide(true)} aria-label="Que choisir ?" className="absolute top-[22px] right-[22px] z-10 flex size-[40px] items-center justify-center rounded-[12px] bg-card2 hover:bg-tile">
          <CircleHelp className="size-[18px]" />
        </button>

        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <AnimatePresence mode="wait" custom={dir} initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, x: dir * 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -40 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="flex min-h-0 flex-1 flex-col items-center"
            >
              {/* Side margins keep the title clear of the close and help buttons in the corners. */}
              <h1 className="mt-[4px] max-w-[428px] px-[44px] text-center font-heading text-[32px] leading-[36px]">{heading}</h1>
              <p className="mt-[6px] text-center text-[15px] text-ink/55">{sub}</p>

              <div className="my-auto flex w-full flex-col items-center overflow-y-auto px-[2px] py-[20px]">
                {step === 0 && (
                  <div className="w-full max-w-[340px]">
                    <div className="grid grid-cols-2 gap-[8px]">
                      {PROGRAM_TYPES.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={(e) => pickType(t, e.currentTarget)}
                          className={cn(
                            "flex h-[46px] items-center justify-center gap-[7px] rounded-full text-[14.5px] font-semibold transition-colors",
                            type === t ? "bg-bordeaux text-cream" : "bg-card2 text-ink/65 hover:bg-tile",
                          )}
                        >
                          <span className="size-[8px] rounded-full" style={{ background: TYPE_COLOR[t] }} />
                          {t}
                        </button>
                      ))}
                    </div>
                    <button type="button" onClick={() => setGuide(true)} className="mx-auto mt-[18px] block text-[13.5px] font-semibold underline underline-offset-4 hover:text-bordeaux">
                      Que choisir ?
                    </button>
                  </div>
                )}

                {step === 1 && (
                  <div className="flex w-full max-w-[340px] flex-col gap-[14px]">
                    <label className="block">
                      <Label
                        aside={
                          <button
                            type="button"
                            onClick={() => {
                              const ideas = NAME_IDEAS[type];
                              const idea = ideas[ideaIndex.current++ % ideas.length];
                              setName(idea.name);
                              // Fill the description too, unless the merchant wrote their own.
                              const ours = Object.values(NAME_IDEAS).some((list) => list.some((i) => i.description === description));
                              if (!description.trim() || ours) setDescription(idea.description);
                            }}
                            className="flex items-center gap-[4px] rounded-full bg-card2 px-[8px] py-[3px] text-[11.5px] font-semibold hover:bg-tile"
                          >
                            <Wand2 className="size-[12px]" /> Suggérer
                          </button>
                        }
                      >
                        Nom du programme
                      </Label>
                      <input autoFocus className={inputCls} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Ex. Carte fidélité du café" />
                    </label>
                    <label className="block">
                      <Label>Description</Label>
                      <textarea
                        className={cn(inputCls, "h-[96px] resize-none py-[10px]")}
                        value={description}
                        maxLength={140}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Ex. Un café offert toutes les 10 visites."
                      />
                    </label>
                  </div>
                )}

                {step === 2 && type === "Cashback" && (
                  <div className="w-full max-w-[340px] text-left">
                    <Label>Taux de cashback</Label>
                    <div className="flex items-center gap-[8px] rounded-[20px] bg-ink/[0.07] p-[8px]">
                      <button
                        type="button"
                        aria-label="Baisser le taux"
                        disabled={goal <= g.min}
                        onClick={() => setGoal(Math.max(g.min, goal - 1))}
                        className="flex size-[52px] items-center justify-center rounded-[14px] bg-cream shadow-[0_1px_3px_rgba(32,30,29,0.12)] hover:bg-white disabled:opacity-40"
                      >
                        <Minus className="size-[20px]" />
                      </button>
                      <p className="flex-1 text-center font-heading text-[42px] leading-[46px]">
                        <RollingNumber value={goal} />
                        <span className="ml-[4px] text-[22px] text-ink/45">%</span>
                      </p>
                      <button
                        type="button"
                        aria-label="Augmenter le taux"
                        disabled={goal >= g.max}
                        onClick={() => setGoal(Math.min(g.max, goal + 1))}
                        className="flex size-[52px] items-center justify-center rounded-[14px] bg-cream shadow-[0_1px_3px_rgba(32,30,29,0.12)] hover:bg-white disabled:opacity-40"
                      >
                        <Plus className="size-[20px]" />
                      </button>
                    </div>
                    <div className="mt-[8px] grid grid-cols-5 gap-[6px]">
                      {[1, 2, 3, 5, 10].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setGoal(r)}
                          className={cn("h-[38px] rounded-[12px] text-[13.5px] font-semibold transition-colors", goal === r ? "bg-bordeaux text-cream" : "bg-card2 text-ink/60 hover:bg-tile")}
                        >
                          {r} %
                        </button>
                      ))}
                    </div>
                    <p className="mt-[10px] text-[12.5px] leading-[17px] text-ink/60">Part de chaque achat reversée au client dans sa cagnotte. {g.help(goal)}.</p>
                  </div>
                )}

                {step === 2 && type === "Points" && (
                  <div className="mb-[22px] w-full max-w-[340px] text-left">
                    <AmountField label="Points par euro dépensé" value={pointsPerEuro(design)} unit="pts/€" min={1} max={100} onChange={(n) => set("pointsPerEuro", n)} />
                    <p className="mt-[8px] px-[2px] text-[12.5px] leading-[17px] text-ink/55">
                      Nombre de points crédités au client pour chaque euro dépensé (pour 20 € d’achat : {20 * pointsPerEuro(design)} points). Les récompenses à débloquer se
                      définissent à l’étape suivante.
                    </p>
                  </div>
                )}

                {step === REWARDS_STEP && (
                  <RewardsStep
                    rewards={design.pointRewards ?? [{ id: "r1", name: "", cost: goal }]}
                    onChange={(list) => {
                      set("pointRewards", list);
                      // The cheapest gift is the programme's threshold (pass « Prochain palier », card complete).
                      const costs = list.map((r) => r.cost).filter((c) => c > 0);
                      if (costs.length) setGoal(Math.min(...costs));
                    }}
                  />
                )}

                {step === 2 && type !== "Cashback" && type !== "Points" && (
                  <div className="w-full max-w-[320px] text-center">
                    <p className="font-heading text-[52px] leading-[56px]">
                      <RollingNumber value={goal} />
                      {g.unit === "%" && <span className="text-[30px]"> %</span>}
                    </p>
                    <input
                      type="range"
                      min={g.min}
                      max={g.max}
                      step={1}
                      value={goal}
                      onChange={(e) => setGoal(Number(e.target.value))}
                      className="mt-[12px] w-full accent-bordeaux"
                    />
                    <div className="flex justify-between text-[12px] text-ink/55">
                      <span>
                        {g.min} {g.unit}
                      </span>
                      <span>
                        {g.max} {g.unit}
                      </span>
                    </div>
                    <p className="mt-[18px] text-[14px] font-medium">{g.help(goal)}</p>
                  </div>
                )}

                {step === 3 && (
                  <div className="w-full max-w-[300px] text-center">
                    {editingDays ? (
                      <label className="flex items-baseline justify-center gap-[8px]">
                        <input
                          type="number"
                          min={0}
                          max={3650}
                          autoFocus
                          value={design.expirationDays || ""}
                          placeholder="0"
                          onChange={(e) => setDays(Math.max(0, Math.min(3650, Number(e.target.value) || 0)))}
                          onBlur={() => setEditingDays(false)}
                          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                          className="w-[120px] bg-transparent text-right font-heading text-[52px] leading-[56px] outline-none placeholder:text-ink/25"
                        />
                        <span className="font-heading text-[30px] text-ink/50">jours</span>
                      </label>
                    ) : (
                      // The number rolls like the stamps count; a click turns it back into a field to type in.
                      <button
                        type="button"
                        onClick={() => setEditingDays(true)}
                        aria-label={`Délai d’expiration : ${design.expirationDays ? `${design.expirationDays} jours` : "jamais"}. Modifier`}
                        className="mx-auto flex items-baseline justify-center gap-[8px] rounded-[16px] px-[10px] hover:bg-card2"
                      >
                        <span className="font-heading text-[52px] leading-[56px]">
                          <RollingNumber value={design.expirationDays} label={design.expirationDays ? String(design.expirationDays) : "Jamais"} />
                        </span>
                        {design.expirationDays > 0 && <span className="font-heading text-[30px] text-ink/50">jours</span>}
                      </button>
                    )}
                    <div className="mt-[14px] flex flex-wrap justify-center gap-[6px]">
                      {[0, 90, 180, 365].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDays(d)}
                          className={cn("rounded-full px-[12px] py-[6px] text-[12.5px] font-semibold", design.expirationDays === d ? "bg-bordeaux text-cream" : "bg-card2 hover:bg-tile")}
                        >
                          {d ? `${d} jours` : "Jamais"}
                        </button>
                      ))}
                    </div>
                    <p className="mt-[14px] text-[12.5px] text-ink/55">Laissez vide ou mettez 0 pour aucune expiration.</p>
                  </div>
                )}

                {step === 4 && (
                  <div className="flex w-full max-w-[340px] flex-col items-center gap-[10px]">
                    <Toggle on={design.referral} onChange={(v) => set("referral", v)} title="Activer le parrainage" text="Un lien « Parrainez un ami » apparaît au dos de chaque carte." />
                    {design.referral && type === "Cashback" && (
                      <>
                        <CashbackReferralStep design={design} rate={goal} onChange={(patch) => setDesign((d) => ({ ...d, ...patch }))} />
                        <TipNote className="mt-[22px]">Quelques euros de chaque côté suffisent souvent à lancer le bouche-à-oreille.</TipNote>
                      </>
                    )}
                    {design.referral && type === "Points" && (
                      <>
                        <PointsReferralStep design={design} onChange={(patch) => setDesign((d) => ({ ...d, ...patch }))} />
                        <TipNote className="mt-[22px]">Offrez assez de points pour que le filleul se rapproche vraiment de son premier cadeau.</TipNote>
                      </>
                    )}
                    {design.referral && type === "Réduction" && (
                      <>
                        <ReferralAmounts
                          unit="%"
                          max={50}
                          referrer={discountReferral({ stampsGoal: goal, design }).referrer}
                          referee={discountReferral({ stampsGoal: goal, design }).referee}
                          onReferrer={(n) => set("referrerVoucher", n)}
                          onReferee={(n) => set("refereeDiscount", n)}
                          note={`Le filleul a cette réduction sur son premier achat, au lieu de −${goal} %. Le parrain reçoit un bon de réduction à utiliser une fois, dès que l’ami a fait son premier achat.`}
                        />
                        <TipNote className="mt-[22px]">Un bon un peu plus fort que votre réduction habituelle donne envie au parrain de revenir.</TipNote>
                      </>
                    )}
                    {design.referral && type === "Tampons" && (
                      <>
                        <RewardPicker
                          title="Le parrain reçoit"
                          text="Pour chaque ami parrainé"
                          value={referralRewards(design).referrer}
                          onChange={(n) => set("referrerReward", n)}
                        />
                        <RewardPicker
                          title="Le filleul reçoit"
                          text="En bonus, en plus de son tampon de visite"
                          value={referralRewards(design).referee}
                          onChange={(n) => set("refereeReward", n)}
                        />
                        <p className="mt-[4px] px-[6px] text-center text-[12.5px] leading-[17px] text-ink/55">
                          Les récompenses sont ajoutées automatiquement dès que la première visite de l’ami est enregistrée en magasin.
                        </p>
                        <TipNote className="mt-[22px]">Une petite récompense de chaque côté suffit souvent à lancer le bouche-à-oreille.</TipNote>
                      </>
                    )}
                  </div>
                )}

                {step === 5 && <LogoEditor design={design} onChange={(patch) => setDesign((d) => ({ ...d, ...patch }))} />}

                {step === 6 && (
                  <div className="w-full max-w-[340px] text-center">
                    <Swatches value={design.bg} options={BG_PRESETS} onChange={(c) => set("bg", c)} />
                    <p className="mt-[14px] font-mono text-[13px] text-ink/55">{design.bg}</p>
                  </div>
                )}

                {step === 7 && (
                  <div className="flex w-full max-w-[340px] flex-col items-center gap-[14px]">
                    <div className="grid w-full grid-cols-2 rounded-[14px] bg-card2 p-[4px]">
                      {(["image", "color"] as const).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setBannerTab(k)}
                          className={cn("h-[34px] rounded-[10px] text-[13px] font-semibold", bannerTab === k ? "bg-bordeaux text-cream" : "text-ink/60")}
                        >
                          {k === "image" ? "Image" : "Couleur"}
                        </button>
                      ))}
                    </div>
                    {bannerTab === "image" ? (
                      <Upload
                        wide
                        label="Importer une image"
                        hint="Format large conseillé (ex. 1125 × 432 px)."
                        value={design.banner.kind === "image" ? design.banner.src : undefined}
                        onChange={(v) => set("banner", v ? { kind: "image", src: v } : { kind: "color", color: DEFAULT_DESIGN.banner.kind === "color" ? DEFAULT_DESIGN.banner.color : "#f3e2bd" })}
                        maxW={900}
                        maxH={360}
                      />
                    ) : (
                      <>
                        <Swatches
                          value={design.banner.kind === "color" ? design.banner.color : "#f3e2bd"}
                          options={BANNER_PRESETS}
                          onChange={(c) => set("banner", { kind: "color", color: c })}
                        />
                        <EffectPicker
                          value={design.effect ?? "none"}
                          bandColor={design.banner.kind === "color" ? design.banner.color : "#f3e2bd"}
                          onChange={(effect) => set("effect", effect)}
                        />
                      </>
                    )}
                  </div>
                )}

                {step === 8 && (
                  <div className="flex w-full flex-col items-center gap-[14px]">
                    {type !== "Tampons" && (
                      <p className="max-w-[360px] rounded-[12px] bg-card2 px-[12px] py-[9px] text-[12.5px] text-ink/60">
                        Les icônes s’affichent sur les cartes à tampons. Elles seront gardées si vous changez de type.
                      </p>
                    )}
                    <StampStyleEditor design={design} onChange={(patch) => setDesign((d) => ({ ...d, ...patch }))} onPreview={setHover} />
                  </div>
                )}

                {step === 9 && <VipStep vip={vip} type={type} goal={goal} onChange={setVip} />}

                {step === 10 && (
                  <div className="flex w-full max-w-[340px] flex-col gap-[8px]">
                    <p className="text-center text-[12px] text-ink/55">Apple : 3 champs max · Google : 5 max</p>
                    <div className="rounded-[14px] bg-card2 px-[12px] py-[10px]">
                      <Label>En-tête — toujours affiché</Label>
                      <p className="text-[14px] font-semibold">Commerce</p>
                    </div>
                    {design.fields.map((f, i) => (
                      <div key={i} className="flex items-center gap-[6px]">
                        <Select
                          value={f}
                          onChange={(v) => set("fields", design.fields.map((x, j) => (j === i ? v : x)))}
                          options={FIELD_OPTIONS.map((o) => ({ value: o, label: o === "Tampons" && type === "Cashback" ? "Cagnotte" : o === "Tampons" && type === "Points" ? "Points" : o === "Tampons" && type === "Réduction" ? "Réduction" : o === "Tampons" && type !== "Tampons" ? `${o} / solde` : o }))}
                        />
                        <button
                          type="button"
                          aria-label="Retirer ce champ"
                          onClick={() => set("fields", design.fields.filter((_, j) => j !== i))}
                          className="flex size-[44px] shrink-0 items-center justify-center rounded-[13px] bg-card2 text-ink/50 hover:text-bordeaux"
                        >
                          <Trash2 className="size-[15px]" />
                        </button>
                      </div>
                    ))}
                    {design.fields.length < 5 && (
                      <button
                        type="button"
                        onClick={() => set("fields", [...design.fields, FIELD_OPTIONS.find((o) => !design.fields.includes(o)) ?? "Visites"])}
                        className="flex h-[42px] items-center justify-center gap-[6px] rounded-[13px] border border-dashed border-ink/25 text-[13px] font-semibold text-ink/65 hover:border-bordeaux/50 hover:text-bordeaux"
                      >
                        <Plus className="size-[14px]" /> Ajouter un champ
                      </button>
                    )}
                  </div>
                )}

                {step === 11 && (
                  <div className="flex w-full max-w-[360px] flex-col gap-[10px]">
                    <label className="block">
                      <Label>Horaires d’ouverture</Label>
                      <textarea className={cn(inputCls, "h-[70px] resize-none py-[10px]")} value={hours} onChange={(e) => setHours(e.target.value)} placeholder="Lun–Ven : 7h–21h / Sam–Dim : 9h–19h" />
                    </label>
                    <div className="grid grid-cols-2 gap-[8px]">
                      {BACK_INPUTS.map(([k, l, ph]) => (
                        <label key={k} className="block min-w-0">
                          <Label>{l}</Label>
                          <input className={cn(inputCls, "h-[40px] text-[13px]")} value={design.back[k]} placeholder={ph} onChange={(e) => set("back", { ...design.back, [k]: e.target.value })} />
                        </label>
                      ))}
                    </div>
                    <label className="block">
                      <Label>Message de remerciement</Label>
                      <input className={inputCls} value={design.back.thanks} maxLength={120} placeholder="Merci de votre fidélité !" onChange={(e) => set("back", { ...design.back, thanks: e.target.value })} />
                    </label>
                  </div>
                )}

                {step === 12 && (
                  <Toggle
                    on={design.poster27}
                    onChange={(v) => set("poster27", v)}
                    title="Affiche iOS 27"
                    text="Sur les iPhone en iOS 27 ou plus récent, le pass s’affiche en grand. Les iPhone plus anciens gardent la carte classique."
                  />
                )}

                {step === 13 && (
                  <div className="flex w-full max-w-[340px] flex-col gap-[6px]">
                    <p className="mb-[4px] text-center text-[12.5px] text-ink/55">Choisissez jusqu’à 2 raccourcis. Sans sélection, aucun n’est affiché.</p>
                    {Object.entries(QUICK_ACTIONS).map(([label, a]) => {
                      const on = design.actions.includes(label);
                      const full = !on && design.actions.length >= 2;
                      return (
                        <button
                          key={label}
                          type="button"
                          disabled={full}
                          onClick={() => set("actions", on ? design.actions.filter((x) => x !== label) : [...design.actions, label])}
                          className={cn("flex items-center gap-[10px] rounded-[14px] px-[12px] py-[9px] text-left text-[13.5px] font-semibold transition", on ? "bg-bordeaux text-cream" : "bg-card2 hover:bg-tile disabled:opacity-40")}
                        >
                          <span className="flex size-[26px] items-center justify-center rounded-full text-white" style={{ background: a.color }}>
                            <a.icon className="size-[14px]" />
                          </span>
                          <span className="flex-1">{label}</span>
                          <span className={cn("size-[18px] rounded-full border-2", on ? "border-cream bg-cream" : "border-ink/25")} />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mx-auto flex w-full max-w-[340px] gap-[8px]">
          {visible().indexOf(step) > 0 && (
            <button onClick={() => go(near(step, -1))} className="h-[48px] flex-1 rounded-[16px] bg-card2 text-[15px] font-semibold hover:bg-tile">
              Précédent
            </button>
          )}
          <button
            disabled={!canNext}
            onClick={() => (step === last ? setPhase("review") : go(near(step, 1)))}
            className="h-[48px] flex-[1.6] rounded-[16px] bg-bordeaux text-[15px] font-semibold text-cream hover:bg-bordeaux/90 disabled:bg-bordeaux/35"
          >
            {step === last ? "Vérifier" : "Suivant"}
          </button>
        </div>
        {step === 1 && infoMissing && <p className="mt-[6px] text-center text-[12px] font-semibold text-bordeaux">⚠ {infoMissing}</p>}
      </section>

      <section className="flex min-h-[640px] flex-1 flex-col items-center rounded-[24px] bg-panel px-[16px] py-[20px]">
        <div ref={pills} className="flex w-full max-w-[640px] gap-[6px] overflow-x-auto rounded-full bg-card2 p-[5px] [scrollbar-width:none]">
          {visible().map((i, pos) => ({ s: STEPS[i], i, pos })).map(({ s, i, pos }) => (
            <button
              key={s.title}
              data-step={i}
              // Name and description are required before moving past "Informations".
              disabled={i > 1 && Boolean(infoMissing)}
              onClick={() => go(i)}
              className={cn(
                "flex shrink-0 items-center gap-[6px] rounded-full py-[5px] pr-[12px] pl-[5px] text-[12.5px] font-semibold whitespace-nowrap transition-colors disabled:opacity-40",
                i === step ? "bg-bordeaux text-cream" : "text-ink/60 hover:bg-tile",
              )}
            >
              <span className={cn("flex size-[20px] items-center justify-center rounded-full text-[10.5px]", i === step ? "bg-cream text-bordeaux" : "bg-tile")}>{pos + first + 1}</span>
              {i === 2 ? g.step : s.title}
            </button>
          ))}
        </div>

        <div className="flex flex-1 items-center justify-center py-[24px] [perspective:1200px]">
          {hydrated && (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 70, rotateX: 28, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 140, damping: 18, delay: 0.1 }}
            >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={view}
                className="w-[300px]"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                <div ref={cardScope} className="relative [perspective:1200px]">
                  <span
                    data-halo
                    className="pointer-events-none absolute inset-[-30px] rounded-full opacity-0 blur-[40px]"
                    style={{ background: TYPE_COLOR[type] }}
                  />
                  <div data-spin className="relative">
                    <TiltCard>
                      <FlipCard back={back} front={<DesignedPass c={shown} view={view} />} rear={<DesignedPassBack c={shown} address={address} />} />
                    </TiltCard>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
            </motion.div>
          )}
        </div>
        {!businesses.length && <p className="mb-[10px] text-[12px] text-ink/55">Aucun commerce : le pass affichera « Mon commerce ».</p>}

        <button onClick={() => setBack((b) => !b)} className="mb-[18px] flex h-[36px] items-center gap-[6px] rounded-full bg-card2 px-[14px] text-[13px] font-semibold hover:bg-tile">
          <Repeat className="size-[14px]" /> {back ? "Voir le recto" : "Voir le verso"}
        </button>
        <div className="flex flex-wrap justify-center gap-[10px]">
          <div className="flex rounded-full bg-card2 p-[4px]">
            {(
              [
                ["apple", "Apple Wallet"],
                ["google", "Google Wallet"],
              ] as const
            ).map(([k, l]) => {
              const active = k === "google" ? view === "google" : view !== "google";
              return (
                <button
                  key={k}
                  onClick={() => {
                    setBack(false);
                    setView(k === "google" ? "google" : "ios26");
                  }}
                  className={cn("h-[34px] rounded-full px-[16px] text-[13px] font-semibold", active ? "bg-bordeaux text-cream" : "text-ink/60")}
                >
                  {l}
                </button>
              );
            })}
          </div>
          <div className={cn("flex rounded-full bg-card2 p-[4px] transition-opacity", view === "google" && "pointer-events-none opacity-40")}>
            {(
              [
                ["ios26", "iOS 26 et avant"],
                ["ios27", "iOS 27+"],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                onClick={() => {
                  setBack(false);
                  setView(k);
                }}
                className={cn("h-[34px] rounded-full px-[16px] text-[13px] font-semibold", view === k ? "bg-bordeaux text-cream" : "text-ink/60")}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </section>

      <AnimatePresence>
        {guide && (
          <ProgramTypeGuide
            initial={type}
            onClose={() => setGuide(false)}
            onChoose={(t) => {
              pickType(t);
              setGuide(false);
            }}
          />
        )}
        {quitting && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-[16px] backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e: React.MouseEvent) => e.target === e.currentTarget && setQuitting(false)}
          >
            <motion.div initial={{ scale: 0.96, y: 10 }} animate={{ scale: 1, y: 0 }} className="w-full max-w-[380px] rounded-[22px] bg-panel p-[20px]">
              <h2 className="font-heading text-[22px]">{editing ? "Quitter la modification ?" : "Quitter sans créer ?"}</h2>
              <p className="mt-[6px] text-[13.5px] text-ink/65">
                {editing
                  ? "Vos modifications ne sont pas encore enregistrées. Si vous quittez maintenant, elles seront perdues."
                  : "Le programme n’est pas encore créé : vos réglages seront perdus."}
              </p>
              <div className="mt-[18px] grid grid-cols-2 gap-[8px]">
                <button onClick={() => setQuitting(false)} className="h-[42px] rounded-[12px] bg-card2 text-[14px] font-semibold hover:bg-tile">
                  {editing ? "Continuer l’édition" : "Continuer"}
                </button>
                <button onClick={() => router.push("/dashboard/loyalty")} className="h-[42px] rounded-[12px] bg-bordeaux text-[14px] font-semibold text-cream">
                  {editing ? "Quitter sans enregistrer" : "Quitter"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase !== "edit" && (
          <motion.div
            className="fixed inset-0 z-40 flex flex-col items-center justify-center overflow-y-auto bg-cream px-[16px] py-[24px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {phase === "review" ? (
              <>
                <p className="text-[12px] font-bold tracking-[0.14em] text-ink/50 uppercase">Vérifier votre pass</p>
                <h1 className="mt-[4px] text-center font-heading text-[34px] leading-[38px]">Alors ! C’est tout bon ?</h1>
                <div className="mt-[22px] w-[300px]">
                  <FlipCard back={back} front={<DesignedPass c={content} view={view} />} rear={<DesignedPassBack c={content} address={address} />} />
                </div>
                <button
                  onClick={() => setBack((b) => !b)}
                  className="mt-[14px] mb-[18px] flex h-[36px] items-center gap-[6px] rounded-full bg-panel px-[14px] text-[13px] font-semibold hover:bg-tile"
                >
                  <Repeat className="size-[14px]" /> {back ? "Voir le recto" : "Voir le verso"}
                </button>
                <div className="flex gap-[8px]">
                  <button onClick={() => setPhase("edit")} className="h-[46px] rounded-[15px] bg-panel px-[20px] text-[15px] font-semibold hover:bg-tile">
                    Précédent
                  </button>
                  <button onClick={publish} className="h-[46px] rounded-[15px] bg-bordeaux px-[28px] text-[15px] font-semibold text-cream hover:bg-bordeaux/90">
                    {editing ? "Enregistrer" : "Mettre en ligne"}
                  </button>
                </div>
                <div className="mt-[18px] flex flex-wrap justify-center gap-[8px]">
                  {(
                    [
                      ["ios26", "Apple Wallet"],
                      ["google", "Google Wallet"],
                      ["ios27", "iOS 27+"],
                    ] as const
                  ).map(([k, l]) => (
                    <button
                      key={k}
                      onClick={() => setView(k)}
                      className={cn("h-[34px] rounded-full px-[14px] text-[13px] font-semibold", view === k ? "bg-bordeaux text-cream" : "bg-panel text-ink/60")}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <Published editing={Boolean(editing)} content={content} view={view} onDone={() => router.push(firstCard.current ? "/dashboard" : "/dashboard/loyalty")}
                doneLabel={firstCard.current ? "Étape suivante : le premier scan" : "Retour aux programmes"}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

// Final screen: the pass shows on its own for a moment, then the confirmation.
/** Confetti thrown when the card lands in the phone: brand colours, spread all around. */
const CONFETTI = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + (i % 2 ? 0.2 : -0.2);
  const reach = 120 + (i % 5) * 26;
  return {
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach * 0.8 - 70,
    rotate: (i % 2 ? 1 : -1) * (180 + i * 23),
    color: ["#7b1f1f", "#d99a2b", "#e8c98f", "#a8b98a", "#9ec5f0", "#d98c7a"][i % 6],
    round: i % 3 === 0,
  };
});

/**
 * End of the wizard: the card swings in, a shine sweeps across it, a phone rises behind it and the
 * card shrinks into the phone's Wallet; the phone bounces, « Ajoutée » shows and confetti flies,
 * then the success message shows.
 * Played imperatively (see tip-note.tsx), the parent's AnimatePresence skips mount animations.
 */
function Published({
  editing,
  content,
  view,
  onDone,
  doneLabel,
}: {
  editing: boolean;
  content: Parameters<typeof DesignedPass>[0]["c"];
  view: WalletView;
  onDone: () => void;
  doneLabel: string;
}) {
  const reduceMotion = useReducedMotion();
  const [done, setDone] = useState(Boolean(reduceMotion));
  const [stage, animate] = useAnimate<HTMLDivElement>();

  useEffect(() => {
    if (reduceMotion || !stage.current) return;
    let cancelled = false;
    (async () => {
      await animate("[data-card]", { opacity: [0, 1], y: [60, 0], rotateY: [-35, 0], scale: [0.8, 1] }, { type: "spring", stiffness: 160, damping: 17 });
      await animate("[data-shine]", { x: ["-120%", "240%"], opacity: [0, 1, 0] }, { duration: 0.65, ease: "easeInOut" });
      animate("[data-phone]", { opacity: [0, 1], y: [90, 0] }, { duration: 0.5, ease: [0.22, 1, 0.36, 1] });
      await animate("[data-card]", { y: [0, -18] }, { duration: 0.3, ease: "easeOut", delay: 0.15 });
      // Into the phone's screen, under the « Wallet » title.
      await animate("[data-card]", { y: 196, scale: 0.6 }, { duration: 0.6, ease: [0.65, 0, 0.35, 1] });
      // The phone dips under the card's weight, the card with it.
      animate("[data-phone]", { y: [0, 8, 0] }, { duration: 0.35, ease: "easeOut" });
      animate("[data-card]", { y: [196, 204, 196] }, { duration: 0.35, ease: "easeOut" });
      animate("[data-added]", { opacity: [0, 1], scale: [0.6, 1] }, { type: "spring", stiffness: 420, damping: 18, delay: 0.1 });
      animate("[data-bit]", { opacity: [0, 1, 1, 0], scale: [0.4, 1, 1, 0.8] }, { duration: 1.3, times: [0, 0.1, 0.7, 1] });
      for (const [i, bit] of CONFETTI.entries())
        animate(`[data-bit="${i}"]`, { x: [0, bit.x], y: [0, bit.y, bit.y + 90], rotate: [0, bit.rotate] }, { duration: 1.3, ease: [0.2, 0.8, 0.4, 1] });
      await new Promise((r) => setTimeout(r, 1100));
      if (!cancelled) setDone(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [animate, stage, reduceMotion]);

  return (
    <AnimatePresence mode="wait">
      {!done ? (
        <motion.div key="stage" ref={stage} className="relative h-[540px] w-[300px] [perspective:1200px]" exit={{ opacity: 0, transition: { duration: 0.25 } }}>
          {/* Phone, with the Wallet open: two cards peek at the top, the new one lands under them. */}
          <div data-phone className="absolute top-[100px] left-1/2 h-[440px] w-[220px] -translate-x-1/2 rounded-[40px] bg-ink p-[9px] opacity-0 shadow-[0_30px_60px_-24px_rgba(32,30,29,0.7)]">
            <div className="relative h-full overflow-hidden rounded-[32px] bg-[#1d1d1d]">
              <span className="absolute top-[10px] left-1/2 h-[16px] w-[64px] -translate-x-1/2 rounded-full bg-black" />
              <p className="absolute top-[36px] left-[16px] text-[15px] font-bold text-cream">Wallet</p>
              <span className="absolute inset-x-[12px] top-[64px] h-[30px] rounded-t-[12px] bg-[#9ec5f0]/70" />
              <span className="absolute inset-x-[12px] top-[78px] h-[30px] rounded-t-[12px] bg-[#a8b98a]/80" />
              <span
                data-added
                className="absolute bottom-[18px] left-1/2 flex -translate-x-1/2 items-center gap-[5px] rounded-full bg-cream px-[11px] py-[5px] text-[12px] font-bold whitespace-nowrap text-bordeaux opacity-0"
              >
                <Check className="size-[13px]" strokeWidth={3} /> Ajoutée
              </span>
            </div>
            <div className="pointer-events-none absolute top-[200px] left-1/2">
              {CONFETTI.map((bit, i) => (
                <span
                  key={i}
                  data-bit={i}
                  className={cn("absolute block opacity-0", bit.round ? "size-[9px] rounded-full" : "h-[12px] w-[6px] rounded-[2px]")}
                  style={{ background: bit.color }}
                />
              ))}
            </div>
          </div>
          <div data-card className="relative origin-top opacity-0">
            <div className="relative overflow-hidden rounded-[18px]">
              <DesignedPass c={content} view={view} />
              <span data-shine className="pointer-events-none absolute inset-y-0 left-0 w-1/2 opacity-0">
                <span className="block size-full -skew-x-12 bg-linear-to-r from-transparent via-white/75 to-transparent" />
              </span>
            </div>
          </div>
        </motion.div>
      ) : (
        <motion.div key="ok" className="flex flex-col items-center text-center" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <motion.span
            className="flex size-[64px] items-center justify-center rounded-full bg-green text-cream"
            initial={{ scale: 0, rotate: -90 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 15, delay: 0.1 }}
          >
            <Check className="size-[30px]" strokeWidth={3} />
          </motion.span>
          <h1 className="mt-[16px] font-heading text-[28px] leading-[32px]">{editing ? "Carte mise à jour !" : "Carte validée !"}</h1>
          <p className="mt-[6px] max-w-[320px] text-[14px] text-ink/60">
            {editing ? "Vos changements sont enregistrés." : "Votre carte est maintenant en ligne et prête à rejoindre le Wallet de vos clients."}
          </p>
          <button onClick={onDone} className="mt-[18px] h-[42px] rounded-[13px] bg-bordeaux px-[18px] text-[14px] font-semibold text-cream hover:bg-bordeaux/90">
            {doneLabel}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
