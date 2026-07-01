import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { ThemeProvider } from "../contexts/ThemeContext";
import { ToastProvider } from "../components/Toast";
import { Dashboard } from "./Dashboard";

vi.mock("../hooks/useAuth", () => ({
  useAuth: () => ({ user: null, session: null }),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
};

const renderDashboard = (initialEntries: string[] = ["/"]) =>
  render(
    <ThemeProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={initialEntries}>
          <LocationDisplay />
          <Routes>
            <Route
              path="/"
              element={<Dashboard />}
            />
            <Route path="/google-reviews" element={<div>Google Reviews Page</div>} />
            <Route path="/loyalty/actions" element={<div>Actions Page</div>} />
            <Route path="/loyalty/preview" element={<div>Preview Page</div>} />
            <Route path="/business" element={<div>Business Page</div>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </ThemeProvider>,
  );

describe("Dashboard", () => {
  it("affiche les actions rapides et permet de naviguer vers la configuration des actions", async () => {
    const user = userEvent.setup();
    renderDashboard();

    expect(screen.getByText("Tableau de bord")).toBeInTheDocument();

    const quickActionsCard = screen.getByText("Actions rapides").closest("div");
    expect(quickActionsCard).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /Ajouter une action/i }));
    expect(screen.getByTestId("location")).toHaveTextContent("/loyalty/actions?addAction=1");
    expect(screen.getByText("Actions Page")).toBeInTheDocument();
  });

  it("retire les blocs UI obsolètes liés au SMS", () => {
    renderDashboard();

    const quickActionsCard = screen.getByText("Actions rapides").closest("div");
    expect(quickActionsCard).toBeTruthy();

    const root = quickActionsCard ?? document.body;
    expect(within(root).queryByText(/sms/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Campagnes SMS/i)).not.toBeInTheDocument();
  });

  it("n'affiche plus le bouton desktop de création de jeu", () => {
    renderDashboard();

    expect(screen.queryByRole("button", { name: /Créer un jeu/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Paramétrer les avis|Ouvrir l’URL d’avis/i })).toBeInTheDocument();
  });

  it("affiche les KPIs uniquement dans le hero et retire les cartes doublons", () => {
    renderDashboard();

    expect(screen.getByRole("heading", { name: "Tableau de bord" })).toBeInTheDocument();
    expect(screen.getAllByText("Participants").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Avis collectés").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("Votre progression")).not.toBeInTheDocument();
    expect(screen.queryByText("Informations entreprise")).not.toBeInTheDocument();
    expect(screen.queryByText("Interactions sur votre fiche")).not.toBeInTheDocument();
  });
});
