import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

import { LanguageProvider } from "../../contexts/LanguageContext";
import { Sidebar } from "./Sidebar";
import { AuthProvider } from "../../hooks/useAuth";

vi.mock("../../hooks/useAuth", async () => {
  const actual = await vi.importActual<typeof import("../../hooks/useAuth")>("../../hooks/useAuth");
  return {
    ...actual,
    useAuth: vi.fn(() => ({
      user: {
        email: "mandje@example.com",
        user_metadata: { full_name: "Mandje" },
      },
      logout: vi.fn(),
    })),
  };
});

describe("Sidebar", () => {
  it("garde le sous-menu fidélité mais supprime les deux encarts du haut, puis masque les libellés quand la sidebar est repliée", async () => {
    const user = userEvent.setup();
    const onCollapseChange = vi.fn();

    render(
      <AuthProvider>
        <LanguageProvider>
          <MemoryRouter initialEntries={["/"]}>
            <Sidebar onCollapseChange={onCollapseChange} />
          </MemoryRouter>
        </LanguageProvider>
      </AuthProvider>,
    );

    // Libellés visibles en mode étendu
    expect(screen.getByText("Mon tableau de bord")).toBeInTheDocument();
    expect(screen.getByText("Gérer les avis (réputation)")).toBeInTheDocument();
    expect(screen.getByText("Fidélité & Jeux")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Entreprise" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "FAQ" })).toBeInTheDocument();
    expect(screen.queryByText("Premium onboarding")).not.toBeInTheDocument();
    expect(screen.queryByText("Pilotage")).not.toBeInTheDocument();
    expect(screen.getByText("Accueil & performance")).toBeInTheDocument();
    expect(screen.getByText("Jeu & personnalisation")).toBeInTheDocument();
    expect(screen.getByText("Gains & Conditions")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));

    expect(onCollapseChange).toHaveBeenCalledWith(true);

    // Les libellés ne sont plus rendus (sidebar icon-only)
    expect(screen.queryByText("Gérer les avis (réputation)")).not.toBeInTheDocument();
    expect(screen.queryByText("Fidélité & Jeux")).not.toBeInTheDocument();
    expect(screen.queryByText("Accueil & performance")).not.toBeInTheDocument();

    // Le label reste disponible via l'attribut title (tooltip)
    expect(screen.getByTitle("Mon tableau de bord")).toBeInTheDocument();

    // Le bouton de toggle reflète l'état
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
  });

  it("lève une erreur si utilisé hors LanguageProvider (erreur de contexte)", () => {
    const onCollapseChange = vi.fn();
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() =>
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={["/"]}>
            <Sidebar onCollapseChange={onCollapseChange} />
          </MemoryRouter>
        </AuthProvider>,
      ),
    ).toThrowError("useLanguage must be used within a LanguageProvider");

    consoleErrorSpy.mockRestore();
  });

  it("affiche un menu minimal en mode super-admin avec badge ADMIN", async () => {
    const { useAuth } = (await import("../../hooks/useAuth")) as any;

    useAuth.mockReturnValue({
      user: {
        email: "paul@revyu.co",
        user_metadata: { full_name: "Paul Admin" },
      },
      logout: vi.fn(),
    });

    render(
      <AuthProvider>
        <LanguageProvider>
          <MemoryRouter initialEntries={["/super-admin"]}>
            <Sidebar onCollapseChange={vi.fn()} />
          </MemoryRouter>
        </LanguageProvider>
      </AuthProvider>,
    );

    expect(screen.getByText("Tableau de bord")).toBeInTheDocument();
    expect(screen.getByText("Utilisateurs")).toBeInTheDocument();
    expect(screen.getByText("Prospection")).toBeInTheDocument();
    expect(screen.getByText("ADMIN")).toBeInTheDocument();
    expect(screen.queryByText("Fidélité & Jeux")).not.toBeInTheDocument();
    expect(screen.queryByText("Mes utilisateurs")).not.toBeInTheDocument();
    expect(screen.queryByText("Gérer les avis (réputation)")).not.toBeInTheDocument();
    expect(screen.queryByText("Entreprise")).not.toBeInTheDocument();
    expect(screen.queryByText("FAQ")).not.toBeInTheDocument();
  });

  it("affiche le menu premium complet pendant une impersonation super-admin", async () => {
    const { useAuth } = (await import("../../hooks/useAuth")) as any;

    window.localStorage.setItem(
      "revyu.superAdminImpersonation.v1",
      JSON.stringify({
        accountId: "user-1",
        accountEmail: "client@revyu.co",
        accountKind: "saas_user",
        orgId: "org-1",
        orgName: "Client Org",
        gameId: "game-1",
        gameName: "Jeu 1",
        activatedAt: "2026-06-24T22:00:00.000Z",
      }),
    );

    useAuth.mockReturnValue({
      user: {
        email: "paul@revyu.co",
        user_metadata: { full_name: "Paul Admin" },
      },
      logout: vi.fn(),
    });

    render(
      <AuthProvider>
        <LanguageProvider>
          <MemoryRouter initialEntries={["/dashboard"]}>
            <Sidebar onCollapseChange={vi.fn()} />
          </MemoryRouter>
        </LanguageProvider>
      </AuthProvider>,
    );

    expect(screen.getByText("Mon tableau de bord")).toBeInTheDocument();
    expect(screen.getByText("Fidélité & Jeux")).toBeInTheDocument();
    expect(screen.getByText("Mes utilisateurs")).toBeInTheDocument();
    expect(screen.getByText("Entreprise")).toBeInTheDocument();
    expect(screen.getByText("FAQ")).toBeInTheDocument();
    expect(screen.getByText("PREMIUM")).toBeInTheDocument();
    expect(screen.getByText("client@revyu.co")).toBeInTheDocument();
    expect(screen.queryByText("Utilisateurs")).not.toBeInTheDocument();
    expect(screen.queryByText("Prospection")).not.toBeInTheDocument();
  });
});
