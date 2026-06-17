import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "../contexts/ThemeContext";
import { LanguageProvider } from "../contexts/LanguageContext";
import { GoogleReviews, parseStoredSettings } from "./GoogleReviews";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../lib/supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      signInWithOAuth: vi.fn(),
    },
  },
}));

describe("GoogleReviews", () => {
  it("parseStoredSettings retourne les réglages valides et ignore les payloads invalides", () => {
    expect(
      parseStoredSettings(
        JSON.stringify({
          enabled: true,
          minRating: 5,
          template: "Merci {name}",
        }),
      ),
    ).toEqual({
      enabled: true,
      minRating: 5,
      template: "Merci {name}",
    });

    expect(parseStoredSettings('{"enabled":"yes"}')).toBeNull();
    expect(parseStoredSettings("{not-json")).toBeNull();
  });

  it("affiche un état vide par défaut et déclenche l'OAuth Google au clic sur Synchroniser (cas nominal)", async () => {
    const user = userEvent.setup();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const { supabase } = (await import("../lib/supabaseClient")) as any;

    useAuth.mockReturnValue({
      session: null,
    });
    supabase.auth.signInWithOAuth.mockResolvedValue({ error: null });

    window.localStorage.setItem(
      "revyu:autoReplySettings",
      JSON.stringify({
        enabled: true,
        minRating: 5,
        template: "Merci {name}, à bientôt !",
      }),
    );

    render(
      <ThemeProvider>
        <LanguageProvider>
          <GoogleReviews />
        </LanguageProvider>
      </ThemeProvider>,
    );

    expect(screen.getByText("Google Business Profile")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Merci {name}, à bientôt !")).toBeInTheDocument();
    expect(screen.getByText("Aucune donnée synchronisée")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Synchroniser" }));

    expect(window.sessionStorage.getItem("revyu_oauth_redirect")).toBe("/");
    expect(window.sessionStorage.getItem("revyu:googleBusinessSyncPending")).toBe("1");
    expect(supabase.auth.signInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "google",
        options: expect.objectContaining({
          scopes: "https://www.googleapis.com/auth/business.manage",
          queryParams: expect.objectContaining({
            access_type: "offline",
            prompt: "consent",
            include_granted_scopes: "true",
          }),
        }),
      }),
    );
  });

  it("déclenche l'appel API si une synchro est en attente et que le token Google est disponible (cas nominal)", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;

    window.sessionStorage.setItem("revyu:googleBusinessSyncPending", "1");

    useAuth.mockReturnValue({
      session: { provider_token: "tok_google" },
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        averageRating: 4.4,
        totalReviewCount: 12,
        locationName: "accounts/1/locations/2",
        reviews: [],
      }),
    });

    vi.stubGlobal("fetch", fetchMock);

    render(
      <ThemeProvider>
        <LanguageProvider>
          <GoogleReviews />
        </LanguageProvider>
      </ThemeProvider>,
    );

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/google-business-sync",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer tok_google",
        }),
      }),
    );
  });

  it("affiche un message explicite si le token Google manque après le callback", async () => {
    const { useAuth } = (await import("../hooks/useAuth")) as any;

    window.sessionStorage.setItem("revyu:googleBusinessSyncPending", "1");

    useAuth.mockReturnValue({
      session: {},
    });

    render(
      <ThemeProvider>
        <LanguageProvider>
          <GoogleReviews />
        </LanguageProvider>
      </ThemeProvider>,
    );

    expect(
      await screen.findByText(/Supabase n'a pas renvoyé le jeton Google/i),
    ).toBeInTheDocument();
  });
});
