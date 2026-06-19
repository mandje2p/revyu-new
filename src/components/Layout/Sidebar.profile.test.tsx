import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";

import { LanguageProvider } from "../../contexts/LanguageContext";
import { Sidebar } from "./Sidebar";

vi.mock("../../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

describe("Sidebar (profil)", () => {
  it("affiche le nom et l'avatar depuis les metadata Supabase", async () => {
    const { useAuth } = (await import("../../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      logout: vi.fn().mockResolvedValue(undefined),
      user: {
        id: "user-1",
        email: "alice@example.com",
        user_metadata: {
          full_name: "Alice Doe",
          avatar_url: "https://example.com/avatar.png",
        },
      },
    });

    render(
      <LanguageProvider>
        <MemoryRouter initialEntries={["/"]}>
          <Sidebar onCollapseChange={vi.fn()} />
        </MemoryRouter>
      </LanguageProvider>,
    );

    expect(screen.getByText("Alice Doe")).toBeInTheDocument();
    expect(screen.getByText("Utilisateur")).toBeInTheDocument();
    expect(screen.getAllByAltText("Avatar")[0]).toBeInTheDocument();
    expect(screen.queryByText("Lingkan")).not.toBeInTheDocument();
  });

  it("déplace le menu compte dans le bloc profil et l'ouvre à la demande", async () => {
    const user = userEvent.setup();
    const { useAuth } = (await import("../../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      logout: vi.fn().mockResolvedValue(undefined),
      user: {
        id: "user-2",
        email: "alice@example.com",
        user_metadata: {
          full_name: "Alice Doe",
        },
      },
    });

    render(
      <LanguageProvider>
        <MemoryRouter initialEntries={["/"]}>
          <Sidebar onCollapseChange={vi.fn()} />
        </MemoryRouter>
      </LanguageProvider>,
    );

    expect(screen.queryByText("Paramètres")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Basculer le menu compte" }));

    expect(screen.getByText("Compte")).toBeInTheDocument();
    expect(screen.getByText("Paramètres")).toBeInTheDocument();
  });

  it("redirige vers des destinations dédiées pour Compte et Paramètres", async () => {
    const user = userEvent.setup();
    const { useAuth } = (await import("../../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      logout: vi.fn().mockResolvedValue(undefined),
      user: {
        id: "user-3",
        email: "alice@example.com",
        user_metadata: {
          full_name: "Alice Doe",
        },
      },
    });

    render(
      <LanguageProvider>
        <MemoryRouter initialEntries={["/"]}>
          <LocationDisplay />
          <Sidebar onCollapseChange={vi.fn()} />
        </MemoryRouter>
      </LanguageProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Basculer le menu compte" }));
    await user.click(screen.getByText("Compte").closest("button") as HTMLButtonElement);
    expect(screen.getByTestId("location")).toHaveTextContent("/account");
  });
});
