import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PremiumHero, PremiumPage, PremiumPanel, PremiumStat } from "./PremiumPage";

describe("PremiumPage", () => {
  it("rend son contenu dans une surface premium qui occupe toute la hauteur disponible", () => {
    render(
      <div className="h-[600px]">
        <PremiumPage>
          <div>Contenu premium</div>
        </PremiumPage>
      </div>,
    );

    expect(screen.getByText("Contenu premium")).toBeInTheDocument();
    expect(screen.getByTestId("premium-page").className).toContain("min-h-full");
  });

  it("fusionne les classes personnalisées sans retirer la structure de base", () => {
    render(
      <PremiumPage className="custom-shell">
        <div>Section personnalisée</div>
      </PremiumPage>,
    );

    const wrapper = screen.getByTestId("premium-page");
    expect(wrapper.className).toContain("custom-shell");
    expect(wrapper.className).toContain("rounded-[32px]");
  });

  it("affiche un hero premium complet avec badge, meta, actions et contenu additionnel", () => {
    render(
      <PremiumHero
        title="Dashboard"
        description="Vue globale"
        badge="Prêt"
        meta={<span>Méta</span>}
        actions={<button type="button">Action hero</button>}
      >
        <div>Bloc additionnel</div>
      </PremiumHero>,
    );

    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByText("Prêt")).toBeInTheDocument();
    expect(screen.getByText("Méta")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Action hero" })).toBeInTheDocument();
    expect(screen.getByText("Bloc additionnel")).toBeInTheDocument();
  });

  it("rend les panneaux et statistiques premium avec leur contenu métier", () => {
    const { container } = render(
      <>
        <PremiumPanel elevated className="panel-personnalise">
          Contenu panneau
        </PremiumPanel>
        <PremiumStat label="Avis" value="128" hint="Ce mois-ci" />
      </>,
    );

    expect(container.firstElementChild?.className).toContain("panel-personnalise");
    expect(screen.getByText("Avis")).toBeInTheDocument();
    expect(screen.getByText("128")).toBeInTheDocument();
    expect(screen.getByText("Ce mois-ci")).toBeInTheDocument();
  });
});
