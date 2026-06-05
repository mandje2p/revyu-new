import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { ThemeProvider } from "../contexts/ThemeContext";
import { Dashboard } from "./Dashboard";

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
};

const renderDashboard = (initialEntries: string[] = ["/"]) =>
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <LocationDisplay />
        <Routes>
          <Route
            path="/"
            element={<Dashboard />}
          />
          <Route path="/faq" element={<div>FAQ Page</div>} />
          <Route path="/google-reviews" element={<div>Google Reviews Page</div>} />
          <Route path="/games" element={<div>Games Page</div>} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );

describe("Dashboard", () => {
  it("affiche les actions rapides et permet de naviguer (ex: Contactez-nous -> /faq)", async () => {
    const user = userEvent.setup();
    renderDashboard();

    expect(screen.getByText("Tableau de bord")).toBeInTheDocument();

    const quickActionsCard = screen.getByText("Actions rapides").closest("div");
    expect(quickActionsCard).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /Contactez-nous/i }));
    expect(screen.getByTestId("location")).toHaveTextContent("/faq");
    expect(screen.getByText("FAQ Page")).toBeInTheDocument();
  });

  it("ne propose pas d'actions rapides liées à SMS/PIN", () => {
    renderDashboard();

    const quickActionsCard = screen.getByText("Actions rapides").closest("div");
    expect(quickActionsCard).toBeTruthy();

    const root = quickActionsCard ?? document.body;
    // Régressions connues : raccourcis SMS / PIN supprimés
    expect(within(root).queryByText(/sms/i)).not.toBeInTheDocument();
    expect(within(root).queryByText(/pin/i)).not.toBeInTheDocument();
  });
});
