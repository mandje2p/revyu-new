import React from "react";

import { cn } from "../lib/utils";
import { useTheme } from "../contexts/ThemeContext";

type PremiumPageProps = {
  children: React.ReactNode;
  className?: string;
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
 * Encapsule une page admin dans une surface premium homogène et sans dégradé entre les sections.
 * Le wrapper occupe toute la hauteur disponible afin d'éviter qu'un fond du shell reste visible
 * autour des pages connectées courtes.
 *
 * @param {PremiumPageProps} props Propriétés du wrapper de page.
 * @param {React.ReactNode} props.children Contenu principal à afficher.
 * @param {string} [props.className] Classes Tailwind additionnelles.
 * @returns {JSX.Element} Surface premium prête à recevoir le contenu métier avec un fond plat aligné sur le thème actif.
 * @example
 * <PremiumPage>
 *   <PremiumHero title="Dashboard" description="Vue globale" />
 * </PremiumPage>
 */
export const PremiumPage = ({ children, className }: PremiumPageProps): JSX.Element => {
  return (
    <div
      data-testid="premium-page"
      className={cn(
        "relative min-h-full rounded-[32px] bg-transparent p-0",
        className,
      )}
      style={{ backgroundColor: "transparent" }}
    >
      <div className="relative flex min-h-full flex-col space-y-6">{children}</div>
    </div>
  );
};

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
}: PremiumHeroProps): JSX.Element => {
  const { currentTheme } = useTheme();

  return (
  <section
    className={cn(
      "overflow-hidden rounded-[30px] border px-5 py-6 text-white sm:px-6 sm:py-7",
      className,
    )}
    style={{
      backgroundColor: currentTheme.colors.headerBackground,
      borderColor: currentTheme.colors.headerBackground + '1F',
    }}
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
};

/**
 * Rend une carte premium claire pour structurer les sections métier.
 *
 * @param {PremiumPanelProps} props Propriétés HTML du panneau.
 * @returns {JSX.Element} Conteneur visuel premium réutilisable.
 * @example
 * <PremiumPanel className="p-6">Contenu</PremiumPanel>
 */
export const PremiumPanel = ({ className, elevated = false, ...props }: PremiumPanelProps): JSX.Element => {
  const { currentTheme } = useTheme();

  return (
  <div
    className={cn(
      "rounded-[20px] border-2 border-solid",
      elevated ? "" : "",
      className,
    )}
    style={{
      backgroundColor: currentTheme.colors.panelBackground,
      borderColor: currentTheme.colors.primary,
    }}
    {...props}
  />
  );
};

/**
 * Affiche une statistique synthétique homogène avec le reste du design premium.
 *
 * @param {PremiumStatProps} props Libellé, valeur et aide visuelle.
 * @returns {JSX.Element} Carte KPI premium.
 * @example
 * <PremiumStat label="Avis" value={12} />
 */
export const PremiumStat = ({ label, value, hint, icon, className }: PremiumStatProps): JSX.Element => {
  const { currentTheme } = useTheme();

  return (
  <PremiumPanel
    className={cn(
      "flex min-h-[132px] flex-col justify-between p-5",
      className,
    )}
  >
    <div className="flex items-center justify-between gap-3">
      <p className="text-[12px] font-medium uppercase tracking-[0.22em]" style={{ color: currentTheme.colors.labelSecondary }}>{label}</p>
      {icon ? <div style={{ color: currentTheme.colors.label }}>{icon}</div> : null}
    </div>
    <div className="space-y-2">
      <div className="text-[28px] font-semibold leading-none" style={{ color: currentTheme.colors.label }}>{value}</div>
      {hint ? <p className="text-[12px] leading-5" style={{ color: currentTheme.colors.labelSecondary }}>{hint}</p> : null}
    </div>
  </PremiumPanel>
  );
};
