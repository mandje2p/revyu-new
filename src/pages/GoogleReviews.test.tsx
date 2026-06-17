import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ThemeProvider } from "../contexts/ThemeContext";
import { LanguageProvider } from "../contexts/LanguageContext";
import { GoogleReviews, parseStoredSettings } from "./GoogleReviews";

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

  it("affiche un état vide par défaut et synchronise Google Places au clic sur Synchroniser (cas nominal)", async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    window.sessionStorage.clear();

    window.localStorage.setItem(
      "revyu:autoReplySettings",
      JSON.stringify({
        enabled: true,
        minRating: 5,
        template: "Merci {name}, à bientôt !",
      }),
    );

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        averageRating: 4.4,
        totalReviewCount: 12,
        placeId: "place_123",
        placeName: "Revyu Café",
        url: "https://maps.google.com/?cid=123",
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

    expect(screen.getByText("Google Places")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Merci {name}, à bientôt !")).toBeInTheDocument();
    expect(screen.getByText("Aucune donnée synchronisée")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Synchroniser" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/google-places-details",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({}),
      }),
    );

    expect(await screen.findByText("4.4")).toBeInTheDocument();
  });

  it("envoie le placeId sélectionné via la recherche lors de la synchronisation (cas nominal)", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((url: RequestInfo) => {
      if (url === "/api/google-places-search") {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: vi.fn().mockResolvedValue([
            { placeId: "place_123", name: "Revyu Café", address: "1 Rue de Paris, 75001 Paris" },
          ]),
        });
      }

      return Promise.resolve({
        ok: true,
        status: 200,
        json: vi.fn().mockResolvedValue({
          averageRating: 4.4,
          totalReviewCount: 12,
          placeId: "place_123",
          placeName: "Revyu Café",
          url: "https://maps.google.com/?cid=123",
          reviews: [],
        }),
      });
    });

    vi.stubGlobal("fetch", fetchMock as any);

    render(
      <ThemeProvider>
        <LanguageProvider>
          <GoogleReviews />
        </LanguageProvider>
      </ThemeProvider>,
    );

    await user.type(screen.getByLabelText("Rechercher un établissement"), "Revyu");
    await new Promise((resolve) => window.setTimeout(resolve, 400));

    await user.click(await screen.findByRole("option", { name: /Revyu Café/i }));
    await user.click(screen.getByRole("button", { name: "Synchroniser" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/google-places-details",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ placeId: "place_123" }),
      }),
    );
  });

  it("affiche l'erreur de synchro Google Places quand l'API répond en erreur (cas d'erreur)", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: vi.fn().mockResolvedValue({ error: "quota exceeded" }),
    });

    vi.stubGlobal("fetch", fetchMock);

    render(
      <ThemeProvider>
        <LanguageProvider>
          <GoogleReviews />
        </LanguageProvider>
      </ThemeProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Synchroniser" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("quota exceeded")).toBeInTheDocument();
  });
});
