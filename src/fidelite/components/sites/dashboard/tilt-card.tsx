"use client";

import { motion, useAnimate, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useEffect, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// Pass preview held "in the hand": it tilts towards the pointer with a light reflection
// following it, then settles back flat; every few seconds a shine sweeps across it, like on a
// payment card. Tilt is off for touch screens; everything is off with reduced motion.

const MAX_TILT = 9; // degrees
const SPRING = { stiffness: 260, damping: 22, mass: 0.6 };

/**
 * The shine band, started imperatively: the card sits in an AnimatePresence that skips mount
 * animations, which would leave a declarative loop stuck at its end.
 */
function ShineSweep() {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  useEffect(() => {
    if (!scope.current) return;
    const controls = animate(scope.current, { x: ["-130%", "130%"] }, { duration: 1.2, ease: "easeInOut", repeat: Infinity, repeatDelay: 3.6, delay: 1.4 });
    return () => controls.stop();
  }, [animate, scope]);
  return (
    <span
      ref={scope}
      className="absolute inset-y-0 left-0 w-full -translate-x-[130%] mix-blend-soft-light"
      style={{ background: "linear-gradient(105deg, transparent 30%, rgba(255,255,255,0.7) 50%, transparent 70%)" }}
    />
  );
}

export function TiltCard({ children, className, radius = 18 }: { children: ReactNode; className?: string; radius?: number }) {
  const reduce = useReducedMotion();
  // Pointer position over the card, 0 → 1 on each axis (0.5 = centre, card flat).
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const hover = useMotionValue(0);
  const rotateY = useSpring(useTransform(px, [0, 1], [-MAX_TILT, MAX_TILT]), SPRING);
  const rotateX = useSpring(useTransform(py, [0, 1], [MAX_TILT, -MAX_TILT]), SPRING);
  const glare = useSpring(hover, SPRING);
  const glareX = useTransform(px, (v) => `${v * 100}%`);
  const glareY = useTransform(py, (v) => `${v * 100}%`);
  const background = useMotionTemplate`radial-gradient(circle 170px at ${glareX} ${glareY}, rgba(255,255,255,0.5), rgba(255,255,255,0) 100%)`;

  if (reduce) return <div className={className}>{children}</div>;

  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
    hover.set(1);
  };
  const leave = () => {
    px.set(0.5);
    py.set(0.5);
    hover.set(0);
  };

  return (
    <motion.div
      onPointerMove={move}
      onPointerLeave={leave}
      style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
      className={cn("relative", className)}
    >
      {children}
      {/* Shine sweeping across the card now and then. */}
      <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden" style={{ borderRadius: radius }}>
        <ShineSweep />
      </span>
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0 mix-blend-soft-light"
        style={{ background, opacity: glare, borderRadius: radius }}
      />
    </motion.div>
  );
}
