import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AuthSignup } from "./AuthSignup";

vi.mock("./AuthLanding", () => ({
  AuthLanding: ({ initialMode }: { initialMode?: string }) => <div data-testid="auth-landing-mode">{initialMode}</div>,
}));

describe("AuthSignup", () => {
  it("ouvre l'écran d'auth unifié directement en mode inscription", () => {
    render(
      <MemoryRouter initialEntries={["/auth/signup"]}>
        <Routes>
          <Route path="/auth/signup" element={<AuthSignup />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId("auth-landing-mode")).toHaveTextContent("signup");
  });
});
