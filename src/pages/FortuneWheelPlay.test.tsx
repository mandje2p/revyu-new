import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { FortuneWheelPlay } from "./FortuneWheelPlay";

const renderPage = (initialEntry: string) =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="*" element={<FortuneWheelPlay />} />
      </Routes>
    </MemoryRouter>,
  );

describe("FortuneWheelPlay", () => {
  it("rend une iframe plein écran vers /fortune-wheel.html", () => {
    renderPage("/play");

    const iframe = screen.getByTitle("Roue de la Fortune");
    expect(iframe.tagName).toBe("IFRAME");
    expect(iframe).toHaveAttribute("src", "/fortune-wheel.html");
    expect(iframe).toHaveAttribute("allow", "fullscreen");
  });

  it("propage la query-string à l'iframe", () => {
    renderPage("/play?instagram=https://instagram.com/test&webhookUrl=https://example.com/hook");

    const iframe = screen.getByTitle("Roue de la Fortune");
    expect(iframe).toHaveAttribute(
      "src",
      "/fortune-wheel.html?instagram=https://instagram.com/test&webhookUrl=https://example.com/hook",
    );
  });

  it("lève une erreur si utilisé en dehors d'un Router (useLocation)", () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<FortuneWheelPlay />)).toThrow(/useLocation|\<Router\>/);
    consoleErrorSpy.mockRestore();
  });
});
