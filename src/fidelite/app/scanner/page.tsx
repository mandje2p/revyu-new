"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { motion } from "motion/react";
import { BarChart3, Gift, Keyboard, Search } from "lucide-react";
import { CameraScanner } from "@/components/sites/dashboard/camera-scanner";
import { AmountPad, PurchaseCustomer } from "@/components/sites/dashboard/scan-amount";
import { DiscountCounter } from "@/components/sites/dashboard/discount-counter";
import { earning, formatCredit, isPurchaseProgram, noStamps, parseEuros, pointRewards, pointsPerEuro } from "@/lib/purchases";
import { NoProgram } from "@/components/sites/dashboard/no-program";
import type { Member } from "@/components/sites/dashboard/data";
import { InstallTip, inNativeApp, standalone, useWebApp } from "@/components/sites/dashboard/web-app";
import { memberCode, programMembers, useDashboard, type Program } from "@/components/sites/dashboard/store";
import { cn } from "@/lib/utils";
import { withBase } from "@/lib/base-path";

// Counter-side scanner: nothing but the camera. A stamp card gets its stamp as soon as it is scanned;
// for Points or Cashback the amount is typed first on the keypad under the camera, then the scan credits it.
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
  const { programs, countFor, card, addEvent, addPurchase, balance, attachMember, hydrated, members: allMembers, showToast } = store;
  const [programId, setProgramId] = useState(selected.id);
  const [code, setCode] = useState("");
  const [memberId, setMemberId] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [typing, setTyping] = useState(false);
  // The stamp just given, shown full screen for a moment; then the scanner is ready for the next customer.
  const [validated, setValidated] = useState<Validated | null>(null);
  const [reopenCamera, setReopenCamera] = useState(0);
  // Points or Cashback: the amount of the purchase, typed before scanning.
  const [amount, setAmount] = useState("");
  const amountProgram = programs.find((p) => isPurchaseProgram(p.type));
  // The same card scanned again within 5 minutes: a red screen says so, then the scanner comes back.
  const [tooSoon, setTooSoon] = useState<{ name: string; minutes: number } | null>(null);

  const nextCustomer = () => {
    setMemberId(null);
    setAmount("");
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

  // A scanned card is credited at once. Stamp card: one stamp, not on a full card (the reward comes
  // first), nor more than once every 5 minutes for the same card, whichever phone stamped it.
  // Points or Cashback: the amount typed before the scan; with no amount, the customer opens.
  const creditOnScan = (found: Member) => {
    const target = programs.find((p) => p.id === (found.programId ?? "p1"));
    if (!target || target.status === "En pause") return showToast(`${found.name} trouvé`);
    if (isPurchaseProgram(target.type)) {
      const cents = parseEuros(amount);
      if (!cents) return;
      const won = earning(target, found, store.events, new Date().toISOString()).earn(cents);
      const total = balance(found.id) + won;
      addPurchase(found.id, cents);
      setAmount("");
      // A gift now paid for: the customer stays on screen to receive it.
      const gift = target.type === "Points" && pointRewards(target).some((r) => total >= r.cost);
      const unit = (n: number) => formatCredit(target.type, n);
      return setValidated({ name: found.name, title: `+${unit(won)}`, detail: gift ? "Un cadeau est disponible 🎁" : `${target.type === "Points" ? "Points" : "Cagnotte"} : ${unit(total)}`, full: gift });
    }
    if (noStamps(target.type)) return;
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

  // What the typed amount will earn (the card's usual rate; a VIP or a referral may get more).
  const typedCents = parseEuros(amount);
  const amountHint =
    amountProgram && typedCents
      ? `+${formatCredit(amountProgram.type, Math.floor((typedCents * (amountProgram.type === "Points" ? pointsPerEuro(amountProgram.design) : amountProgram.stampsGoal)) / 100))} au scan`
      : "";

  const lookup = (e: FormEvent) => {
    e.preventDefault();
    const found = find(code);
    if (found) creditOnScan(found);
  };

  const scanned = (value: string) => {
    const text = value.toUpperCase();
    setCode(text);
    const found = find(text);
    if (found) creditOnScan(found);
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
        <Link href="/scanner/statistiques" aria-label="Statistiques" className="mt-[4px] flex size-[42px] shrink-0 items-center justify-center rounded-full bg-panel">
          <BarChart3 className="size-[19px]" />
        </Link>
      </header>

      {!hydrated ? null : (
        <>
          {program.status === "En pause" && (
            <p className="mb-[12px] rounded-[14px] bg-bordeaux/10 px-[12px] py-[10px] text-[13.5px] font-semibold text-bordeaux">
              Ce programme est en pause : réactivez-le depuis le tableau de bord pour {noStamps(program.type) ? "enregistrer des achats" : "ajouter des tampons"}.
            </p>
          )}

          <InstallTip prompt={installPrompt} />
          {/* Opened from the home screen icon, the scanner is the camera straight away. */}
          <CameraScanner onCode={scanned} autoOpen={standalone() && !inNativeApp()} reopen={reopenCamera} />

          {amountProgram && (
            <AmountPad value={amount} onChange={setAmount} hint={amountHint} />
          )}

          {/* Typing the code is the fallback: a button opens the field. The form stays in the page, hidden,
              because the Nina Scanner iPhone app fills it after a native scan. */}
          {!typing && (
            <button
              type="button"
              onClick={() => {
                setTyping(true);
                requestAnimationFrame(() => codeInput.current?.focus());
              }}
              className="mx-auto mt-[10px] flex h-[40px] items-center justify-center gap-[6px] px-[12px] text-[14px] font-semibold text-ink/60"
            >
              <Keyboard className="size-[16px]" /> Taper le code de la carte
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
          {member && isPurchaseProgram(program.type) && !validated && (
            <section className="mt-[16px] rounded-[20px] bg-panel p-[14px]">
              <p className="mb-[6px] font-heading text-[22px]">{member.name}</p>
              <PurchaseCustomer member={member} program={program} onDone={(d) => setValidated({ name: member.name, ...d, full: false })} onClose={nextCustomer} />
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
