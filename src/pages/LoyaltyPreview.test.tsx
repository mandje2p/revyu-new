import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "../contexts/ThemeContext";
import { LoyaltyPreview } from "./LoyaltyPreview";

const toDataURLMock = vi.fn();

vi.mock("qrcode", () => ({
  default: {
    toDataURL: (...args: unknown[]) => toDataURLMock(...args),
  },
}));

describe("LoyaltyPreview", () => {
  it("génère un QR code pour le lien /play et permet de le télécharger", async () => {
    const user = userEvent.setup();

    toDataURLMock.mockResolvedValueOnce("data:image/png;base64,TEST");
    vi.stubEnv("VITE_SUPABASE_URL", "https://test.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "anon-key");
    window.localStorage.setItem("revyu.games.selectedId", "550e8400-e29b-41d4-a716-446655440000");

    const originalCreateElement = document.createElement.bind(document);
    const createElementSpy = vi.spyOn(document, "createElement");
    const anchorClick = vi.fn();
    createElementSpy.mockImplementation(((tagName: string) => {
      if (tagName === "a") {
        return { click: anchorClick, set href(_v: string) {}, set download(_v: string) {} } as unknown as HTMLElement;
      }
      return originalCreateElement(tagName);
    }) as unknown as typeof document.createElement);

    render(
      <ThemeProvider>
        <LoyaltyPreview />
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(toDataURLMock).toHaveBeenCalled();
    });

    const linkArg = toDataURLMock.mock.calls[0]?.[0];
    expect(String(linkArg)).toContain("/play?");
    expect(String(linkArg)).toContain("gameId=550e8400-e29b-41d4-a716-446655440000");
    expect(String(linkArg)).toContain(encodeURIComponent("https://test.supabase.co"));
    expect(String(linkArg)).toContain("sbAnonKey=anon-key");

    const qrImg = await screen.findByAltText("QR code du jeu");
    expect(qrImg).toHaveAttribute("src", "data:image/png;base64,TEST");

    const downloadBtn = screen.getByRole("button", { name: "Télécharger" });
    expect(downloadBtn).toBeEnabled();
    await user.click(downloadBtn);
    expect(anchorClick).toHaveBeenCalledTimes(1);

    createElementSpy.mockRestore();
    window.localStorage.removeItem("revyu.games.selectedId");
  });
});
