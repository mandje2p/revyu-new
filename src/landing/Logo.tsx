import { cn } from "../lib/utils";

type LogoProps = {
  /** `light` : logo crème (sur fond bordeaux). `dark` : logo bordeaux (sur fond crème). */
  tone?: "light" | "dark";
  size?: "xs" | "sm" | "md";
  /** `false` : uniquement la tête de Nina, sans le wordmark. */
  showName?: boolean;
  className?: string;
};

const HEIGHTS = { xs: "h-7", sm: "h-[30px]", md: "h-10" } as const;

/** Logo unique de la landing et des pages légales (vrai logo Nina, versions allégées dans /public/landing). */
export const Logo = ({ tone = "light", size = "md", showName = true, className }: LogoProps): JSX.Element => {
  const height = HEIGHTS[size];
  const head = (
    <img src="/landing/nina-head.png" alt="" width={147} height={132} className={cn(height, "w-auto shrink-0")} />
  );

  if (!showName) {
    return (
      <span className={cn("inline-flex items-center", className)}>
        {head}
        <span className="sr-only">Nina</span>
      </span>
    );
  }

  return (
    <span className={cn("inline-flex items-center", className)}>
      <img
        src={tone === "light" ? "/landing/nina-logo-light.png" : "/landing/nina-logo-dark.png"}
        alt="Nina"
        width={349}
        height={132}
        className={cn(height, "w-auto shrink-0")}
      />
    </span>
  );
};
