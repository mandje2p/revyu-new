import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { LanguageProvider } from "../../contexts/LanguageContext";
import { Sidebar } from "./Sidebar";

vi.mock("../../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

describe("Sidebar (logout)", () => {
  it("déconnecte puis redirige vers / (cas nominal)", async () => {
    const user = userEvent.setup();
    const logout = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ logout });

    render(
      <LanguageProvider>
        <MemoryRouter initialEntries={["/settings"]}>
          <LocationDisplay />
          <Routes>
            <Route path="*" element={<Sidebar onCollapseChange={vi.fn()} />} />
            <Route path="/" element={<div>Auth</div>} />
          </Routes>
        </MemoryRouter>
      </LanguageProvider>,
    );

    await user.click(screen.getAllByRole("button", { name: "Se déconnecter" })[0]);

    expect(logout).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/"));
  });

  it("redirige vers / même si logout échoue (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const logout = vi.fn().mockRejectedValue(new Error("logout failed"));
    const { useAuth } = (await import("../../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ logout });

    render(
      <LanguageProvider>
        <MemoryRouter initialEntries={["/settings"]}>
          <LocationDisplay />
          <Routes>
            <Route path="*" element={<Sidebar onCollapseChange={vi.fn()} />} />
            <Route path="/" element={<div>Auth</div>} />
          </Routes>
        </MemoryRouter>
      </LanguageProvider>,
    );

    await user.click(screen.getAllByRole("button", { name: "Se déconnecter" })[0]);

    expect(logout).toHaveBeenCalled();
    expect(screen.getByTestId("location")).toHaveTextContent("/");
  });

  it("lève une erreur si rendu hors Router (cas d'erreur)", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const logout = vi.fn().mockResolvedValue(undefined);
    const { useAuth } = (await import("../../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ logout });

    expect(() =>
      render(
        <LanguageProvider>
          <Sidebar onCollapseChange={vi.fn()} />
        </LanguageProvider>,
      ),
    ).toThrowError(/useLocation\(\) may be used only in the context of a <Router>/i);

    consoleErrorSpy.mockRestore();
  });
});
