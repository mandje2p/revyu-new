import React from "react";
import { cn } from "../../lib/utils";

export type NinaButtonVariant = "primary" | "secondary" | "ghost" | "light" | "danger" | "icon";
export type NinaButtonSize = "md" | "sm";

const VARIANTS: Record<NinaButtonVariant, string> = {
  primary: "bg-nina-bordeaux text-nina-card hover:bg-nina-bordeaux-hover",
  secondary: "bg-nina-sand text-nina-bordeaux hover:bg-nina-sand-hover",
  ghost: "bg-transparent text-nina-bordeaux hover:bg-nina-sand",
  light: "bg-nina-card text-nina-bordeaux hover:bg-white",
  danger: "bg-nina-tint text-nina-bordeaux hover:bg-[#F0D5CE]",
  icon: "bg-transparent text-nina-bordeaux hover:bg-nina-card",
};

/**
 * Classes Tailwind d'un bouton Nina (pilule, Figtree 14 px/700), réutilisables sur un `<Link>`.
 *
 * @param variant Style du bouton.
 * @param size `md` = 44 px de haut, `sm` = 36 px.
 * @returns La chaîne de classes à appliquer.
 */
export function ninaButtonClasses(variant: NinaButtonVariant = "primary", size: NinaButtonSize = "md"): string {
  if (variant === "icon") {
    return cn(
      "inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-45",
      VARIANTS.icon,
    );
  }
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-figtree font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45",
    size === "md" ? "h-11 px-5 text-[14px]" : "h-9 px-4 text-[13px]",
    VARIANTS[variant],
  );
}

export type NinaButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: NinaButtonVariant;
  size?: NinaButtonSize;
  icon?: React.ReactNode;
};

/** Bouton pilule de la refonte Nina (primaire bordeaux, secondaire sable, icône ronde…). */
export const Button = React.forwardRef<HTMLButtonElement, NinaButtonProps>(
  ({ variant = "primary", size = "md", icon, className, children, type = "button", ...props }, ref) => (
    <button ref={ref} type={type} className={cn(ninaButtonClasses(variant, size), className)} {...props}>
      {icon}
      {children}
    </button>
  ),
);
Button.displayName = "NinaButton";
