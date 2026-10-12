import React from "react";
import { cn } from "../../lib/utils";

export type NinaTagTone = "sage" | "gold" | "bordeaux" | "tint" | "neutral" | "sand" | "danger";

const TONES: Record<NinaTagTone, string> = {
  sage: "bg-nina-sage-bg text-nina-sage-ink",
  gold: "bg-nina-gold text-nina-bordeaux-ink",
  bordeaux: "bg-nina-bordeaux text-nina-card",
  tint: "bg-nina-tint text-nina-bordeaux",
  neutral: "bg-nina-field text-nina-muted",
  sand: "bg-nina-sand text-nina-bordeaux",
  danger: "bg-[#D92D20] text-white",
};

type TagProps = React.HTMLAttributes<HTMLSpanElement> & {
  tone?: NinaTagTone;
  icon?: React.ReactNode;
};

/** Étiquette pilule (statut, plan, « Bientôt »…). */
export const Tag = ({ tone = "neutral", icon, className, children, ...props }: TagProps): JSX.Element => (
  <span
    className={cn(
      "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-bold leading-none",
      TONES[tone],
      className,
    )}
    {...props}
  >
    {icon}
    {children}
  </span>
);
