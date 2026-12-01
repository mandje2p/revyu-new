"use client";

import { motion } from "motion/react";

// "Bonjour" shows first, then the name (first name, or the business's) slides in once it has "loaded".
export function Greeting({ name }: { name: string }) {
  return (
    <span className="inline-flex overflow-hidden">
      Bonjour
      {name && (
        <motion.span
          key={name}
          className="inline-block whitespace-pre"
          initial={{ opacity: 0, y: "60%", filter: "blur(4px)" }}
          animate={{ opacity: 1, y: "0%", filter: "blur(0px)" }}
          transition={{ delay: 0.45, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          {`, ${name}`}
        </motion.span>
      )}
    </span>
  );
}
