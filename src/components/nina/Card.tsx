import React from "react";
import { cn } from "../../lib/utils";

export type NinaCardTone = "cream" | "bordeaux" | "sand" | "field";

const TONES: Record<NinaCardTone, string> = {
  cream: "bg-nina-card text-nina-ink",
  bordeaux: "bg-nina-bordeaux text-nina-card",
  sand: "bg-nina-sand text-nina-ink",
  field: "bg-nina-field text-nina-ink",
};

export type NinaCardProps = React.HTMLAttributes<HTMLDivElement> & {
  tone?: NinaCardTone;
  padded?: boolean;
};

/** Surface plate (sans bordure ni ombre), rayon 28 px, padding 28 px. */
export const Card = React.forwardRef<HTMLDivElement, NinaCardProps>(
  ({ tone = "cream", padded = true, className, ...props }, ref) => (
    <div ref={ref} className={cn("rounded-[28px]", padded && "p-5 sm:p-7", TONES[tone], className)} {...props} />
  ),
);
Card.displayName = "NinaCard";

type CardTitleProps = {
  children: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
  as?: "h2" | "h3";
};

/** Titre de carte en Caprasimo, avec un élément optionnel aligné à droite. */
export const CardTitle = ({ children, aside, className, as: Tag = "h2" }: CardTitleProps): JSX.Element => (
  <div className={cn("mb-5 flex items-center justify-between gap-3", className)}>
    <Tag className="font-display text-[22px] font-normal leading-tight">{children}</Tag>
    {aside ? <div className="shrink-0">{aside}</div> : null}
  </div>
);

type KpiProps = {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: NinaCardTone;
  extra?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
};

/** Carte KPI : libellé, grand chiffre en Caprasimo, texte d'aide. */
export const KpiCard = ({ label, value, hint, tone = "cream", extra, className, style }: KpiProps): JSX.Element => {
  const inverted = tone === "bordeaux";
  return (
    <Card tone={tone} className={cn("flex min-h-[140px] flex-col p-6 sm:min-h-[184px]", className)} style={style}>
      <div className={cn("text-[13px] font-bold", inverted ? "text-nina-tint" : "text-nina-muted")}>{label}</div>
      <div className="mt-1 flex items-baseline gap-2 font-display text-[48px] leading-[1.05]">{value}</div>
      {extra}
      {hint ? (
        <div className={cn("mt-auto pt-3 text-[13px] leading-snug", inverted ? "text-nina-tint" : "text-nina-muted")}>
          {hint}
        </div>
      ) : null}
    </Card>
  );
};
