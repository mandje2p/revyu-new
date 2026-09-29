import { cn } from "../lib/utils";

type LogoProps = {
  /** `light` : pastille crème + nom crème (sur fond bordeaux). `dark` : pastille bordeaux. */
  tone?: "light" | "dark";
  size?: "xs" | "sm" | "md";
  showName?: boolean;
  className?: string;
  /** Classes du nom (ex. le masquer sur très petit écran). */
  nameClassName?: string;
};

/**
 * Logo unique de la landing.
 * TODO : placeholder « N » de la maquette — remplacer ici par le vrai logo (la fille + le wordmark Nina).
 */
export const Logo = ({ tone = "light", size = "md", showName = true, className, nameClassName }: LogoProps): JSX.Element => {
  const disc = size === "md" ? "h-10 w-10 text-[20px]" : size === "sm" ? "h-[30px] w-[30px] text-[15px]" : "h-7 w-7 text-[14px]";
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "grid shrink-0 place-items-center rounded-full font-display",
          disc,
          tone === "light" ? "bg-nina-card text-nina-bordeaux" : "bg-nina-bordeaux text-nina-card",
        )}
      >
        N
      </span>
      {showName ? (
        <span className={cn("font-display leading-none", size === "md" ? "text-[24px]" : "text-[18px]", tone === "light" ? "text-nina-card" : "text-nina-ink", nameClassName)}>
          Nina
        </span>
      ) : (
        <span className="sr-only">Nina</span>
      )}
    </span>
  );
};
