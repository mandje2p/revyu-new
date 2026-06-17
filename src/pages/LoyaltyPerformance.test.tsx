import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { ThemeProvider } from "../contexts/ThemeContext";
import { ACTIONS_ENABLED_STORAGE_KEY } from "../lib/actionsEnabled";
import { LoyaltyPerformance } from "./LoyaltyPerformance";

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
};

const GAMES_STORAGE_KEY = "revyu.games.v1";
const SELECTED_GAME_ID_KEY = "revyu.games.selectedId";

describe("LoyaltyPerformance", () => {
  it("affiche le titre de page 'Accueil & performance'", () => {
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/loyalty/performance"]}>
          <Routes>
            <Route path="/loyalty/performance" element={<LoyaltyPerformance />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(screen.getByRole("heading", { name: "Accueil & performance" })).toBeInTheDocument();
  });

  it("tolère un JSON invalide dans revyu.actions.enabled.v1 et affiche quand même le titre", () => {
    window.localStorage.setItem(ACTIONS_ENABLED_STORAGE_KEY, "{not-valid-json");

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/loyalty/performance"]}>
          <Routes>
            <Route path="/loyalty/performance" element={<LoyaltyPerformance />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(screen.getByRole("heading", { name: "Accueil & performance" })).toBeInTheDocument();
    // fallback => "google" doit être disponible
    expect(screen.getByText("Avis Google")).toBeInTheDocument();
  });

  it("active une action inactive et redirige vers /loyalty/actions?addAction=1&source=...", async () => {
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/loyalty/performance"]}>
          <Routes>
            <Route path="/loyalty/performance" element={<LoyaltyPerformance />} />
            <Route
              path="/loyalty/actions"
              element={
                <>
                  <LocationDisplay />
                  <div>Actions</div>
                </>
              }
            />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    const instagramCardTitle = screen.getByText("Instagram");
    const instagramCard = instagramCardTitle.closest("div");
    expect(instagramCard).toBeTruthy();

    const buttons = screen.getAllByRole("button", { name: "Activer" });
    // On clique le premier "Activer" : Instagram (ordre de rendu)
    await user.click(buttons[0]);

    expect(window.localStorage.getItem(ACTIONS_ENABLED_STORAGE_KEY)).toBe(JSON.stringify(["google", "instagram"]));
    expect(screen.getByTestId("location")).toHaveTextContent("/loyalty/actions?addAction=1&source=instagram");
  });

  it("redirige vers /loyalty/actions?addAction=1 quand on clique sur 'Ajouter une action'", async () => {
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/loyalty/performance"]}>
          <Routes>
            <Route path="/loyalty/performance" element={<LoyaltyPerformance />} />
            <Route path="/loyalty/actions" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    const addButtons = screen.getAllByRole("button", { name: /Ajouter une action/i });
    await user.click(addButtons[0]);
    expect(screen.getByTestId("location")).toHaveTextContent("/loyalty/actions?addAction=1");
  });

  it("marque une plateforme comme active si elle est déjà configurée dans 'Actions'", () => {
    window.localStorage.setItem(ACTIONS_ENABLED_STORAGE_KEY, JSON.stringify(["google"]));
    window.localStorage.setItem(
      GAMES_STORAGE_KEY,
      JSON.stringify([
        {
          id: "game-1",
          config: { actions: [{ id: "a1", source: "instagram", target: "https://instagram.com/votre-compte" }] },
        },
      ]),
    );
    window.localStorage.setItem(SELECTED_GAME_ID_KEY, "game-1");

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/loyalty/performance"]}>
          <Routes>
            <Route path="/loyalty/performance" element={<LoyaltyPerformance />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    );

    const instagramTitle = screen.getByText("Instagram");
    let instagramCard: HTMLElement | null = instagramTitle.closest("div");
    while (instagramCard && !instagramCard.querySelector("button")) instagramCard = instagramCard.parentElement;
    expect(instagramCard).toBeTruthy();
    // L'action doit être affichée comme active (libellé Actif)
    expect(within(instagramCard as HTMLElement).getByRole("button", { name: "Actif" })).toBeInTheDocument();
    expect(window.localStorage.getItem(ACTIONS_ENABLED_STORAGE_KEY)).toContain("instagram");
  });
});
