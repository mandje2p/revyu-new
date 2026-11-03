"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

// A pass that turns over between its front and back (« Voir le verso / le recto »): both faces
// share one grid cell, back to back, and each hides its own back side, so the card really rotates.
// The 3D settings are inline styles, not CSS classes: they work even before app.css is rebuilt or reloaded.

const FACE = { gridArea: "1 / 1", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" } as const;

export function FlipCard({ back, front, rear }: { back: boolean; front: ReactNode; rear: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      style={{ display: "grid", transformStyle: "preserve-3d", transformPerspective: 1200 }}
      initial={false}
      animate={{ rotateY: back ? 180 : 0 }}
      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 110, damping: 16 }}
    >
      <div style={FACE} aria-hidden={back}>
        {front}
      </div>
      <div style={{ ...FACE, transform: "rotateY(180deg)" }} aria-hidden={!back}>
        {rear}
      </div>
    </motion.div>
  );
}
