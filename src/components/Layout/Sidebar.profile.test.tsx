import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

import { LanguageProvider } from "../../contexts/LanguageContext";
import { Sidebar } from "./Sidebar";

vi.mock("../../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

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
    expect(screen.getAllByAltText("Avatar")[0]).toBeInTheDocument();
    expect(screen.queryByText("Lingkan")).not.toBeInTheDocument();
  });
});

