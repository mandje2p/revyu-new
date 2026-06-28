import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "../contexts/ThemeContext";
import { LoyaltyPreview } from "./LoyaltyPreview";

vi.mock("../lib/supabaseClient", () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));

vi.mock("../hooks/useAuth", () => ({
  useAuth: () => ({
    user: null,
    session: null,
    isLoading: false,
    isAuthenticated: false,
    exchangeCodeForSession: vi.fn(),
    refreshProfile: vi.fn(),
    signOut: vi.fn(),
    requestPhoneVerification: vi.fn(),
    confirmPhoneVerification: vi.fn(),
  }),
}));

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
    expect(String(linkArg)).not.toContain("sbUrl=");
    expect(String(linkArg)).not.toContain("sbAnonKey=");

    const qrImg = await screen.findByAltText("QR code du jeu");
    expect(qrImg).toHaveAttribute("src", "data:image/png;base64,TEST");

    const downloadBtn = screen.getByRole("button", { name: "Télécharger le QR code" });
    expect(downloadBtn).toBeEnabled();
    await user.click(downloadBtn);
    expect(anchorClick).toHaveBeenCalledTimes(1);

    createElementSpy.mockRestore();
    window.localStorage.removeItem("revyu.games.selectedId");
  });

  it("ré-résout le lien quand le gameId apparaît dans le localStorage (poll court)", async () => {
    vi.useFakeTimers();
    toDataURLMock.mockReset();

    toDataURLMock
      .mockResolvedValueOnce("data:image/png;base64,NO_GAME")
      .mockResolvedValueOnce("data:image/png;base64,WITH_GAME");

    vi.stubEnv("VITE_SUPABASE_URL", "https://test.supabase.co");
    vi.stubEnv("VITE_SUPABASE_ANON_KEY", "anon-key");
    window.localStorage.removeItem("revyu.games.selectedId");
    window.localStorage.removeItem("revyu.games.v1");

    render(
      <ThemeProvider>
        <LoyaltyPreview />
      </ThemeProvider>,
    );

    await act(async () => {
      // Flush des effects (QRCode.toDataURL est appelé dans un useEffect)
      await Promise.resolve();
    });
    expect(toDataURLMock).toHaveBeenCalledTimes(1);

    const firstLinkArg = toDataURLMock.mock.calls[0]?.[0];
    expect(String(firstLinkArg)).toContain("/play");
    expect(String(firstLinkArg)).not.toContain("gameId=");

    window.localStorage.setItem("revyu.games.selectedId", "550e8400-e29b-41d4-a716-446655440000");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(toDataURLMock).toHaveBeenCalledTimes(2);

    const secondLinkArg = toDataURLMock.mock.calls[1]?.[0];
    expect(String(secondLinkArg)).toContain("gameId=550e8400-e29b-41d4-a716-446655440000");

    expect(screen.getByText(/gameId=550e8400-e29b-41d4-a716-446655440000/i)).toBeInTheDocument();

    window.localStorage.removeItem("revyu.games.selectedId");
    vi.useRealTimers();
  });
});
