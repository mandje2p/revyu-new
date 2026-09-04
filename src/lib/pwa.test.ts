import { afterEach, describe, expect, it, vi } from "vitest";

import { registerPwaServiceWorker } from "./pwa";

describe("registerPwaServiceWorker", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("enregistre /sw.js au chargement de la fenêtre quand Service Worker est disponible", () => {
    const register = vi.fn().mockResolvedValue(undefined);
    const addEventListener = vi.fn();

    Object.defineProperty(window.navigator, "serviceWorker", {
      configurable: true,
      value: { register, addEventListener },
    });

    registerPwaServiceWorker();
    window.dispatchEvent(new Event("load"));

    expect(register).toHaveBeenCalledWith("/sw.js", { scope: "/" });
  });

  it("n'appelle rien si l'API Service Worker est absente", () => {
    Object.defineProperty(window.navigator, "serviceWorker", {
      configurable: true,
      value: undefined,
    });

    expect(() => registerPwaServiceWorker()).not.toThrow();
  });
});
