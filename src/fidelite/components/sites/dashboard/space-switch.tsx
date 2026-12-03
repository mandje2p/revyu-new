"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "motion/react";
import { Gift, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { SPRING } from "./ui";

/**
 * Passer de Nina Fidélité à Nina (avis) : une pastille « ★ Avis | 🎁 Fidélité » en haut de l'écran.
 * Chaque espace a sa couleur — Nina en bordeaux, Fidélité en or — et le changement se joue comme un
 * changement d'onglet : la pastille glisse, puis la couleur de l'espace d'arrivée envahit l'écran
 * depuis le point cliqué pendant que la page se charge.
 */

export const SPACE_COLORS = { nina: "#7b1f1f", fidelite: "#d99a2b" } as const;
/** Adresse de Nina (son tableau de bord) ; `depuis=fidelite` lui permet de jouer son animation d'arrivée. */
export const NINA_URL = "/dashboard?depuis=fidelite";

type Leave = { x: number; y: number };
const LEAVE_EVENT = "nina-fidelite:leave";

/** Quitte Fidélité pour Nina avec la transition (depuis la pastille, le menu ou « Retour à Nina »). */
export function leaveToNina(from?: { clientX: number; clientY: number } | null) {
  const at: Leave = from ? { x: from.clientX, y: from.clientY } : { x: window.innerWidth / 2, y: 40 };
  window.dispatchEvent(new CustomEvent<Leave>(LEAVE_EVENT, { detail: at }));
}

export function SpaceSwitch({ className }: { className?: string }) {
  // Un identifiant par pastille : il y en a deux sur la page (grand écran et téléphone).
  const id = useId();
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    // Retour arrière depuis Nina : la page revient du cache telle qu'on l'a quittée, pastille sur « Nina ».
    const reset = (e: PageTransitionEvent) => e.persisted && setLeaving(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  const active = leaving ? "nina" : "fidelite";
  const tabs = [
    // Nina = les avis (étoile), Fidélité = les cartes et cadeaux.
    { key: "nina", label: "Avis", icon: Star },
    { key: "fidelite", label: "Fidélité", icon: Gift },
  ] as const;
  return (
    <div role="tablist" aria-label="Espace" className={cn("relative flex h-[46px] shrink-0 items-center rounded-full bg-tile/70 p-[4px]", className)}>
      {tabs.map((t) => {
        const on = active === t.key;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={(e) => {
              if (t.key !== "nina" || leaving) return;
              setLeaving(true);
              leaveToNina(e);
            }}
            className={cn(
              "relative flex h-[38px] items-center gap-[7px] rounded-full px-[15px] text-[14.5px] font-semibold transition-colors duration-300",
              on ? (t.key === "nina" ? "text-cream" : "text-ink") : "text-ink/55 hover:text-ink",
            )}
          >
            {on && <motion.span layoutId={`space-thumb-${id}`} className="absolute inset-0 rounded-full shadow-[0_6px_16px_-8px_rgba(32,30,29,0.55)]" style={{ background: SPACE_COLORS[t.key] }} transition={SPRING} />}
            <t.icon aria-hidden className="relative size-[16px]" strokeWidth={2.2} />
            <span className="relative">{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

const ease = [0.65, 0, 0.35, 1] as const;

/**
 * Les animations entre les deux espaces, montées une fois dans le tableau de bord :
 * - départ vers Nina : le bordeaux s'étend en cercle depuis le point cliqué, puis Nina s'ouvre ;
 * - arrivée depuis Nina : l'écran part du bordeaux, passe à l'or de Fidélité, puis s'ouvre en cercle.
 */
export function SpaceTransition() {
  const reduce = useReducedMotion();
  const [leave, setLeave] = useState<Leave | null>(null);
  const [arriving, setArriving] = useState(() => cameFromNina());

  useEffect(() => {
    const onLeave = (e: Event) => setLeave((e as CustomEvent<Leave>).detail);
    const onShow = (e: PageTransitionEvent) => e.persisted && setLeave(null);
    window.addEventListener(LEAVE_EVENT, onLeave);
    window.addEventListener("pageshow", onShow);
    return () => {
      window.removeEventListener(LEAVE_EVENT, onLeave);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);

  useEffect(() => {
    if (!leave) return;
    // Pendant le cercle, on charge déjà Nina ; sans animation (réglage du téléphone), on y va tout de suite.
    const t = window.setTimeout(() => window.location.assign(NINA_URL), reduce ? 0 : 420);
    return () => window.clearTimeout(t);
  }, [leave, reduce]);

  useEffect(() => {
    if (!arriving) return;
    // `depuis=nina` a servi : on le retire de l'adresse pour ne pas rejouer l'animation en rechargeant.
    const url = new URL(window.location.href);
    if (url.searchParams.has("depuis")) {
      url.searchParams.delete("depuis");
      window.history.replaceState(window.history.state, "", url);
    }
  }, [arriving]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <>
      {leave && !reduce && (
        <motion.div
          aria-hidden
          className="fixed inset-0 z-[200] flex items-center justify-center"
          style={{ background: SPACE_COLORS.nina }}
          initial={{ clipPath: `circle(0px at ${leave.x}px ${leave.y}px)` }}
          animate={{ clipPath: `circle(150vmax at ${leave.x}px ${leave.y}px)` }}
          transition={{ duration: 0.5, ease }}
        >
          <motion.span className="font-heading text-[34px] text-cream" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22, duration: 0.3 }}>
            Nina
          </motion.span>
        </motion.div>
      )}
      {arriving && !reduce && (
        <motion.div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-[200] flex items-center justify-center"
          initial={{ background: SPACE_COLORS.nina, clipPath: "circle(150vmax at 50% 40px)" }}
          animate={{ background: SPACE_COLORS.fidelite, clipPath: "circle(0px at 50% 40px)" }}
          transition={{ background: { duration: 0.35 }, clipPath: { delay: 0.4, duration: 0.55, ease } }}
          onAnimationComplete={() => setArriving(false)}
        >
          <motion.span className="font-heading text-[34px] text-ink" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 0.45, duration: 0.25 }}>
            Fidélité
          </motion.span>
        </motion.div>
      )}
    </>,
    document.body,
  );
}

/** Arrivée depuis Nina : `?depuis=nina`, ou une page de Nina juste avant (hors connexion). */
function cameFromNina() {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(window.location.search).get("depuis") === "nina") return true;
  try {
    const ref = new URL(document.referrer);
    return ref.origin === window.location.origin && !ref.pathname.startsWith("/fidelite") && !/^\/(login|register|inscription|connexion)/.test(ref.pathname);
  } catch {
    return false;
  }
}
