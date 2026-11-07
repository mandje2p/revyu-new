"use client";

import { useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, PartyPopper, ScanLine, Store, WalletCards } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useDashboard } from "./store";
import { Panel } from "./ui";

type Step = { title: string; text: string; action: string; icon: ReactNode; done: boolean; run: () => void };

/**
 * The three steps a new merchant goes through, in order: the business, the loyalty card, then the first visit.
 * `show` is true while one is left (and once the last one is done in this visit, to say the programme is ready).
 */
export function useGettingStarted() {
  const router = useRouter();
  const { businesses, programs, events, openModal, hydrated } = useDashboard();
  const steps: Step[] = [
    {
      title: "Ajoutez votre commerce",
      text: "Son nom et son adresse s’affichent sur la carte de vos clients.",
      action: "Ajouter mon commerce",
      icon: <Store />,
      done: businesses.length > 0,
      run: () => openModal("business"),
    },
    {
      title: "Créez votre carte de fidélité",
      text: "Tampons, cashback, réduction ou points : choisissez ce que gagnent vos clients.",
      action: "Créer ma carte",
      icon: <WalletCards />,
      done: programs.length > 0,
      run: () => router.push("/programmes/nouveau"),
    },
    {
      title: "Scannez votre première visite",
      text: "Ouvrez le scanner sur le téléphone du comptoir et scannez la carte d’un client.",
      action: "Ouvrir le scanner",
      icon: <ScanLine />,
      done: events.some((e) => e.kind === "visit"),
      run: () => openModal("scanner"),
    },
  ];
  const left = steps.filter((s) => !s.done).length;
  // Remembers that this visit started with steps left, so finishing the last one shows « prêt » instead of vanishing.
  const sawLeft = useRef(false);
  if (hydrated && left > 0) sawLeft.current = true;
  const [closed, setClosed] = useState(false);
  return { steps, left, show: hydrated && !closed && (left > 0 || sawLeft.current), close: () => setClosed(true) };
}

/** « Pour bien démarrer »: shown on the dashboard of a new account instead of its empty figures. */
export function GettingStarted({ guide }: { guide: ReturnType<typeof useGettingStarted> }) {
  const { steps, left, close } = guide;
  const current = steps.findIndex((s) => !s.done);
  const doneCount = steps.length - left;

  return (
    <Panel className="p-[20px] lg:p-[24px]">
      <AnimatePresence mode="wait" initial={false}>
        {left === 0 ? (
          <motion.div
            key="ready"
            className="flex flex-col items-start gap-[12px] sm:flex-row sm:items-center"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="flex size-[48px] shrink-0 items-center justify-center rounded-full bg-bordeaux text-cream">
              <PartyPopper className="size-[22px]" />
            </span>
            <div className="flex-1">
              <h2 className="font-heading text-[24px] leading-[28px]">Votre programme est prêt</h2>
              <p className="mt-[4px] text-[14px] text-ink/60">Vos clients peuvent collecter leurs avantages. Suivez leurs visites ci-dessous.</p>
            </div>
            <button type="button" onClick={close} className="h-[42px] rounded-[12px] bg-bordeaux px-[20px] text-[14px] font-semibold text-cream hover:bg-bordeaux/90">
              C’est parti
            </button>
          </motion.div>
        ) : (
          <motion.div key="steps" exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
            <div className="flex items-end justify-between gap-[12px]">
              <div>
                <h2 className="font-heading text-[24px] leading-[28px]">Pour bien démarrer</h2>
                <p className="mt-[4px] text-[14px] text-ink/60">Trois étapes pour lancer votre carte de fidélité.</p>
              </div>
              <span className="shrink-0 rounded-full bg-gold/25 px-[10px] py-[2px] text-[13px] font-bold text-ink/80 tabular-nums">
                {doneCount}/{steps.length}
              </span>
            </div>
            {/* Progress: one segment per step. */}
            <div className="mt-[16px] flex gap-[4px]">
              {steps.map((s, i) => (
                <div key={s.title} className="h-[4px] flex-1 overflow-hidden rounded-full bg-ink/10">
                  <motion.div
                    className="h-full origin-left rounded-full bg-bordeaux"
                    initial={false}
                    animate={{ scaleX: s.done ? 1 : 0 }}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: i * 0.08 }}
                  />
                </div>
              ))}
            </div>

            <ol className="mt-[16px] grid gap-[8px] lg:grid-cols-3">
              {steps.map((s, i) => {
                const now = i === current;
                const locked = !s.done && !now;
                return (
                  <li
                    key={s.title}
                    className={cn(
                      "flex flex-col rounded-[16px] p-[16px] transition-colors",
                      now ? "bg-cream shadow-[0_8px_24px_-12px_rgba(0,0,0,0.25)]" : "bg-card2",
                      locked && "opacity-55",
                    )}
                  >
                    <div className="flex items-center gap-[12px]">
                      <span
                        className={cn(
                          "flex size-[36px] shrink-0 items-center justify-center rounded-full [&_svg]:size-[18px]",
                          s.done ? "bg-bordeaux text-cream" : now ? "bg-bordeaux/10 text-bordeaux" : "bg-ink/8 text-ink/50",
                        )}
                      >
                        {s.done ? <Check strokeWidth={2.5} /> : s.icon}
                      </span>
                      <span className="text-[12px] font-semibold text-ink/50">Étape {i + 1}</span>
                    </div>
                    <p className={cn("mt-[12px] text-[16px] font-semibold", s.done && "text-ink/50 line-through decoration-ink/30")}>{s.title}</p>
                    <p className="mt-[4px] flex-1 text-[13px] text-ink/60">{s.text}</p>
                    {now && (
                      <button
                        type="button"
                        onClick={s.run}
                        className="mt-[16px] flex h-[44px] items-center justify-center gap-[8px] rounded-[12px] bg-bordeaux px-[16px] text-[14px] font-semibold text-cream hover:bg-bordeaux/90"
                      >
                        {s.action}
                        <ArrowRight className="size-[16px]" />
                      </button>
                    )}
                    {locked && <p className="mt-[16px] text-[12px] font-semibold text-ink/45">Après l’étape {i}</p>}
                  </li>
                );
              })}
            </ol>
          </motion.div>
        )}
      </AnimatePresence>
    </Panel>
  );
}
