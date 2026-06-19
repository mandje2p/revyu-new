import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";

import { LanguageProvider } from "../contexts/LanguageContext";
import Business from "./Business";

describe("Business", () => {
  it("n'affiche plus les sections bannière/logo/lien direct avis", () => {
    render(
      <LanguageProvider>
        <MemoryRouter>
          <Business />
        </MemoryRouter>
      </LanguageProvider>,
    );

    expect(screen.getByText("Informations de l'Entreprise")).toBeInTheDocument();
    expect(screen.getByText("Plateformes")).toBeInTheDocument();
    expect(screen.getByText("URL d'avis Google")).toBeInTheDocument();

    expect(screen.queryByText("Bannière de Jeu")).not.toBeInTheDocument();
    expect(screen.queryByText("Lien Direct pour Avis")).not.toBeInTheDocument();
    expect(screen.queryByText(/Exigences/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Télécharger logo/i)).not.toBeInTheDocument();
  });
});
