import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { PUBLIC_SB_ANON_KEY_STORAGE_KEY, PUBLIC_SB_URL_STORAGE_KEY } from "../lib/playLink";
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
    const shell = screen.getByTestId("play-shell");
    expect(iframe.tagName).toBe("IFRAME");
    expect(iframe).toHaveAttribute("src", "/fortune-wheel.html");
    expect(iframe).toHaveAttribute("allow", "fullscreen");
    expect(shell).toHaveStyle({
      paddingTop: "env(safe-area-inset-top)",
      paddingBottom: "env(safe-area-inset-bottom)",
    });
  });

  it("propage la query-string à l'iframe", () => {
    renderPage("/play?instagram=https://instagram.com/test&webhookUrl=https://example.com/hook");

    const iframe = screen.getByTitle("Roue de la Fortune");
    expect(iframe).toHaveAttribute("src", "/fortune-wheel.html?instagram=https%3A%2F%2Finstagram.com%2Ftest&webhookUrl=https%3A%2F%2Fexample.com%2Fhook");
  });

  it("persiste le gameId de la query string dans le localStorage", () => {
    window.localStorage.removeItem("revyu.games.selectedId");
    window.localStorage.removeItem("revyu.games.v1");
    vi.stubEnv("VITE_SUPABASE_URL", "https://test.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "anon-key");

    renderPage("/play?gameId=game-123");

    expect(window.localStorage.getItem("revyu.games.selectedId")).toBe("game-123");
    expect(window.localStorage.getItem("revyu.games.v1")).toContain("game-123");
    expect(window.localStorage.getItem(PUBLIC_SB_URL_STORAGE_KEY)).toBe("https://test.supabase.co");
    expect(window.localStorage.getItem(PUBLIC_SB_ANON_KEY_STORAGE_KEY)).toBe("anon-key");
  });

  it("ignore un gameId invalide dans le flux /play", () => {
    window.localStorage.removeItem("revyu.games.selectedId");
    window.localStorage.removeItem("revyu.games.v1");

    renderPage('/play?gameId=%22%3E%3Cscript%3Ealert(1)%3C/script%3E&instagram=https://instagram.com/test');

    const iframe = screen.getByTitle("Roue de la Fortune");
    expect(iframe).toHaveAttribute("src", "/fortune-wheel.html?instagram=https%3A%2F%2Finstagram.com%2Ftest");
    expect(window.localStorage.getItem("revyu.games.selectedId")).toBe(null);
    expect(window.localStorage.getItem("revyu.games.v1")).toBe(null);
  });

  it("lève une erreur si utilisé en dehors d'un Router (useLocation)", () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<FortuneWheelPlay />)).toThrow(/useLocation|\<Router\>/);
    consoleErrorSpy.mockRestore();
  });
});
