import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { AuthCallback } from "./AuthCallback";
import { REVUY_PENDING_TOAST_KEY } from "../lib/routes";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

const renderCallback = () =>
  render(
    <MemoryRouter initialEntries={["/auth/callback"]}>
      <LocationDisplay />
      <Routes>
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="*" element={<div>Page</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe("AuthCallback (retour Google)", () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  it("ouvre la session puis redirige vers la route mémorisée (compte existant)", async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue({ isNew: false });
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ exchangeCodeForSession });
    sessionStorage.setItem("revyu_oauth_redirect", "/rewards");

    renderCallback();

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/rewards"));
    expect(exchangeCodeForSession).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem("revyu_oauth_redirect")).toBeNull();
  });

  it("envoie un nouveau compte vers l'onboarding", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ exchangeCodeForSession: vi.fn().mockResolvedValue({ isNew: true }) });

    renderCallback();

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/onboarding"));
  });

  it("revient à l'écran de connexion avec un message en cas d'échec", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({ exchangeCodeForSession: vi.fn().mockRejectedValue(new Error("Connexion Google annulée.")) });

    renderCallback();

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/auth"));
    expect(sessionStorage.getItem(REVUY_PENDING_TOAST_KEY)).toMatch(/Connexion Google annulée/);
  });
});
