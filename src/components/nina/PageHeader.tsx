import React from "react";
import { cn } from "../../lib/utils";

type PageHeaderProps = {
  /** Petit libellé bordeaux au-dessus du titre (section). */
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Actions de la page, alignées à droite. */
  actions?: React.ReactNode;
  /** Tags affichés au-dessus du titre (à la place du libellé). */
  tags?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
};

/** En-tête de page de la refonte : libellé, titre Caprasimo 42 px, sous-titre gris, actions à droite. */
export const PageHeader = ({ eyebrow, title, description, actions, tags, className, style }: PageHeaderProps): JSX.Element => (
  <header className={cn("mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between", className)} style={style}>
    <div className="min-w-0 max-w-[680px]">
      {tags ? <div className="mb-2 flex flex-wrap gap-2">{tags}</div> : null}
      {eyebrow ? <div className="mb-1 text-[13px] font-bold text-nina-bordeaux">{eyebrow}</div> : null}
      <h1 className="font-display text-[34px] font-normal leading-[1.1] text-nina-ink sm:text-[42px]">{title}</h1>
      {description ? <p className="mt-2 text-[15px] leading-relaxed text-nina-muted">{description}</p> : null}
    </div>
    {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2 md:justify-end">{actions}</div> : null}
  </header>
);
