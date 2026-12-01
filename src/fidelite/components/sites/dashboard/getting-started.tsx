"use client";

import { useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, PartyPopper, Printer, ScanLine, Store, WalletCards } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { withBase } from "@/lib/base-path";
import { useDashboard } from "./store";
import { Panel } from "./ui";

type Step = {
  title: string;
  text: string;
  action: string;
  icon: ReactNode;
  done: boolean;
  run: () => void;
  /** A second way to do the step, as a quiet link under the button. */
  alt?: { label: string; run: () => void };
};

/**
 * The steps a new merchant goes through, in order: the business, the loyalty card, a first customer, then their first visit.
 * `show` is true while one is left (and once the last one is done in this visit, to say the programme is ready).
 */
export function useGettingStarted() {
  const router = useRouter();
  const { businesses, programs, program, members, events, openModal, hydrated } = useDashboard();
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
      // Done once a customer has signed up: the app can't see a poster being printed, but it sees the sign-up.
      title: "Inscrivez votre premier client",
      text: "Posez l’affiche au comptoir : vos clients scannent son QR code et la carte arrive dans leur téléphone.",
      action: "Imprimer mon affiche",
      icon: <Printer />,
      done: members.length > 0,
      run: () => (program?.passId ? window.open(withBase(`/affiche/${program.passId}`), "_blank", "noopener") : router.push("/dashboard/loyalty")),
      alt: { label: "Ou partager le lien d’inscription", run: () => router.push("/dashboard/loyalty") },
    },
    {
      title: "Scannez sa première visite",
      text: "Ouvrez le scanner sur le téléphone du comptoir et scannez la carte du client.",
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

const POPUP_INTRO = ["Bienvenue sur Nina Fidélité", "Bravo, votre commerce est créé", "Faites connaître votre carte", "Plus qu’une étape"];

/**
 * The next step, in a window in the middle of the page, when a new merchant lands on the dashboard.
 * « Plus tard » hides it for that step until the browser is closed; the card on the page stays.
 */
export function StepPopup({ guide }: { guide: ReturnType<typeof useGettingStarted> }) {
  const { modal } = useDashboard();
  const { steps, left } = guide;
  const current = steps.findIndex((s) => !s.done);
  const key = `fidelite-guide-vu-${current}`;
  const [seen, setSeen] = useState<string[]>(() => {
    try {
      return Object.keys(sessionStorage).filter((k) => k.startsWith("fidelite-guide-vu-"));
    } catch {
      return [];
    }
  });
  const hide = () => {
    try {
      sessionStorage.setItem(key, "1");
    } catch {
      // Private mode: it just shows again next time.
    }
    setSeen((s) => [...s, key]);
  };
  const open = guide.show && left > 0 && !modal && !seen.includes(key);
  const step = steps[current];

  return (
    <AnimatePresence>
      {open && step && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-[16px] backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onMouseDown={(e: React.MouseEvent) => e.target === e.currentTarget && hide()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={POPUP_INTRO[current]}
            className="w-full max-w-[420px] rounded-[24px] bg-panel p-[24px] text-center text-ink shadow-2xl"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1], delay: 0.3 }}
          >
            <span className="mx-auto flex size-[56px] items-center justify-center rounded-full bg-bordeaux text-cream [&_svg]:size-[26px]">{step.icon}</span>
            <p className="mt-[16px] text-[13px] font-semibold text-ink/50">
              Étape {current + 1} sur {steps.length}
            </p>
            <h2 className="mt-[4px] font-heading text-[26px] leading-[30px]">{POPUP_INTRO[current]}</h2>
            <p className="mt-[8px] text-[15px] text-ink/70">
              <strong className="font-semibold text-ink">{step.title}.</strong> {step.text}
            </p>
            <div className="mt-[16px] flex justify-center gap-[6px]">
              {steps.map((s, i) => (
                <span key={s.title} className={cn("h-[6px] rounded-full", i === current ? "w-[20px] bg-bordeaux" : s.done ? "w-[6px] bg-bordeaux" : "w-[6px] bg-ink/15")} />
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                hide();
                step.run();
              }}
              className="mt-[20px] flex h-[48px] w-full items-center justify-center gap-[8px] rounded-[14px] bg-bordeaux text-[15px] font-semibold text-cream hover:bg-bordeaux/90"
            >
              {step.action}
              <ArrowRight className="size-[16px]" />
            </button>
            {step.alt && (
              <button
                type="button"
                onClick={() => {
                  hide();
                  step.alt!.run();
                }}
                className="mt-[8px] h-[40px] w-full rounded-[12px] bg-card2 text-[14px] font-semibold hover:bg-tile"
              >
                {step.alt.label}
              </button>
            )}
            <button type="button" onClick={hide} className="mt-[8px] h-[40px] w-full rounded-[12px] text-[14px] font-semibold text-ink/55 hover:text-ink">
              Plus tard
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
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
                <p className="mt-[4px] text-[14px] text-ink/60">Quatre étapes pour lancer votre carte de fidélité.</p>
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

            <ol className="mt-[16px] grid gap-[8px] md:grid-cols-2 xl:grid-cols-4">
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
                    {now && s.alt && (
                      <button type="button" onClick={s.alt.run} className="mt-[8px] text-[13px] font-semibold text-ink/60 underline decoration-ink/25 underline-offset-[3px] hover:text-ink">
                        {s.alt.label}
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
