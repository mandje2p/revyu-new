"use client";

import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import type { PointerEvent, ReactNode } from "react";
import { cn } from "@/lib/utils";

// Pass preview held "in the hand": it tilts towards the pointer with a light reflection
// following it, then settles back flat. Off for touch screens and reduced motion.

const MAX_TILT = 9; // degrees
const SPRING = { stiffness: 260, damping: 22, mass: 0.6 };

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
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0 mix-blend-soft-light"
        style={{ background, opacity: glare, borderRadius: radius }}
      />
    </motion.div>
  );
}
