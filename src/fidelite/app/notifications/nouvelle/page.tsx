"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AlertCircle, ChevronDown, ChevronLeft, ChevronRight, Minus, Plus, Search, Smile, X } from "lucide-react";
import { NoProgram } from "@/components/sites/dashboard/no-program";
import { programMembers, useDashboard, formatDate, type Program } from "@/components/sites/dashboard/store";
import { Avatar } from "@/components/sites/dashboard/ui";
import { cn } from "@/lib/utils";
import { SEGMENTS, segmentMembers, type SegmentKey } from "@/lib/segments";
import { withBase } from "@/lib/base-path";

// Full-page "send a push notification" wizard: recipients → message → timing
// (→ date) → review, with a live lock-screen preview on the right.

type Step = "target" | "compose" | "when" | "date" | "review";
const TITLE_MAX = 54;
const MESSAGE_MAX = 156;
/** « Inès » matches « ines »: lower case, no accents. */
const fold = (text: string) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const EMOJIS = ["🎁", "☕", "🔥", "✨", "💜", "😉", "🥐", "🎉", "⏳", "🚀", "❤️", "👋"];
const SUGGESTIONS = [
  { label: "Attirer", title: "☕ Une pause s’impose", message: "Votre carte vous attend au comptoir. Passez nous voir, on s’occupe du reste." },
  { label: "Offre", title: "🎁 Petite surprise aujourd’hui", message: "Un tampon offert sur votre prochaine visite, rien que pour les membres. Valable aujourd’hui !" },
  { label: "Clin d’œil", title: "😉 On pense à vous", message: "Ça fait plaisir de vous compter parmi nos habitués. À très vite !" },
  { label: "Retour", title: "👋 Vous nous manquez", message: "Ça fait un moment ! Revenez compléter votre carte, votre prochain cadeau n’est pas loin." },
];
const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

const pad = (n: number) => String(n).padStart(2, "0");
const withEmoji = (text: string, emoji: string, max: number) =>
  (text && !text.endsWith(" ") ? `${text} ${emoji}` : text + emoji).slice(0, max);
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

function Option({ active, title, text, onClick }: { active: boolean; title: string; text: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full rounded-[16px] p-[12px] text-left ring-2 transition",
        active ? "bg-bordeaux text-cream ring-bordeaux" : "bg-card2 ring-transparent hover:bg-tile",
      )}
    >
      <span className="block text-[14px] leading-[18px] font-semibold">{title}</span>
      <span className={cn("mt-[2px] block text-[12px]", active ? "text-cream/75" : "text-ink/55")}>{text}</span>
    </button>
  );
}

function EmojiButton({ onPick }: { onPick: (e: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative">
      <button type="button" aria-label="Ajouter un emoji" onClick={() => setOpen((o) => !o)} className="flex size-[26px] items-center justify-center rounded-full text-ink/50 hover:bg-tile hover:text-ink">
        <Smile className="size-[16px]" />
      </button>
      {open && (
        <span className="absolute top-[30px] right-0 z-10 grid w-[180px] grid-cols-6 gap-[2px] rounded-[12px] bg-cream p-[6px] shadow-xl ring-1 ring-ink/10">
          {EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => {
                onPick(e);
                setOpen(false);
              }}
              className="flex size-[26px] items-center justify-center rounded-[7px] text-[16px] hover:bg-panel"
            >
              {e}
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

function LockScreen({ title, message, at }: { title: string; message: string; at: Date | null }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  const shown = at ?? now;
  const clock = shown ? `${pad(shown.getHours())}:${pad(shown.getMinutes())}` : "--:--";
  const day = shown
    ? shown.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long" }).replace(/^\w/, (c) => c.toUpperCase())
    : "";

  return (
    <div className="relative h-[600px] w-[290px] rounded-[48px] bg-[#1d1b1a] p-[10px] shadow-2xl">
      <div className="relative h-full overflow-hidden rounded-[40px] bg-[radial-gradient(120%_70%_at_20%_10%,#e8c98f_0%,#c9894a_35%,#7b1f1f_75%,#4a1414_100%)]">
        <div className="absolute top-[10px] left-1/2 h-[26px] w-[96px] -translate-x-1/2 rounded-full bg-black" />
        <div className="flex justify-between px-[26px] pt-[14px] text-[11px] font-semibold text-cream">
          <span>{clock}</span>
          <span>●●● 100%</span>
        </div>
        <p className="mt-[34px] text-center text-[14px] font-semibold text-cream/90">{day}</p>
        <p className="text-center text-[64px] leading-[70px] font-semibold tracking-[-0.02em] text-cream">{clock}</p>
        <motion.div layout className="mx-[10px] mt-[90px] flex gap-[9px] rounded-[18px] bg-cream/75 p-[10px] backdrop-blur-md">
          <span className="relative mt-[2px] size-[34px] shrink-0">
            <span className="flex size-[34px] items-center justify-center overflow-hidden rounded-[9px] bg-cream">
              <Image src={withBase("/sites/ninaapp/nina-head.png")} alt="" width={147} height={132} className="w-[28px]" />
            </span>
          </span>
          <span className="min-w-0 flex-1 text-ink">
            <span className="flex justify-between gap-[6px]">
              <span className="truncate text-[13px] font-semibold">{title || "Votre titre"}</span>
              <span className="shrink-0 text-[11px] text-ink/50">{at ? `${pad(at.getHours())}:${pad(at.getMinutes())}` : "maintenant"}</span>
            </span>
            <span className="line-clamp-4 block text-[12.5px] leading-[16px] break-words">{message || "Votre message ici"}</span>
          </span>
        </motion.div>
        <div className="absolute bottom-[10px] left-1/2 h-[4px] w-[110px] -translate-x-1/2 rounded-full bg-cream/80" />
      </div>
    </div>
  );
}

function DatePicker({ value, onChange }: { value: Date; onChange: (d: Date) => void }) {
  const [month, setMonth] = useState(new Date(value.getFullYear(), value.getMonth(), 1));
  const [now] = useState(() => new Date());
  const today = startOfDay(now);
  const firstWeekday = (month.getDay() + 6) % 7; // Monday first
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((firstWeekday + daysInMonth) / 7) * 7 }, (_, i) => {
    const d = i - firstWeekday + 1;
    return d >= 1 && d <= daysInMonth ? new Date(month.getFullYear(), month.getMonth(), d) : null;
  });
  const setDay = (d: Date) => onChange(new Date(d.getFullYear(), d.getMonth(), d.getDate(), value.getHours(), value.getMinutes()));
  const shift = (field: "h" | "m", delta: number) => {
    const d = new Date(value);
    if (field === "h") d.setHours((d.getHours() + delta + 24) % 24);
    else d.setMinutes((d.getMinutes() + delta + 60) % 60);
    onChange(d);
  };
  const quick = [
    { label: "Dans 1 h", at: (now: Date) => new Date(now.getTime() + 3600_000) },
    { label: "Ce soir 18 h", at: (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18) },
    { label: "Demain 9 h", at: (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9) },
  ];

  return (
    <div className="w-full max-w-[320px] space-y-[10px]">
      <div className="rounded-[14px] bg-cream px-[14px] py-[10px] text-ink">
        <p className="text-[10.5px] font-bold tracking-[0.12em] text-ink/50 uppercase">Envoi prévu</p>
        <p className="flex justify-between font-semibold">
          <span>{value.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^\w/, (c) => c.toUpperCase())}</span>
          <span className="font-heading">{pad(value.getHours())}:{pad(value.getMinutes())}</span>
        </p>
      </div>
      <div className="flex flex-wrap gap-[6px]">
        {quick.map((q) => {
          const at = q.at(now);
          const disabled = at <= now;
          return (
            <button
              key={q.label}
              disabled={disabled}
              onClick={() => {
                onChange(at);
                setMonth(new Date(at.getFullYear(), at.getMonth(), 1));
              }}
              className="rounded-full bg-card2 px-[11px] py-[5px] text-[12px] font-semibold hover:bg-tile disabled:opacity-40"
            >
              {q.label}
            </button>
          );
        })}
      </div>
      <div className="rounded-[16px] bg-card2 p-[12px]">
        <div className="mb-[8px] flex items-center justify-between">
          <button aria-label="Mois précédent" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="flex size-[28px] items-center justify-center rounded-full hover:bg-tile">
            <ChevronLeft className="size-[15px]" />
          </button>
          <span className="text-[13.5px] font-semibold">
            {MONTHS[month.getMonth()]} {month.getFullYear()}
          </span>
          <button aria-label="Mois suivant" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="flex size-[28px] items-center justify-center rounded-full hover:bg-tile">
            <ChevronRight className="size-[15px]" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-y-[4px] text-center text-[12px]">
          {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
            <span key={i} className="pb-[4px] text-[10.5px] font-bold text-ink/45">
              {d}
            </span>
          ))}
          {cells.map((d, i) =>
            d ? (
              <button
                key={i}
                disabled={d < today}
                onClick={() => setDay(d)}
                className={cn(
                  "mx-auto flex size-[30px] items-center justify-center rounded-[9px] font-semibold disabled:text-ink/25",
                  sameDay(d, value) ? "bg-bordeaux text-cream" : "hover:bg-tile",
                  sameDay(d, today) && !sameDay(d, value) && "ring-1 ring-bordeaux/40",
                )}
              >
                {d.getDate()}
              </button>
            ) : (
              <span key={i} />
            ),
          )}
        </div>
      </div>
      <div className="flex items-center justify-center gap-[18px] rounded-[16px] bg-card2 p-[10px]">
        {(["h", "m"] as const).map((f) => (
          <div key={f} className="text-center">
            <p className="text-[10.5px] font-bold tracking-[0.12em] text-ink/45 uppercase">{f === "h" ? "Heures" : "Minutes"}</p>
            <div className="mt-[4px] flex items-center gap-[8px]">
              <button aria-label="Moins" onClick={() => shift(f, f === "h" ? -1 : -5)} className="flex size-[28px] items-center justify-center rounded-full bg-tile hover:bg-tile/70">
                <Minus className="size-[13px]" />
              </button>
              <span className="w-[34px] font-heading text-[22px]">{pad(f === "h" ? value.getHours() : value.getMinutes())}</span>
              <button aria-label="Plus" onClick={() => shift(f, f === "h" ? 1 : 5)} className="flex size-[28px] items-center justify-center rounded-full bg-tile hover:bg-tile/70">
                <Plus className="size-[13px]" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Wizard({ selected }: { selected: Program }) {
  const router = useRouter();
  const params = useSearchParams();
  const store = useDashboard();
  const { programs, members, events, addNotification, recipientCount } = store;

  const [step, setStep] = useState<Step>("target");
  const [dir, setDir] = useState(1);
  const [programId, setProgramId] = useState(params.get("programme") ?? selected.id);
  const [target, setTarget] = useState<"all" | "one" | "segment" | null>(null);
  const [segment, setSegment] = useState<SegmentKey | null>(null);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [when, setWhen] = useState<"now" | "later" | null>(null);
  const [at, setAt] = useState<Date>(() => {
    const d = new Date(Date.now() + 3600_000);
    d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5, 0, 0);
    return d;
  });
  const [error, setError] = useState<string | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);

  const program = programs.find((p) => p.id === programId) ?? selected;
  const pMembers = programMembers(store, program.id);
  // Catégorie : ses membres au moment de l'envoi (ou de la programmation), figés dans la notification.
  const segmentList = (key: SegmentKey) => segmentMembers(key, program, members, events);
  const segmentIds = segment ? segmentList(segment).map((m) => m.id) : [];
  const recipients = target === "all" ? "all" : target === "segment" ? "segment" : (memberId ?? "");
  const reach = target === "segment" ? segmentIds.length : target ? recipientCount(program.id, recipients) : 0;
  const order: Step[] = when === "later" ? ["target", "compose", "when", "date", "review"] : ["target", "compose", "when", "review"];
  const index = order.indexOf(step);
  const dirty = Boolean(target || title || message || when);

  const headings: Record<Step, [string, string]> = {
    target: ["Choisissez les destinataires", "Tous les membres, une catégorie ou un client"],
    compose: ["Rédigez votre notification", "Titre et message visibles sur l’écran verrouillé"],
    when: ["Quand l’envoyer ?", "Immédiatement ou à une date précise"],
    date: ["Choisissez la date d’envoi", "La notification partira automatiquement"],
    review: ["Vérifiez et envoyez", "Relisez avant l’envoi"],
  };

  const validate = (): string | null => {
    if (step === "target") {
      if (!target) return "Choisissez à qui envoyer la notification.";
      if (target === "one" && !memberId) return "Choisissez le client à qui l’envoyer.";
      if (target === "segment" && !segment) return "Choisissez une catégorie de clients.";
      if (target === "segment" && segmentIds.length === 0) return "Cette catégorie n’a aucun client pour l’instant.";
    }
    if (step === "compose") {
      if (!title.trim()) return "Ajoutez un titre à votre notification.";
      if (!message.trim()) return "Ajoutez un message à votre notification.";
    }
    if (step === "when" && !when) return "Choisissez quand l’envoyer.";
    if (step === "date" && at <= new Date()) return "Choisissez une date dans le futur.";
    return null;
  };

  const go = (delta: 1 | -1) => {
    if (delta === 1) {
      const e = validate();
      if (e) {
        setError(e);
        return;
      }
    }
    setError(null);
    setDir(delta);
    setStep(order[index + delta]);
  };

  const submit = () => {
    addNotification({
      title: title.trim(),
      message: message.trim(),
      programId: program.id,
      target: recipients,
      ...(target === "segment" && segment ? { segment, recipients: segmentIds } : {}),
      scheduledAt: when === "later" ? at : undefined,
    });
    router.push("/dashboard/push-notifications");
  };

  const quit = () => (dirty ? setConfirmQuit(true) : router.push("/dashboard/push-notifications"));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && (confirmQuit ? setConfirmQuit(false) : quit());
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const found = pMembers.filter((m) => !search.trim() || fold(`${m.name} ${m.email}`).includes(fold(search.trim())));
  const segmentInfo = SEGMENTS.find((x) => x.key === segment);
  const targetLabel =
    target === "all"
      ? `Tous les membres (${pMembers.length})`
      : target === "segment"
        ? `${segmentInfo ? `${segmentInfo.emoji} ${segmentInfo.label}` : "—"} : ${segmentIds.length} client${segmentIds.length > 1 ? "s" : ""}`
        : (members.find((m) => m.id === memberId)?.name ?? "—");
  const reviewRows = [
    ["Programme", program.name],
    ["Destinataires", targetLabel],
    ["Titre", title],
    ["Message", message],
    ["Envoi", when === "later" ? formatDate(at) : "Immédiat"],
  ];

  return (
    <main className="flex min-h-screen flex-col gap-[10px] bg-cream p-[10px] text-ink lg:flex-row">
      <section className="relative flex flex-col rounded-[24px] bg-panel px-[20px] pt-[24px] pb-[20px] lg:w-[38%] lg:min-w-[420px]">
        <button onClick={quit} aria-label="Fermer" className="absolute top-[22px] left-[22px] z-10 flex size-[40px] items-center justify-center rounded-[12px] bg-card2 hover:bg-tile">
          <X className="size-[17px]" />
        </button>
        <div className="mx-auto mt-[4px] flex gap-[5px]">
          {order.map((s, i) => (
            <span key={s} className={cn("h-[4px] w-[22px] rounded-full transition-colors", i <= index ? "bg-bordeaux" : "bg-tile")} />
          ))}
        </div>

        <div className="relative flex flex-1 flex-col overflow-hidden">
          <AnimatePresence mode="wait" custom={dir} initial={false}>
            <motion.div
              key={step}
              custom={dir}
              initial={{ opacity: 0, x: dir * 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -40 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-1 flex-col items-center"
            >
              <h1 className="mt-[18px] max-w-[300px] text-center font-heading text-[28px] leading-[32px]">{headings[step][0]}</h1>
              <p className="mt-[4px] text-center text-[13.5px] text-ink/55">{headings[step][1]}</p>

              <div className="my-auto flex w-full flex-col items-center py-[24px]">
                {step === "target" && (
                  <div className="flex w-full max-w-[380px] flex-col items-center gap-[14px]">
                    {programs.length > 1 && (
                      <label className="w-full">
                        <span className="mb-[4px] block text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase">Programme</span>
                        <span className="relative block">
                          <select
                            value={program.id}
                            onChange={(e) => {
                              setProgramId(e.target.value);
                              setMemberId(null);
                              setSegment(null);
                            }}
                            className="h-[40px] w-full appearance-none rounded-[12px] bg-card2 px-[11px] text-[14px] font-semibold outline-none"
                          >
                            {programs.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="pointer-events-none absolute top-[12px] right-[8px] size-[15px]" />
                        </span>
                      </label>
                    )}
                    <div className="grid w-full grid-cols-3 gap-[8px]">
                      <Option active={target === "all"} title="Tous les membres" text="Tout le programme" onClick={() => setTarget("all")} />
                      <Option active={target === "segment"} title="Une catégorie" text="VIP, à relancer…" onClick={() => setTarget("segment")} />
                      <Option active={target === "one"} title="Un client" text="Un seul membre" onClick={() => setTarget("one")} />
                    </div>
                    {target === "segment" && (
                      <div role="radiogroup" aria-label="Catégorie de clients" className="flex w-full flex-col gap-[6px]">
                        {SEGMENTS.map((x) => {
                          const count = segmentList(x.key).length;
                          const on = segment === x.key;
                          return (
                            <button
                              key={x.key}
                              type="button"
                              role="radio"
                              aria-checked={on}
                              disabled={count === 0}
                              onClick={() => setSegment(x.key)}
                              className={cn(
                                "flex items-center gap-[10px] rounded-[14px] p-[10px] text-left ring-2 transition",
                                on ? "bg-tile ring-bordeaux" : "bg-card2 ring-transparent hover:bg-tile",
                                count === 0 && "cursor-not-allowed opacity-45 hover:bg-card2",
                              )}
                            >
                              <span aria-hidden className="text-[18px]">{x.emoji}</span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-[13.5px] font-semibold">{x.label}</span>
                                <span className="block text-[11.5px] text-ink/55">{x.about}</span>
                              </span>
                              <span className={cn("rounded-full px-[8px] py-[2px] text-[12px] font-semibold", on ? "bg-bordeaux text-cream" : "bg-tile text-ink/70")}>{count}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {target === "one" && (
                      <div className="flex w-full flex-col gap-[6px]">
                        {pMembers.length === 0 && <p className="text-center text-[13px] text-ink/55">Ce programme n’a pas encore de membres.</p>}
                        {pMembers.length > 0 && (
                          <label className="flex h-[42px] items-center gap-[8px] rounded-[14px] bg-card2 px-[12px] focus-within:ring-2 focus-within:ring-bordeaux/40">
                            <Search className="size-[16px] shrink-0 text-ink/45" />
                            <input
                              autoFocus
                              value={search}
                              onChange={(e) => setSearch(e.target.value)}
                              placeholder="Rechercher un client (nom ou e-mail)"
                              aria-label="Rechercher un client"
                              className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-ink/40"
                            />
                            {search && (
                              <button type="button" onClick={() => setSearch("")} aria-label="Effacer la recherche" className="text-ink/45 hover:text-ink">
                                <X className="size-[15px]" />
                              </button>
                            )}
                          </label>
                        )}
                        {pMembers.length > 0 && found.length === 0 && <p className="py-[6px] text-center text-[13px] text-ink/55">Aucun client ne correspond à « {search.trim()} ».</p>}
                        {found.map((m) => (
                          <button
                            key={m.id}
                            onClick={() => setMemberId(m.id)}
                            className={cn("flex items-center gap-[10px] rounded-[14px] p-[8px] text-left ring-2", memberId === m.id ? "bg-tile ring-bordeaux" : "bg-card2 ring-transparent hover:bg-tile")}
                          >
                            <Avatar initials={m.initials} size={30} />
                            <span className="text-[13.5px] font-semibold">{m.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {step === "compose" && (
                  <div className="w-full max-w-[320px] space-y-[12px]">
                    <label className="block">
                      <span className="mb-[4px] flex justify-between text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase">
                        Titre <span className="tracking-normal">{title.length}/{TITLE_MAX}</span>
                      </span>
                      <span className="flex items-center rounded-[12px] bg-card2 pr-[6px]">
                        <input
                          autoFocus
                          maxLength={TITLE_MAX}
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="Titre de la notification"
                          className="h-[40px] flex-1 bg-transparent px-[11px] text-[14px] font-semibold outline-none"
                        />
                        <EmojiButton onPick={(e) => setTitle((t) => withEmoji(t, e, TITLE_MAX))} />
                      </span>
                    </label>
                    <label className="block">
                      <span className="mb-[4px] flex justify-between text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase">
                        Message <span className="tracking-normal">{message.length}/{MESSAGE_MAX}</span>
                      </span>
                      <span className="flex items-end rounded-[12px] bg-card2 pr-[6px] pb-[6px]">
                        <textarea
                          rows={4}
                          maxLength={MESSAGE_MAX}
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          placeholder="Message envoyé au client"
                          className="flex-1 resize-none bg-transparent px-[11px] py-[9px] text-[14px] outline-none"
                        />
                        <EmojiButton onPick={(e) => setMessage((m) => withEmoji(m, e, MESSAGE_MAX))} />
                      </span>
                    </label>
                    <div>
                      <span className="mb-[6px] block text-[11px] font-bold tracking-[0.12em] text-ink/48 uppercase">Suggestions</span>
                      <div className="flex flex-wrap gap-[6px]">
                        {SUGGESTIONS.map((s) => (
                          <button
                            key={s.label}
                            onClick={() => {
                              setTitle(s.title);
                              setMessage(s.message);
                              setError(null);
                            }}
                            className="rounded-full bg-card2 px-[11px] py-[5px] text-[12px] font-semibold hover:bg-tile"
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {step === "when" && (
                  <div className="flex gap-[10px]">
                    <Option active={when === "now"} title="Envoyer maintenant" text="Départ immédiat" onClick={() => setWhen("now")} />
                    <Option active={when === "later"} title="Programmer" text="Choisir une date et heure" onClick={() => setWhen("later")} />
                  </div>
                )}

                {step === "date" && <DatePicker value={at} onChange={setAt} />}

                {step === "review" && (
                  <div className="grid w-full max-w-[340px] grid-cols-2 gap-[8px]">
                    {reviewRows.map(([l, v]) => (
                      <div key={l} className={cn("rounded-[14px] bg-card2 px-[12px] py-[10px]", (l === "Message" || l === "Titre") && "col-span-2")}>
                        <p className="text-[10.5px] font-bold tracking-[0.12em] text-ink/48 uppercase">{l}</p>
                        <p className="mt-[2px] text-[13.5px] font-semibold break-words">{v}</p>
                      </div>
                    ))}
                    <p className="col-span-2 mt-[4px] text-center text-[12.5px] text-ink/55">
                      {reach ? `${reach} personne${reach > 1 ? "s" : ""} recevr${reach > 1 ? "ont" : "a"} cette notification.` : "Aucun membre ne la recevra pour l’instant."}
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mx-auto flex w-full max-w-[320px] gap-[8px]">
          {index > 0 && (
            <button onClick={() => go(-1)} className="h-[46px] rounded-full bg-card2 px-[20px] text-[14px] font-semibold hover:bg-tile">
              Précédent
            </button>
          )}
          <button
            onClick={() => (step === "review" ? submit() : go(1))}
            className="h-[46px] flex-1 rounded-full bg-bordeaux text-[14px] font-semibold text-cream hover:bg-bordeaux/90"
          >
            {step === "review" ? (when === "later" ? "Programmer" : "Envoyer") : "Suivant"}
          </button>
        </div>
      </section>

      <section className="relative flex flex-1 items-center justify-center rounded-[24px] bg-panel py-[30px]">
        <LockScreen title={title} message={message} at={when === "later" && (step === "date" || step === "review") ? at : null} />
        <AnimatePresence>
          {error && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="absolute bottom-[20px] left-[20px] flex items-center gap-[6px] rounded-full bg-cream px-[12px] py-[7px] text-[13px] font-semibold shadow-md"
            >
              <AlertCircle className="size-[15px] text-bordeaux" />
              {error}
            </motion.p>
          )}
        </AnimatePresence>
      </section>

      <AnimatePresence>
        {confirmQuit && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-[16px] backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              role="alertdialog"
              aria-label="Quitter l’envoi ?"
              initial={{ scale: 0.96, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-[380px] rounded-[20px] bg-panel p-[18px]"
            >
              <h2 className="font-heading text-[22px]">Quitter l’envoi ?</h2>
              <p className="mt-[4px] text-[13.5px] text-ink/60">Votre notification n’est pas encore envoyée. Si vous quittez maintenant, elle sera perdue.</p>
              <div className="mt-[16px] flex gap-[8px]">
                <button onClick={() => setConfirmQuit(false)} className="h-[40px] flex-1 rounded-[12px] bg-card2 text-[13.5px] font-semibold hover:bg-tile">
                  Continuer
                </button>
                <button onClick={() => router.push("/dashboard/push-notifications")} className="h-[40px] flex-1 rounded-[12px] bg-bordeaux text-[13.5px] font-semibold text-cream hover:bg-bordeaux/90">
                  Quitter sans envoyer
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

function WizardOrEmpty() {
  const { program, hydrated } = useDashboard();
  if (hydrated && !program) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-[520px] flex-col justify-center p-[16px]">
        <NoProgram text="Les notifications s’envoient aux clients d’un programme : créez d’abord votre carte de fidélité." />
      </main>
    );
  }
  return program ? <Wizard selected={program} /> : null;
}

export default function NewNotificationPage() {
  return (
    <Suspense>
      <WizardOrEmpty />
    </Suspense>
  );
}
