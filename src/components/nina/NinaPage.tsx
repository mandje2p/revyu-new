import React from "react";
import { cn } from "../../lib/utils";

/** Conteneur d'une page de l'espace établissement (police Figtree, focus bordeaux). */
export const NinaPage = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("nina-scope min-h-full w-full pb-10", className)} {...props} />
);
