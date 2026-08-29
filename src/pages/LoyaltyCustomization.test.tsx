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

  it("n'affiche plus les sections supprimées (couleurs, logo, aperçu)", () => {
    renderPage();

    // Plus de pastilles marketing
    expect(screen.queryByText("Jeu actif")).not.toBeInTheDocument();
    expect(screen.queryByText("Aperçu live")).not.toBeInTheDocument();
    expect(screen.queryByText("Couleurs synchronisées")).not.toBeInTheDocument();
    expect(screen.queryByText("Logo central")).not.toBeInTheDocument();

    // Plus de section personnalisation couleurs/logo
    expect(screen.queryByText("Personnalisez votre jeu")).not.toBeInTheDocument();
    expect(screen.queryByText("Choisissez vos couleurs")).not.toBeInTheDocument();
    expect(screen.queryByText(/SÉLECTIONNEZ VOTRE LOGO/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Voir l'aperçu")).not.toBeInTheDocument();

    // Plus d'inputs de couleur ni de file input
    expect(document.querySelectorAll('input[type="color"]')).toHaveLength(0);
    expect(screen.queryByTestId("logo-file-input")).not.toBeInTheDocument();
  });

  it("affiche la mini prévisualisation de la roue en noir et blanc", () => {
    renderPage();

    // Le SVG de la mini prévisualisation est présent (filter miniWheelSketch)
    const svg = document.querySelector("svg");
    expect(svg).toBeInTheDocument();
  });
});
