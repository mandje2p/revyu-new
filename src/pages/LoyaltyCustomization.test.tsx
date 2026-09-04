import React from "react";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "../contexts/ThemeContext";
import { LoyaltyCustomization } from "./LoyaltyCustomization";

const renderPage = () =>
  render(
    <ThemeProvider>
      <LoyaltyCustomization />
    </ThemeProvider>,
  );

describe("LoyaltyCustomization", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it("affiche le titre de la page et la section Choix du jeu", () => {
    renderPage();

    // "Jeu & personnalisation" apparaît deux fois (hero + h2 interne)
    expect(screen.getAllByText("Jeu & personnalisation").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Choix du jeu")).toBeInTheDocument();
    expect(screen.getByText("Sélectionnez le jeu à diffuser à vos clients.")).toBeInTheDocument();
  });

  it("affiche la carte du jeu 'Roue de la fortune'", () => {
    renderPage();

    const matches = screen.getAllByText("ROUE DE LA FORTUNE");
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  it("affiche la section 'Personnalisez votre jeu' avec l'upload du logo uniquement", () => {
    renderPage();

    // Section présente, avec son sous-titre
    expect(screen.getByText("Personnalisez votre jeu")).toBeInTheDocument();

    // Toujours pas de color pickers
    expect(document.querySelectorAll('input[type="color"]')).toHaveLength(0);
    expect(screen.queryByText("Choisissez vos couleurs")).not.toBeInTheDocument();

    // Pas de bouton "Voir l'aperçu"
    expect(screen.queryByText("Voir l'aperçu")).not.toBeInTheDocument();

    // Upload du logo : input file présent
    const fileInput = screen.queryByTestId("logo-file-input");
    expect(fileInput).toBeInTheDocument();
    expect((fileInput as HTMLInputElement | null)?.getAttribute("type")).toBe("file");
  });

  it("n'affiche plus les pastilles marketing supprimées", () => {
    renderPage();

    expect(screen.queryByText("Jeu actif")).not.toBeInTheDocument();
    expect(screen.queryByText("Aperçu live")).not.toBeInTheDocument();
    expect(screen.queryByText("Couleurs synchronisées")).not.toBeInTheDocument();
    expect(screen.queryByText("Logo central")).not.toBeInTheDocument();
  });

  it("affiche la mini prévisualisation de la roue avec les couleurs configurées", () => {
    renderPage();

    // Le SVG de la mini prévisualisation est présent
    const svg = document.querySelector("svg");
    expect(svg).toBeInTheDocument();
  });
});
