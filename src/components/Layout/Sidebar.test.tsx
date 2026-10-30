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
    expect(screen.getAllByText("Tableau de bord")).toHaveLength(2);
    expect(screen.getByText("Avis & réputation")).toBeInTheDocument();
    expect(screen.getByText("Performance")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Entreprise" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "FAQ" })).toBeInTheDocument();
    expect(screen.queryByText("Premium onboarding")).not.toBeInTheDocument();
    expect(screen.queryByText("Pilotage")).not.toBeInTheDocument();
    expect(screen.getByText("Vue d'ensemble")).toBeInTheDocument();
    expect(screen.getByText("Jeu & personnalisation")).toBeInTheDocument();
    expect(screen.getByText("Gains & conditions")).toBeInTheDocument();
    // Programme de fidélité (loyalty-kit) : un groupe à part, une page par section.
    expect(screen.getByText("Fidélité")).toBeInTheDocument();
    for (const label of ["Caisse", "Membres", "Programme", "Carte & Wallet", "Page d'inscription"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getAllByText("Tableau de bord")[1].closest("a")).toHaveAttribute("href", "/fidelite/tableau");

    await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));

    expect(onCollapseChange).toHaveBeenCalledWith(true);

    // Les libellés ne sont plus rendus (sidebar icon-only)
    expect(screen.queryByText("Avis & réputation")).not.toBeInTheDocument();
    expect(screen.queryByText("Performance")).not.toBeInTheDocument();
    expect(screen.queryByText("Vue d'ensemble")).not.toBeInTheDocument();

    // Le label reste disponible via l'attribut title (tooltip)
    expect(screen.getByTitle("Tableau de bord")).toBeInTheDocument();

    // Le bouton de toggle reflète l'état
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
  });

  it("lève une erreur si utilisé hors LanguageProvider (erreur de contexte)", async () => {
    const onCollapseChange = vi.fn();
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    // `render` du setup ajoute les fournisseurs de l'app : on prend celui de la librairie, sans enveloppe.
    const actual = await vi.importActual<typeof import("@testing-library/react")>("@testing-library/react");
    expect(() =>
      actual.render(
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
        email: "paul@ninaapp.co",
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
    expect(screen.getByText("Clients")).toBeInTheDocument();
    expect(screen.getByText("Flyer")).toBeInTheDocument();
    expect(screen.getByText("ADMIN")).toBeInTheDocument();
    expect(screen.queryByText("Performance")).not.toBeInTheDocument();
    expect(screen.queryByText("Utilisateurs")).not.toBeInTheDocument();
    expect(screen.queryByText("Avis & réputation")).not.toBeInTheDocument();
    expect(screen.queryByText("Entreprise")).not.toBeInTheDocument();
    expect(screen.queryByText("FAQ")).not.toBeInTheDocument();
  });

  it("affiche le menu client complet pendant une prise en main par le super-admin", async () => {
    const { useAuth } = (await import("../../hooks/useAuth")) as any;

    // Session de prise en main : le jeton est celui du client, avec l'e-mail du super-admin en `impersonatedBy`.
    useAuth.mockReturnValue({
      user: {
        email: "client@revyu.co",
        impersonatedBy: "paul@ninaapp.co",
        user_metadata: { full_name: "Client Org" },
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

    expect(screen.getAllByText("Tableau de bord")).toHaveLength(2);
    expect(screen.getByText("Performance")).toBeInTheDocument();
    expect(screen.getByText("Utilisateurs")).toBeInTheDocument();
    expect(screen.getByText("Entreprise")).toBeInTheDocument();
    expect(screen.getByText("FAQ")).toBeInTheDocument();
    expect(screen.queryByText("ADMIN")).not.toBeInTheDocument();
    expect(screen.queryByText("Clients")).not.toBeInTheDocument();
  });
});
