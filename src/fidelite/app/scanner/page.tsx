"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, Gift, Keyboard, Search } from "lucide-react";
import { CameraScanner } from "@/components/sites/dashboard/camera-scanner";
import { ScanAmount } from "@/components/sites/dashboard/scan-amount";
import { DiscountCounter } from "@/components/sites/dashboard/discount-counter";
import { eventLabel, isPurchaseProgram, noStamps } from "@/lib/purchases";
import { NoProgram } from "@/components/sites/dashboard/no-program";
import { InstallTip, inNativeApp, standalone, useWebApp } from "@/components/sites/dashboard/web-app";
import { memberCode, programMembers, useDashboard, type Program } from "@/components/sites/dashboard/store";
import { cn } from "@/lib/utils";
import { withBase } from "@/lib/base-path";

// Counter-side scanner: staff scan the QR code on the customer's card with the
// camera (or type its code, or pick the customer) and credit a stamp or a reward.
/** One stamp per card at most every 5 minutes. */
const STAMP_EVERY = 5 * 60_000;

export default function ScannerPage() {
  const { program, hydrated } = useDashboard();
  const installPrompt = useWebApp();
  if (hydrated && !program) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-[520px] flex-col justify-center p-[16px]">
        <NoProgram text="Le scanner crédite les cartes de vos clients : créez d’abord un programme de fidélité." />
      </main>
    );
  }
  return program ? <Scanner selected={program} installPrompt={installPrompt} /> : null;
}

function Scanner({ selected, installPrompt }: { selected: Program; installPrompt: ReturnType<typeof useWebApp> }) {
  const store = useDashboard();
  const { programs, countFor, card, addEvent, attachMember, hydrated, members: allMembers, showToast } = store;
  const [programId, setProgramId] = useState(selected.id);
  const [code, setCode] = useState("");
  const [memberId, setMemberId] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [typing, setTyping] = useState(false);
  // The stamp just given, shown full screen for a moment; then the scanner is ready for the next customer.
  const [validated, setValidated] = useState<Validated | null>(null);
  const [reopenCamera, setReopenCamera] = useState(0);
  // The same card scanned again within 5 minutes: a red screen says so, then the scanner comes back.
  const [tooSoon, setTooSoon] = useState<{ name: string; minutes: number } | null>(null);

  const nextCustomer = () => {
    setMemberId(null);
    setCode("");
    setTyping(false);
    if (inNativeApp()) history.replaceState(history.state, "", `${location.pathname}#scan`);
    else setReopenCamera((n) => n + 1);
  };
  const codeInput = useRef<HTMLInputElement>(null);
  const customerTop = useRef<HTMLDivElement>(null);
  // A customer whose card was deleted: found by their code, offered to join the current card.
  const [orphanId, setOrphanId] = useState<string | null>(null);
  const orphan = allMembers.find((m) => m.id === orphanId) ?? null;

  useEffect(() => {
    if (memberId) customerTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [memberId]);

  const program = programs.find((p) => p.id === programId) ?? selected;
  const members = programMembers(store, program.id);
  const member = members.find((m) => m.id === memberId) ?? null;
  const memberCard = member ? card(member.id) : { stamps: 0, goal: program.stampsGoal, full: false };
  const filled = memberCard.stamps;

  // Searches every customer, not only the selected card's: a code may belong to another card, or to a deleted one.
  const find = (value: string) => {
    const wanted = value.trim().toLowerCase();
    const found = allMembers.find((m) => memberCode(m).toLowerCase() === wanted);
    const cardOfFound = found ? programs.find((p) => p.id === (found.programId ?? "p1")) : undefined;
    setOrphanId(found && !cardOfFound ? found.id : null);
    setMemberId(cardOfFound ? found!.id : null);
    setNotFound(!found);
    if (cardOfFound && cardOfFound.id !== program.id) setProgramId(cardOfFound.id);
    return cardOfFound ? found : undefined;
  };

  // A scanned card is a visit: the stamp goes on at once. Not on a full card (the reward comes first),
  // nor more than once every 5 minutes for the same card, whichever phone stamped it.
  const stampOnScan = (found: { id: string; name: string; programId?: string }) => {
    const target = programs.find((p) => p.id === (found.programId ?? "p1"));
    if (!target || noStamps(target.type) || target.status === "En pause") return showToast(`${found.name} trouvé`);
    if (card(found.id).full) return showToast(`${found.name} : carte complète, offrez le cadeau !`);
    const lastVisit = Math.max(0, ...store.events.filter((e) => e.memberId === found.id && e.kind === "visit").map((e) => Date.parse(e.at)));
    const wait = Math.ceil((lastVisit + STAMP_EVERY - Date.now()) / 60_000);
    if (wait > 0) return setTooSoon({ name: found.name, minutes: wait });
    const before = card(found.id);
    addEvent(found.id, "visit");
    const stamps = Math.min(before.stamps + 1, before.goal);
    const full = stamps >= before.goal;
    setValidated({ name: found.name, title: "+1 tampon", detail: full ? "Carte complète 🎁 — offrez le cadeau !" : `${stamps} / ${before.goal} tampons`, stamps, goal: before.goal, full });
  };

  const lookup = (e: FormEvent) => {
    e.preventDefault();
    const found = find(code);
    if (found) stampOnScan(found);
  };

  const scanned = (value: string) => {
    const text = value.toUpperCase();
    setCode(text);
    const found = find(text);
    if (found) stampOnScan(found);
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[460px] flex-col bg-cream px-[16px] py-[20px] text-ink">
      <header className="mb-[18px] flex items-start justify-between gap-[12px]">
        <div className="flex min-w-0 flex-col items-center">
          <span className="flex h-[48px] w-fit items-center rounded-[18px] bg-bordeaux px-[12px]">
            <Image src={withBase("/sites/ninaapp/nina-logo-light.png")} alt="Nina" width={349} height={132} priority className="h-[32px] w-auto" />
          </span>
          {store.business?.name && <p className="mt-[6px] max-w-full truncate text-center font-heading text-[18px] leading-[22px]">{store.business.name}</p>}
        </div>
        <span className="mt-[11px] shrink-0 rounded-full bg-panel px-[12px] py-[6px] text-[12px] font-bold tracking-[0.1em] uppercase">Scanner</span>
      </header>

      {!hydrated ? null : (
        <>
          {programs.length > 1 && (
            <select
              value={program.id}
              onChange={(e) => {
                setProgramId(e.target.value);
                setMemberId(null);
              }}
              className="mb-[12px] h-[44px] rounded-[14px] bg-panel px-[12px] text-[15px] font-semibold outline-none"
            >
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          {program.status === "En pause" && (
            <p className="mb-[12px] rounded-[14px] bg-bordeaux/10 px-[12px] py-[10px] text-[13.5px] font-semibold text-bordeaux">
              Ce programme est en pause : réactivez-le depuis le tableau de bord pour {noStamps(program.type) ? "enregistrer des achats" : "ajouter des tampons"}.
            </p>
          )}

          <TodayFigures />

          <InstallTip prompt={installPrompt} />
          {/* Opened from the home screen icon, the scanner is the camera straight away. */}
          <CameraScanner onCode={scanned} autoOpen={standalone() && !inNativeApp()} reopen={reopenCamera} />

          {/* Typing the code is the fallback: a button opens the field. The form stays in the page, hidden,
              because the Nina Scanner iPhone app fills it after a native scan. */}
          {!typing && (
            <button
              type="button"
              onClick={() => {
                setTyping(true);
                requestAnimationFrame(() => codeInput.current?.focus());
              }}
              className="mt-[12px] flex h-[52px] w-full items-center justify-center gap-[8px] rounded-[16px] bg-panel text-[15px] font-semibold"
            >
              <Keyboard className="size-[18px]" /> Taper le code
            </button>
          )}
          <form onSubmit={lookup} className={cn("mt-[12px] rounded-[20px] bg-panel p-[14px]", !typing && "hidden")}>
            <p className="font-heading text-[22px]">Ou tapez le code</p>
            <p className="mb-[10px] text-[13px] text-ink/60">Inscrit sous le QR code de la carte du client.</p>
            <div className="flex gap-[8px]">
              <input
                ref={codeInput}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setNotFound(false);
                }}
                placeholder="Ex. CM-1234"
                autoCapitalize="characters"
                className="h-[48px] min-w-0 flex-1 rounded-[14px] bg-card2 px-[12px] font-mono text-[18px] tracking-[0.08em] outline-none focus:ring-2 focus:ring-bordeaux/40"
              />
              <button className="flex h-[48px] items-center gap-[6px] rounded-[14px] bg-bordeaux px-[16px] font-semibold text-cream">
                <Search className="size-[17px]" /> Trouver
              </button>
            </div>
            {notFound && <p className="mt-[8px] text-[13px] font-semibold text-bordeaux">Aucun client avec ce code.</p>}
          </form>

          {orphan && (
            <section className="mt-[12px] rounded-[20px] bg-panel p-[14px]">
              <p className="font-heading text-[22px]">{orphan.name}</p>
              <p className="mt-[2px] text-[13.5px] text-ink/70">Sa carte de fidélité a été supprimée. Rattachez ce client à « {program.name} » pour continuer.</p>
              <button
                onClick={() => {
                  attachMember(orphan.id, program.id);
                  setMemberId(orphan.id);
                  setOrphanId(null);
                }}
                className="mt-[12px] flex h-[48px] w-full items-center justify-center rounded-[14px] bg-bordeaux text-[15px] font-semibold text-cream"
              >
                Rattacher à « {program.name} »
              </button>
            </section>
          )}

          {/* The customer just found: brought into view, below the camera and the code field. */}
          <div ref={customerTop} className="scroll-mt-[12px]" />
          {member && isPurchaseProgram(program.type) && (
            <section className="mt-[16px] rounded-[20px] bg-panel p-[14px]">
              <p className="mb-[10px] font-heading text-[22px]">{member.name}</p>
              <ScanAmount member={member} program={program} onDone={(d) => setValidated({ name: member.name, ...d, full: false })} />
            </section>
          )}

          {member && program.type === "Réduction" && (
            <section className="mt-[16px] rounded-[20px] bg-panel p-[14px]">
              <p className="mb-[10px] font-heading text-[22px]">{member.name}</p>
              <DiscountCounter member={member} program={program} />
            </section>
          )}

          {member && !noStamps(program.type) && (
            <section className="mt-[16px] rounded-[20px] bg-panel p-[14px]">
              <p className="font-heading text-[22px]">{member.name}</p>
              <p className="text-[13px] text-ink/60">
                {filled} / {memberCard.goal} tampons · {countFor(member.id, "reward")} récompense(s) utilisée(s)
              </p>
              <div className="my-[12px] flex gap-[4px]">
                {Array.from({ length: Math.min(memberCard.goal, 20) }).map((_, i) => (
                  <span key={i} className={cn("h-[8px] flex-1 rounded-full", i < filled ? "bg-bordeaux" : "bg-tile")} />
                ))}
              </div>
              {/* The stamp went on with the scan: only the reward is left to give here. */}
              <button
                disabled={program.status === "En pause" || !memberCard.full}
                onClick={() => addEvent(member.id, "reward")}
                className="flex h-[54px] w-full items-center justify-center gap-[6px] rounded-[16px] bg-gold text-[15px] font-semibold text-ink disabled:bg-ink/15 disabled:text-ink/45"
              >
                <Gift className="size-[18px]" /> Récompense
              </button>
              <p className={cn("mt-[10px] text-center text-[13px]", memberCard.full ? "font-semibold text-olive-dark" : "text-ink/55")}>
                {memberCard.full ? "Carte complète 🎁 — offrez le cadeau !" : `Carte incomplète — ${filled}/${memberCard.goal} tampons.`}
              </p>
            </section>
          )}

          <RecentScans />
        </>
      )}
      <Toast />
      {/* No exit animation: a fading screen left in the page would cover the scanner and block taps. */}
        {validated && (
          <ScanValidated
            key="validated"
            {...validated}
            onDone={() => {
              setValidated(null);
              // A full card stays on screen for the reward; otherwise the next customer can be scanned.
              if (!validated.full) nextCustomer();
            }}
          />
        )}
        {tooSoon && (
          <ScanTooSoon
            key="too-soon"
            {...tooSoon}
            onDone={() => {
              setTooSoon(null);
              nextCustomer();
            }}
          />
        )}
    </main>
  );
}

/** Red screen with a shaking cross: this card already got its stamp a moment ago. */
function ScanTooSoon({ name, minutes, onDone }: { name: string; minutes: number; onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    navigator.vibrate?.([120, 80, 120]);
    const t = setTimeout(() => done.current(), 2200);
    return () => clearTimeout(t);
  }, []);
  return (
    <motion.div
      role="alert"
      onClick={() => done.current()}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-red-600 px-[24px] text-white"
    >
      <motion.svg
        viewBox="0 0 120 120"
        className="size-[132px]"
        initial={{ scale: 0.4, x: 0 }}
        animate={{ scale: 1, x: [0, -14, 14, -10, 10, -5, 5, 0] }}
        transition={{ scale: { type: "spring", stiffness: 320, damping: 18 }, x: { duration: 0.5, delay: 0.25 } }}
      >
        <circle cx="60" cy="60" r="56" className="fill-white/15" />
        <motion.path
          d="M42 42 L78 78 M78 42 L42 78"
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.3, delay: 0.1, ease: "easeOut" }}
        />
      </motion.svg>
      <motion.div initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="mt-[20px] text-center">
        <p className="font-heading text-[32px] leading-[36px]">Déjà tamponné</p>
        <p className="mt-[4px] max-w-[320px] truncate text-[18px] font-semibold text-white/85">{name}</p>
        <p className="mt-[14px] text-[15px] text-white/85">
          Prochain tampon dans {minutes} min
        </p>
      </motion.div>
    </motion.div>
  );
}

/** A stamp (with the card's stamps) or a purchase on a points or cashback card (with the new balance). */
type Validated = { name: string; title: string; detail: string; full: boolean; stamps?: number; goal?: number };

/** Green full screen check mark after a scan: who got the stamp and where their card stands, then it fades out. */
function ScanValidated({ name, title, detail, stamps, goal, full, onDone }: Validated & { onDone: () => void }) {
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    navigator.vibrate?.([40, 60, 40]);
    const t = setTimeout(() => done.current(), full ? 2600 : 1800);
    return () => clearTimeout(t);
  }, [full]);
  return (
    <motion.div
      role="status"
      onClick={() => done.current()}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-green-600 px-[24px] text-white"
    >
      <motion.svg
        viewBox="0 0 120 120"
        className="size-[132px]"
        initial={{ scale: 0.4 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 18 }}
      >
        <circle cx="60" cy="60" r="56" className="fill-cream/15" />
        <motion.path
          d="M36 62 L53 78 L86 44"
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.35, delay: 0.15, ease: "easeOut" }}
        />
      </motion.svg>
      <motion.div initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="mt-[20px] text-center">
        <p className="font-heading text-[34px] leading-[38px]">{title}</p>
        <p className="mt-[4px] max-w-[320px] truncate text-[18px] font-semibold text-cream/85">{name}</p>
      </motion.div>
      {stamps !== undefined && goal !== undefined && (
      <div className="mt-[22px] flex max-w-[320px] flex-wrap justify-center gap-[6px]">
        {Array.from({ length: Math.min(goal, 20) }).map((_, i) => (
          <motion.span
            key={i}
            className={cn("size-[14px] rounded-full", i < stamps ? "bg-cream" : "bg-cream/20")}
            initial={i === stamps - 1 ? { scale: 0 } : false}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 14, delay: 0.45 }}
          />
        ))}
      </div>
      )}
      <p className="mt-[12px] text-[15px] text-cream/80">{detail}</p>
    </motion.div>
  );
}

function Toast() {
  const { toast } = useDashboard();
  if (!toast) return null;
  return (
    <div role="status" className="fixed inset-x-0 bottom-[20px] mx-auto w-fit rounded-[14px] bg-ink px-[16px] py-[10px] text-[14px] font-semibold text-cream shadow-lg">
      {toast}
    </div>
  );
}

const isToday = (at: string) => new Date(at).toDateString() === new Date().toDateString();

/** The day at the counter: scans, new customers and rewards since this morning. */
function TodayFigures() {
  const { events, members } = useDashboard();
  const today = events.filter((e) => isToday(e.at));
  const figures = [
    { label: "Scans du jour", value: today.filter((e) => e.kind === "visit").length, dot: "bg-bordeaux" },
    { label: "Inscrits", value: members.filter((m) => m.joinedAt && isToday(m.joinedAt)).length, dot: "bg-gold" },
    { label: "Récompenses", value: today.filter((e) => e.kind === "reward").length, dot: "bg-olive-dark" },
  ];
  return (
    <div className="mb-[12px] rounded-[20px] bg-panel p-[14px]">
      <div className="mb-[10px] flex items-center justify-between">
        <p className="text-[11px] font-bold tracking-[0.12em] text-ink/50 uppercase">Aperçu</p>
        <Link href="/scanner/statistiques" className="flex h-[32px] items-center gap-[4px] rounded-full bg-card2 px-[12px] text-[13px] font-semibold">
          Tout voir <ArrowUpRight className="size-[14px]" />
        </Link>
      </div>
      <div className="grid grid-cols-3 gap-[8px]">
        {figures.map((f) => (
          <div key={f.label}>
            <p className="flex items-start gap-[6px] text-[12.5px] leading-[15px] text-ink/60">
              <span className={cn("mt-[3px] size-[8px] shrink-0 rounded-full", f.dot)} />
              {f.label}
            </p>
            <p className="mt-[4px] font-heading text-[28px] leading-[32px] tabular-nums">{f.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

const timeOf = (at: string) =>
  isToday(at) ? new Date(at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : new Date(at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

/** The last scans, to check at a glance that a stamp or a reward went through. */
function RecentScans() {
  const { events, members, programs } = useDashboard();
  const recent = [...events].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 3);
  if (!recent.length) return null;
  const memberOf = (id: string) => members.find((m) => m.id === id);
  return (
    <div className="mt-[16px]">
      <div className="mb-[6px] flex items-center justify-between">
        <p className="text-[11px] font-bold tracking-[0.12em] text-ink/50 uppercase">Derniers passages</p>
        {events.length > 3 && (
          <Link href="/scanner/statistiques#activite" className="flex h-[28px] items-center gap-[4px] rounded-full bg-panel px-[10px] text-[12.5px] font-semibold">
            Voir la suite <ArrowUpRight className="size-[13px]" />
          </Link>
        )}
      </div>
      <ul className="divide-y divide-ink/10 rounded-[20px] bg-panel px-[14px]">
        {recent.map((e) => {
          const m = memberOf(e.memberId);
          const label = eventLabel(e, programs.find((p) => p.id === (m?.programId ?? "p1"))?.type);
          return (
            <li key={e.id} className="flex items-center gap-[10px] py-[10px]">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold">{m?.name ?? "Client supprimé"}</span>
                <span className="block truncate text-[12.5px] text-ink/60">
                  {label.title}
                  {label.detail ? ` · ${label.detail}` : ""}
                </span>
              </span>
              <span className="shrink-0 text-[12.5px] text-ink/55 tabular-nums">{timeOf(e.at)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
