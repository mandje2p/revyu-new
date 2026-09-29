import type { ReactNode } from "react";
import { cn } from "../../lib/utils";
import { ninaButtonClasses, ninaInputClasses } from "../nina";

/**
 * Écran d'authentification simple (confirmation d'e-mail, nouveau mot de passe) au style Nina :
 * aplat bordeaux avec le logo à gauche, carte crème à droite (comme la page de connexion).
 */
export const AuthCard = ({ title, children }: { title: string; children: ReactNode }): JSX.Element => (
  <div className="nina-scope flex min-h-screen w-full flex-col bg-nina-card lg:flex-row" style={{ minHeight: "100dvh" }}>
    <div className="hidden flex-col justify-between bg-nina-bordeaux p-12 text-nina-card lg:flex lg:w-1/2">
      <div className="text-[13px] font-bold text-nina-tint">Espace établissement</div>
      <div className="mx-auto max-w-[440px] text-center">
        <img src="/icons/ninalogo-png.png" alt="Nina" className="mx-auto mb-8 h-[10.4rem] w-auto object-contain" />
        <p className="font-display text-[30px] leading-[1.2]">Plus d'avis, plus de clients fidèles, en un scan.</p>
      </div>
      <div className="text-[13px] text-nina-tint/80">© {new Date().getFullYear()} Nina</div>
    </div>
    <div className="flex flex-1 items-center justify-center px-6 py-10">
      <div className="nina-reveal w-full max-w-[400px] text-center">
        <div className="mb-6 flex justify-center lg:hidden">
          <div className="rounded-[22px] bg-nina-bordeaux px-6 py-3">
            <img src="/icons/ninalogo-png.png" alt="Nina" className="h-12 w-auto" />
          </div>
        </div>
        <h1 className="font-display text-[34px] font-normal leading-tight">{title}</h1>
        <div className="mt-4 space-y-4 text-[15px] text-nina-muted">{children}</div>
      </div>
    </div>
  </div>
);

export const authPrimaryButtonClass = cn(ninaButtonClasses("primary"), "h-12 w-full text-[15px]");
export const authSecondaryButtonClass = cn(ninaButtonClasses("secondary"), "h-12 w-full text-[15px]");
export const authInputClass = ninaInputClasses();
