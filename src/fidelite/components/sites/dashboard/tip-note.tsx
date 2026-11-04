"use client";

import { useAnimate, useReducedMotion } from "motion/react";
import { useEffect, type ReactNode } from "react";
import { Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A tip pinned like a golden sticky note: it pops in, then its bulb lights up and keeps a soft glow.
 * Animated imperatively because the wizard's AnimatePresence skips children's mount animations.
 */
export function TipNote({ children, className }: { children: ReactNode; className?: string }) {
  const [scope, animate] = useAnimate();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;
    animate(scope.current, { opacity: [0, 1], scale: [0.6, 1], rotate: [6, -2] }, { type: "spring", stiffness: 380, damping: 16 });
    animate("[data-bulb]", { rotate: [0, -16, 12, -6, 0], scale: [1, 1.2, 1] }, { delay: 0.35, duration: 0.7 });
    const glow = animate(
      "[data-glow]",
      { opacity: [0.35, 0.9, 0.35], scale: [0.85, 1.25, 0.85] },
      { delay: 0.5, duration: 2.4, repeat: Infinity, ease: "easeInOut" },
    );
    return () => glow.stop();
  }, [animate, scope, reduceMotion]);

  return (
    <div
      ref={scope}
      className={cn(
        "relative max-w-[280px] -rotate-2 rounded-[16px] border border-gold/40 bg-[#fdf1d8] py-[12px] pr-[16px] pl-[14px] text-left shadow-[0_14px_30px_-16px_rgba(217,154,43,0.75)]",
        className,
      )}
    >
      {/* Strip of tape holding the note. */}
      <span className="absolute -top-[9px] left-1/2 h-[18px] w-[64px] -translate-x-1/2 rotate-3 rounded-[3px] bg-cream/80 shadow-[0_1px_3px_rgba(32,30,29,0.15)]" />
      <div className="flex gap-[12px]">
        <span className="relative mt-[2px] flex size-[34px] shrink-0 items-center justify-center">
          <span data-glow className="absolute inset-0 rounded-full bg-gold/50 blur-[8px]" />
          <span data-bulb className="relative flex size-[34px] items-center justify-center rounded-full bg-gold text-cream">
            <Lightbulb className="size-[18px]" strokeWidth={2.4} />
          </span>
        </span>
        <div>
          <p className="font-heading text-[18px] leading-[22px] text-bordeaux">Astuce</p>
          <p className="mt-[2px] text-[13.5px] leading-[18px] text-ink/80">{children}</p>
        </div>
      </div>
    </div>
  );
}
