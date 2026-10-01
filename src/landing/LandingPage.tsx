import { useEffect, useRef } from "react";
import "./landing.css";
import { seo } from "./content";
import { useLandingReveal } from "./useLandingReveal";
import { LandingNav } from "./sections/LandingNav";
import { Hero } from "./sections/Hero";
import { DashboardFunnel, Faq, Features, FinalCta, HowItWorks, LandingFooter } from "./sections/Sections";
import { ChatWidget } from "./ChatWidget";
import { Benefits, Pricing } from "./sections/BenefitsPricing";

/**
 * Landing page publique de Nina (route `/`).
 * Aucune dépendance à l'API : tout le contenu vient de `content.ts`.
 */
export const LandingPage = (): JSX.Element => {
  const rootRef = useRef<HTMLDivElement>(null);
  useLandingReveal(rootRef);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = seo.title;
    // Arrivée depuis une page légale (`/#fonctionnalites`…) : la page est chargée à la demande, on rejoue l'ancre.
    const target = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null;
    target?.scrollIntoView();
    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <div id="top" ref={rootRef} className="landing-root nina-scope min-h-screen overflow-x-clip bg-nina-bg p-3 sm:p-4">
      <LandingNav />
      <main className="mx-auto max-w-[1240px]">
        <Hero />
        <HowItWorks />
        <Benefits />
        <Features />
        <DashboardFunnel />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <LandingFooter />
      <ChatWidget />
    </div>
  );
};

export default LandingPage;
