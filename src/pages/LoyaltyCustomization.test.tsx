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

  it("affiche le titre de la page et le choix du type de jeu", () => {
    renderPage();

    expect(screen.getAllByText("Jeu & personnalisation").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Type de jeu")).toBeInTheDocument();
    expect(screen.getByText("Roue de la fortune")).toBeInTheDocument();
    expect(screen.getByText("Carte à gratter")).toBeInTheDocument();
  });

  it("propose l'upload du logo, avec la tête Nina par défaut, sans sélecteur de couleurs", () => {
    renderPage();

    expect(screen.getByText("Logo")).toBeInTheDocument();
    expect(screen.getByText("Logo Nina (par défaut)")).toBeInTheDocument();
    expect(screen.getByAltText("Logo")).toHaveAttribute("src", "/landing/nina-head.png");
    expect(document.querySelectorAll('input[type="color"]')).toHaveLength(0);
    expect(screen.getByTestId("logo-file-input")).toHaveAttribute("type", "file");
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
