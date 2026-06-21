import React from "react";

import { cn } from "../lib/utils";

type PremiumPageProps = {
  children: React.ReactNode;
  className?: string;
  gradient?: string;
};

type PremiumHeroProps = {
  eyebrow?: string;
  title: string;
  description: string;
  badge?: string;
  actions?: React.ReactNode;
  meta?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
};

type PremiumPanelProps = React.HTMLAttributes<HTMLDivElement> & {
  elevated?: boolean;
};

type PremiumStatProps = {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  className?: string;
};

/**
 * Encapsule une page admin dans une surface premium proche de l'onboarding.
 *
 * @param {PremiumPageProps} props Propriétés du wrapper de page.
 * @param {React.ReactNode} props.children Contenu principal à afficher.
 * @param {string} [props.className] Classes Tailwind additionnelles.
 * @param {string} [props.gradient] Gradient CSS appliqué à l'arrière-plan.
 * @returns {JSX.Element} Surface premium prête à recevoir le contenu métier.
 * @example
 * <PremiumPage>
 *   <PremiumHero title="Dashboard" description="Vue globale" />
 * </PremiumPage>
 */
export const PremiumPage = ({ children, className, gradient }: PremiumPageProps): JSX.Element => (
  <div
    className={cn(
      "relative overflow-hidden rounded-[32px] border border-white/60 bg-[linear-gradient(180deg,#faf7ff_0%,#e3daf2_50%,#f7f3ff_100%)] p-4 shadow-[0_30px_90px_rgba(55,33,104,0.18)] sm:p-6",
      className,
    )}
    style={gradient ? { background: gradient } : undefined}
  >
    <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.85),transparent_55%)]" />
    <div className="pointer-events-none absolute right-0 top-0 h-56 w-56 rounded-full bg-[radial-gradient(circle,rgba(124,58,237,0.16),transparent_68%)]" />
    <div className="pointer-events-none absolute bottom-0 left-0 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(17,24,39,0.06),transparent_72%)]" />
    <div className="relative space-y-6">{children}</div>
  </div>
);

/**
 * Rend un en-tête premium réutilisable pour les pages du shell connecté.
 *
 * @param {PremiumHeroProps} props Contenu de l'en-tête.
 * @returns {JSX.Element} Bandeau premium avec titre, description et actions.
 * @example
 * <PremiumHero title="Compte" description="Informations du profil" />
 */
export const PremiumHero = ({
  eyebrow = "Espace premium",
  title,
  description,
  badge,
  actions,
  meta,
  children,
  className,
}: PremiumHeroProps): JSX.Element => (
  <section
    className={cn(
      "overflow-hidden rounded-[30px] border border-white/12 bg-[linear-gradient(135deg,#171228_0%,#261a42_45%,#38235f_100%)] px-5 py-6 text-white shadow-[0_35px_100px_rgba(23,18,40,0.28)] sm:px-6 sm:py-7",
      className,
    )}
  >
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
      <div className="max-w-3xl">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-white/60">{eyebrow}</p>
          {badge ? (
            <span className="inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-white/80">
              {badge}
            </span>
          ) : null}
        </div>
        <h1 className="mt-4 text-[26px] font-semibold leading-tight text-white sm:text-[32px]">{title}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-white/72 sm:text-[15px]">{description}</p>
        {meta ? <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-white/70">{meta}</div> : null}
      </div>
      {actions ? <div className="flex w-full flex-wrap items-center gap-3 lg:w-auto lg:justify-end">{actions}</div> : null}
    </div>
    {children ? <div className="mt-6">{children}</div> : null}
  </section>
);

/**
 * Rend une carte premium claire pour structurer les sections métier.
 *
 * @param {PremiumPanelProps} props Propriétés HTML du panneau.
 * @returns {JSX.Element} Conteneur visuel premium réutilisable.
 * @example
 * <PremiumPanel className="p-6">Contenu</PremiumPanel>
 */
export const PremiumPanel = ({ className, elevated = false, ...props }: PremiumPanelProps): JSX.Element => (
  <div
    className={cn(
      "rounded-[26px] border border-white/70 bg-white/88 backdrop-blur-sm",
      elevated ? "shadow-[0_24px_80px_rgba(67,37,124,0.16)]" : "shadow-[0_18px_45px_rgba(76,48,132,0.10)]",
      className,
    )}
    {...props}
  />
);

/**
 * Affiche une statistique synthétique homogène avec le reste du design premium.
 *
 * @param {PremiumStatProps} props Libellé, valeur et aide visuelle.
 * @returns {JSX.Element} Carte KPI premium.
 * @example
 * <PremiumStat label="Avis" value={12} />
 */
export const PremiumStat = ({ label, value, hint, icon, className }: PremiumStatProps): JSX.Element => (
  <PremiumPanel
    className={cn(
      "flex min-h-[132px] flex-col justify-between p-5",
      className,
    )}
  >
    <div className="flex items-center justify-between gap-3">
      <p className="text-[12px] font-medium uppercase tracking-[0.22em] text-[#7f7399]">{label}</p>
      {icon ? <div className="text-[#2a2146]">{icon}</div> : null}
    </div>
    <div className="space-y-2">
      <div className="text-[28px] font-semibold leading-none text-[#1f1838]">{value}</div>
      {hint ? <p className="text-[12px] leading-5 text-[#6c6485]">{hint}</p> : null}
    </div>
  </PremiumPanel>
);
