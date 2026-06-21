import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";

import { LanguageProvider } from "../contexts/LanguageContext";
import Business from "./Business";

describe("Business", () => {
  it("affiche la nouvelle structure Business claire sans anciennes sections supprimées", () => {
    render(
      <LanguageProvider>
        <MemoryRouter>
          <Business />
        </MemoryRouter>
      </LanguageProvider>,
    );

    expect(screen.getByText("Résumé Business")).toBeInTheDocument();
    expect(screen.getByText("Identité de l'établissement")).toBeInTheDocument();
    expect(screen.getByText("Réputation & collecte")).toBeInTheDocument();
    expect(screen.getByText("Réseaux sociaux & plateformes")).toBeInTheDocument();
    expect(screen.getByText("Statut des connecteurs")).toBeInTheDocument();
    expect(screen.getByText("URL d'avis Google")).toBeInTheDocument();

    expect(screen.queryByText("Bannière de Jeu")).not.toBeInTheDocument();
    expect(screen.queryByText("Lien Direct pour Avis")).not.toBeInTheDocument();
    expect(screen.queryByText(/Exigences/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Télécharger logo/i)).not.toBeInTheDocument();
  });
});
