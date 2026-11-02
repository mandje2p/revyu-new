"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Split-flap style counter: starts on "—", then flips each digit into place.
export function FlipNumber({
  value,
  delay = 0,
  className,
}: {
  value: number | string;
  delay?: number;
  className?: string;
}) {
  const [shown, setShown] = useState<string>("—");

  useEffect(() => {
    const id = setTimeout(() => setShown(String(value)), delay * 1000);
    return () => clearTimeout(id);
  }, [value, delay]);

  return (
    <span className={cn("inline-flex [perspective:400px]", className)}>
      {shown.split("").map((char, i) => (
        <span key={i} className="relative inline-block overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={char}
              className="inline-block origin-top"
              initial={{ rotateX: -90, y: "-30%", opacity: 0 }}
              animate={{ rotateX: 0, y: "0%", opacity: 1 }}
              exit={{ rotateX: 90, y: "30%", opacity: 0 }}
              transition={{ duration: 0.55, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
            >
              {char}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}
