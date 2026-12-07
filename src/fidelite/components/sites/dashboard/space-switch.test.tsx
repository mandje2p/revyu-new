import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NINA_URL, SpaceSwitch, SpaceTransition } from "./space-switch";

describe("Nina Fidélité : pastille Nina | Fidélité", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("Fidélité est l'onglet actif ; « Avis » lance la transition puis ouvre Nina", () => {
    vi.useFakeTimers();
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign, href: "http://localhost/fidelite/dashboard", search: "" });
    render(
      <>
        <SpaceSwitch />
        <SpaceTransition />
      </>,
    );
    expect(screen.getByRole("tab", { name: "Fidélité" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("tab", { name: "Avis" }), { clientX: 40, clientY: 30 });
    expect(screen.getByRole("tab", { name: "Avis" }).getAttribute("aria-selected")).toBe("true");
    // Le cercle bordeaux couvre l'écran pendant le chargement de Nina, sans texte ni logo.
    const cover = document.body.querySelector<HTMLElement>("div.fixed.inset-0");
    expect(cover?.style.background).toBe("rgb(123, 31, 31)");
    expect(cover?.textContent).toBe("");
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(assign).toHaveBeenCalledWith(NINA_URL);
  });
});
