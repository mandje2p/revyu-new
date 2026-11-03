"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, CircleHelp, ImageUp, Plus, Repeat, Trash2, Wand2, X } from "lucide-react";
import {
  DEFAULT_DESIGN,
  DesignedPass,
  DesignedPassBack,
  QUICK_ACTIONS,
  REWARD_ICONS,
  STAMP_ICONS,
  type WalletView,
} from "@/components/sites/dashboard/designed-pass";
import { PROGRAM_TYPES, ProgramTypeGuide, TYPE_COLOR } from "@/components/sites/dashboard/program-type-guide";
import { useDashboard, type PassDesign, type Program, type ProgramType } from "@/components/sites/dashboard/store";
import { cn } from "@/lib/utils";
import { withBase } from "@/lib/base-path";
import { referralRewards } from "@/lib/referral";

// Full-page loyalty programme wizard, used to create (/programmes/nouveau) and
// to edit (/programmes/<id>/modifier, which skips the type step): 13 steps on
// the left, live wallet pass preview on the right, then a review screen and a
// "published" screen.

const STEPS = [
  { title: "Type de programme", heading: "Choisissez un type de programme", sub: "Tampons, cashback, réduction ou points" },
  { title: "Informations", heading: "Nommez votre programme", sub: "Le titre affiché sur le pass" },
  { title: "Objectif", heading: "", sub: "" },
  { title: "Expiration", heading: "Choisissez un délai d’expiration", sub: "Nombre de jours sans visite avant remise à zéro" },
  { title: "Parrainage", heading: "Activez le parrainage", sub: "Vos clients invitent leurs proches, et chacun reçoit une récompense" },
  { title: "Logo", heading: "Ajoutez votre logo", sub: "Affiché en haut du pass" },
  { title: "Couleur de fond", heading: "Choisissez la couleur du pass", sub: "Fond de la carte dans le téléphone" },
  { title: "Fond du bandeau", heading: "Choisissez le fond du bandeau", sub: "Image ou couleur derrière les tampons" },
  { title: "Icônes tampons", heading: "Choisissez vos tampons", sub: "Forme, tampon et récompense" },
  { title: "Champs du pass", heading: "Organisez les champs du pass", sub: "Les informations visibles sur la carte" },
  { title: "Contenu verso", heading: "Ajoutez un message au verso", sub: "Horaires, réseaux sociaux et remerciement" },
  { title: "Affiche iOS 27", heading: "Passez en grand format", sub: "L’affichage plein écran des nouveaux iPhone" },
  { title: "Actions rapides", heading: "Ajoutez des actions rapides", sub: "Deux raccourcis sous le pass sur iOS 27" },
];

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
    step: "Palier de points",
    heading: "Choisissez le palier de points",
    min: 50,
    max: 2000,
    initial: 250,
    unit: "points",
    help: (n) => `À ${n} points (1 € = 10 pts), le client échange ses points contre un cadeau 🎁`,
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

const NAME_IDEAS: Record<ProgramType, string[]> = {
  Tampons: ["Carte café", "Le 11e offert", "Carte des habitués"],
  Points: ["Club points", "Mes points gourmands", "Le club fidélité"],
  Cashback: ["Ma cagnotte", "Cagnotte du quartier", "Le cashback maison"],
  Réduction: ["Carte privilège", "Membre −10 %", "Carte VIP"],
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
function readImage(file: File, maxW: number, maxH: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL(file.type === "image/png" ? "image/png" : "image/jpeg", 0.85));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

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
  const { addProgram, updateProgram, business, businesses, hydrated } = useDashboard();
  // Editing skips the type step, like the source.
  const first = editing ? 1 : 0;
  const [step, setStep] = useState(first);
  const [dir, setDir] = useState(1);
  const [type, setType] = useState<ProgramType>(editing?.type ?? "Tampons");
  const [name, setName] = useState(editing?.name ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [hours, setHours] = useState(editing?.hours ?? "");
  const [goal, setGoal] = useState(editing?.stampsGoal ?? 10);
  const [design, setDesign] = useState<PassDesign>(editing?.design ?? DEFAULT_DESIGN);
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
  const last = STEPS.length - 1;
  const businessName = business?.name ?? "Mon commerce";
  const address = business?.address || business?.city || "";
  const content = { name, type, goal, businessName, hours, description, design };
  const [startState] = useState(() => JSON.stringify({ type, name, description, hours, goal, design }));
  const dirty = JSON.stringify({ type, name, description, hours, goal, design }) !== startState;

  const go = (i: number) => {
    setDir(i > step ? 1 : -1);
    setStep(i);
    // Show the matching side of the pass for steps about the back or iOS 27.
    setBack(i === 10);
    if (i === 11 || i === 12) setView("ios27");
  };

  useEffect(() => {
    pills.current?.querySelector<HTMLElement>(`[data-step="${step}"]`)?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [step]);

  const pickType = (t: ProgramType) => {
    setType(t);
    setGoal(GOAL[t].initial);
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
  const sub = step === 2 ? `Objectif du programme ${type.toLowerCase()}` : STEPS[step].sub;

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
              <h1 className="mt-[4px] max-w-[290px] text-center font-heading text-[27px] leading-[31px]">{heading}</h1>
              <p className="mt-[4px] text-center text-[13.5px] text-ink/55">{sub}</p>

              <div className="my-auto flex w-full flex-col items-center overflow-y-auto px-[2px] py-[20px]">
                {step === 0 && (
                  <div className="w-full max-w-[340px]">
                    <div className="grid grid-cols-2 gap-[8px]">
                      {PROGRAM_TYPES.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => pickType(t)}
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
                              setName(ideas[ideaIndex.current++ % ideas.length]);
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

                {step === 2 && (
                  <div className="w-full max-w-[320px] text-center">
                    <p className="font-heading text-[52px] leading-[56px]">
                      {goal}
                      {g.unit === "%" && <span className="text-[30px]"> %</span>}
                    </p>
                    <input
                      type="range"
                      min={g.min}
                      max={g.max}
                      step={type === "Points" ? 50 : 1}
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
                    <label className="flex items-baseline justify-center gap-[8px]">
                      <input
                        type="number"
                        min={0}
                        max={3650}
                        value={design.expirationDays || ""}
                        placeholder="0"
                        onChange={(e) => set("expirationDays", Math.max(0, Math.min(3650, Number(e.target.value) || 0)))}
                        className="w-[120px] bg-transparent text-right font-heading text-[52px] leading-[56px] outline-none placeholder:text-ink/25"
                      />
                      <span className="font-heading text-[30px] text-ink/50">jours</span>
                    </label>
                    <div className="mt-[14px] flex flex-wrap justify-center gap-[6px]">
                      {[0, 90, 180, 365].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => set("expirationDays", d)}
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
                    {design.referral && (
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
                        <div className="mt-[14px] max-w-[260px] -rotate-2 rounded-[16px] bg-panel px-[16px] py-[12px] text-left shadow-[0_10px_30px_-18px_rgba(32,30,29,0.5)]">
                          <p className="font-heading text-[18px] text-bordeaux">Astuce</p>
                          <p className="mt-[2px] text-[13.5px] leading-[18px]">Une petite récompense de chaque côté suffit souvent à lancer le bouche-à-oreille.</p>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {step === 5 && (
                  <Upload
                    label="Ajouter votre logo"
                    hint="Pour Apple et Google Wallet — PNG transparent idéal, image carrée ou large."
                    value={design.logo}
                    onChange={(v) => set("logo", v)}
                    maxW={400}
                    maxH={200}
                  />
                )}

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
                      <Swatches
                        value={design.banner.kind === "color" ? design.banner.color : "#f3e2bd"}
                        options={BANNER_PRESETS}
                        onChange={(c) => set("banner", { kind: "color", color: c })}
                      />
                    )}
                  </div>
                )}

                {step === 8 && (
                  <div className="flex w-full max-w-[340px] flex-col gap-[14px]">
                    {type !== "Tampons" && <p className="rounded-[12px] bg-card2 px-[12px] py-[9px] text-[12.5px] text-ink/60">Les icônes s’affichent sur les cartes à tampons. Elles seront gardées si vous changez de type.</p>}
                    <label className="block">
                      <Label>Forme</Label>
                      <Select
                        value={design.stampShape}
                        onChange={(v) => set("stampShape", v)}
                        options={[
                          { value: "circle", label: "Cercle" },
                          { value: "rounded", label: "Arrondi" },
                          { value: "square", label: "Carré" },
                        ]}
                      />
                    </label>
                    <label className="block">
                      <Label>Tampon</Label>
                      <Select value={design.stampIcon} onChange={(v) => set("stampIcon", v)} options={Object.entries(STAMP_ICONS).map(([value, o]) => ({ value: value as PassDesign["stampIcon"], label: o.label }))} />
                    </label>
                    <label className="block">
                      <Label>Récompense</Label>
                      <Select value={design.rewardIcon} onChange={(v) => set("rewardIcon", v)} options={Object.entries(REWARD_ICONS).map(([value, o]) => ({ value: value as PassDesign["rewardIcon"], label: o.label }))} />
                    </label>
                  </div>
                )}

                {step === 9 && (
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
                          options={FIELD_OPTIONS.map((o) => ({ value: o, label: o === "Tampons" && type !== "Tampons" ? `${o} / solde` : o }))}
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

                {step === 10 && (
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

                {step === 11 && (
                  <Toggle
                    on={design.poster27}
                    onChange={(v) => set("poster27", v)}
                    title="Affiche iOS 27"
                    text="Sur les iPhone en iOS 27 ou plus récent, le pass s’affiche en grand. Les iPhone plus anciens gardent la carte classique."
                  />
                )}

                {step === 12 && (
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
          {step > first && (
            <button onClick={() => go(step - 1)} className="h-[48px] flex-1 rounded-[16px] bg-card2 text-[15px] font-semibold hover:bg-tile">
              Précédent
            </button>
          )}
          <button
            disabled={!canNext}
            onClick={() => (step === last ? setPhase("review") : go(step + 1))}
            className="h-[48px] flex-[1.6] rounded-[16px] bg-bordeaux text-[15px] font-semibold text-cream hover:bg-bordeaux/90 disabled:bg-bordeaux/35"
          >
            {step === last ? "Vérifier" : "Suivant"}
          </button>
        </div>
        {step === 1 && infoMissing && <p className="mt-[6px] text-center text-[12px] font-semibold text-bordeaux">⚠ {infoMissing}</p>}
      </section>

      <section className="flex min-h-[640px] flex-1 flex-col items-center rounded-[24px] bg-panel px-[16px] py-[20px]">
        <div ref={pills} className="flex w-full max-w-[640px] gap-[6px] overflow-x-auto rounded-full bg-card2 p-[5px] [scrollbar-width:none]">
          {STEPS.map((s, i) => i < first ? null : (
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
              <span className={cn("flex size-[20px] items-center justify-center rounded-full text-[10.5px]", i === step ? "bg-cream text-bordeaux" : "bg-tile")}>{i + 1}</span>
              {i === 2 ? g.step : s.title}
            </button>
          ))}
        </div>

        <div className="flex flex-1 items-center justify-center py-[24px] [perspective:1200px]">
          {hydrated && (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={back ? "back" : view}
                className="w-[300px]"
                initial={{ opacity: 0, rotateY: back ? -90 : 0, y: back ? 0 : 10 }}
                animate={{ opacity: 1, rotateY: 0, y: 0 }}
                exit={{ opacity: 0, rotateY: back ? 90 : 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                {back ? <DesignedPassBack c={content} address={address} /> : <DesignedPass c={content} view={view} />}
              </motion.div>
            </AnimatePresence>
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
                <h1 className="mt-[4px] text-center font-heading text-[30px] leading-[34px]">Alors ! C’est tout bon ?</h1>
                <div className="my-[22px] w-[300px]">
                  <DesignedPass c={content} view={view} />
                </div>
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
              <Published editing={Boolean(editing)} content={content} view={view} onDone={() => router.push("/dashboard/loyalty")} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

// Final screen: the pass shows on its own for a moment, then the confirmation.
function Published({ editing, content, view, onDone }: { editing: boolean; content: Parameters<typeof DesignedPass>[0]["c"]; view: WalletView; onDone: () => void }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setDone(true), 1600);
    return () => clearTimeout(id);
  }, []);
  return (
    <AnimatePresence mode="wait">
      {!done ? (
        <motion.div key="pass" className="w-[300px]" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1.05, opacity: 1 }} exit={{ scale: 0.6, opacity: 0, y: -30 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
          <DesignedPass c={content} view={view} />
        </motion.div>
      ) : (
        <motion.div key="ok" className="flex flex-col items-center text-center" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <motion.span
            className="flex size-[64px] items-center justify-center rounded-full bg-green text-cream"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 380, damping: 18, delay: 0.1 }}
          >
            <Check className="size-[30px]" strokeWidth={3} />
          </motion.span>
          <h1 className="mt-[16px] font-heading text-[28px] leading-[32px]">{editing ? "Programme mis à jour !" : "Programme publié !"}</h1>
          <p className="mt-[6px] max-w-[320px] text-[14px] text-ink/60">
            {editing ? "Vos changements sont enregistrés." : "Votre programme est maintenant en ligne et prêt à être utilisé par vos clients."}
          </p>
          <button onClick={onDone} className="mt-[18px] h-[42px] rounded-[13px] bg-bordeaux px-[18px] text-[14px] font-semibold text-cream hover:bg-bordeaux/90">
            Retour aux programmes
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
