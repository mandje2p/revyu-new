import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { LanguageProvider } from "../../contexts/LanguageContext";
import { ThemeProvider } from "../../contexts/ThemeContext";
import { Layout } from "./Layout";

vi.mock("../../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

describe("Layout mobile shell", () => {
  it("ouvre et ferme le drawer mobile depuis l'en-tête responsive", async () => {
    const user = userEvent.setup();
    const { useAuth } = (await import("../../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      logout: vi.fn().mockResolvedValue(undefined),
      user: {
        id: "user-1",
        email: "alice@example.com",
        user_metadata: { full_name: "Alice Doe" },
      },
    });

    render(
      <ThemeProvider>
        <LanguageProvider>
          <MemoryRouter initialEntries={["/business"]}>
            <Routes>
              <Route path="/" element={<Layout />}>
                <Route path="business" element={<div>Business content</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </LanguageProvider>
      </ThemeProvider>,
    );

    expect(screen.getByRole("heading", { name: "Business" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Ouvrir le menu" }));
    expect(screen.getByText("Gérer les avis (réputation)")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Fermer le menu" }));
    expect(screen.getByText("Business content")).toBeInTheDocument();
  });
});
