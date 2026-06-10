import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

import { LanguageProvider } from "../../contexts/LanguageContext";
import { Sidebar } from "./Sidebar";

vi.mock("../../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

describe("Sidebar (langue + fallback profil)", () => {
  it("permet de changer la langue via le dropdown (cas nominal)", async () => {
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
      <LanguageProvider>
        <MemoryRouter initialEntries={["/"]}>
          <Sidebar onCollapseChange={vi.fn()} />
        </MemoryRouter>
      </LanguageProvider>,
    );

    // Langue par défaut (LanguageProvider) = fr
    expect(screen.getByText(/Français/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Français/i }));
    expect(screen.getByText("English")).toBeInTheDocument();

    await user.click(screen.getByText("English"));
    expect(screen.getByText(/🇺🇸\s+English/)).toBeInTheDocument();
    // Dropdown fermé : les autres options ne sont plus rendues.
    expect(screen.queryByText("Español")).not.toBeInTheDocument();
  });

  it("fallback sur l'email et affiche l'icône si aucun avatar n'est fourni (cas d'erreur)", async () => {
    const { useAuth } = (await import("../../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      logout: vi.fn().mockResolvedValue(undefined),
      user: {
        id: "user-2",
        email: "no-metadata@example.com",
        user_metadata: {},
      },
    });

    render(
      <LanguageProvider>
        <MemoryRouter initialEntries={["/"]}>
          <Sidebar onCollapseChange={vi.fn()} />
        </MemoryRouter>
      </LanguageProvider>,
    );

    expect(screen.getByText("no-metadata@example.com")).toBeInTheDocument();
    expect(screen.queryByAltText("Avatar")).not.toBeInTheDocument();
  });
});

