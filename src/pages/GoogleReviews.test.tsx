import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

import { ThemeProvider } from "../contexts/ThemeContext";
import { LanguageProvider } from "../contexts/LanguageContext";
import { GoogleReviews, parseStoredSettings } from "./GoogleReviews";

const GOOGLE_PLACES_SYNC_STORAGE_KEY = "revyu:googlePlacesSync.v1";

describe("GoogleReviews", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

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
          <MemoryRouter>
            <GoogleReviews />
          </MemoryRouter>
        </LanguageProvider>
      </ThemeProvider>,
    );

    expect(screen.getByLabelText("Rechercher un établissement")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Google Places" })).not.toBeInTheDocument();
    expect(screen.getByDisplayValue("Merci {name}, à bientôt !")).toBeInTheDocument();
    expect(screen.getByText("Aucune donnée synchronisée")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Synchroniser" })).toHaveClass("app-shell-button", "normal-case");
    expect(screen.getByRole("button", { name: "Enregistrer" })).toHaveClass("app-shell-button", "normal-case");
    expect(screen.getByRole("button", { name: "Avis ≥ 4★" })).toHaveClass("app-shell-button", "normal-case");
    expect(screen.getByRole("button", { name: "Avis ≥ 5★" })).toHaveClass("app-shell-button", "normal-case");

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
          <MemoryRouter>
            <GoogleReviews />
          </MemoryRouter>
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
          <MemoryRouter>
            <GoogleReviews />
          </MemoryRouter>
        </LanguageProvider>
      </ThemeProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Synchroniser" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("quota exceeded")).toBeInTheDocument();
  });

  it("réaffiche la page Google synchronisée après refresh grâce au cache local", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        averageRating: 4.7,
        totalReviewCount: 87,
        placeId: "place_cached",
        placeName: "Revyu Boulangerie",
        url: "https://maps.google.com/?cid=987",
        reviews: [{ id: "r1", author: "Alice", rating: 5, comment: "Super accueil", createdAt: "2026-06-19T08:00:00.000Z" }],
      }),
    });

    vi.stubGlobal("fetch", fetchMock);

    const view = render(
      <ThemeProvider>
        <LanguageProvider>
          <MemoryRouter>
            <GoogleReviews />
          </MemoryRouter>
        </LanguageProvider>
      </ThemeProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Synchroniser" }));

    expect(await screen.findByText("4.7")).toBeInTheDocument();
    expect(screen.getByText("Revyu Boulangerie")).toBeInTheDocument();
    expect(screen.getByText("Super accueil")).toBeInTheDocument();
    expect(window.localStorage.getItem(GOOGLE_PLACES_SYNC_STORAGE_KEY)).toContain("place_cached");

    view.unmount();

    render(
      <ThemeProvider>
        <LanguageProvider>
          <MemoryRouter>
            <GoogleReviews />
          </MemoryRouter>
        </LanguageProvider>
      </ThemeProvider>,
    );

    expect(await screen.findByText("4.7")).toBeInTheDocument();
    expect(screen.getByText("Revyu Boulangerie")).toBeInTheDocument();
    expect(screen.getByText("Super accueil")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("met à jour le seuil minimum avec des boutons uniformisés (cas nominal)", async () => {
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <LanguageProvider>
          <MemoryRouter>
            <GoogleReviews />
          </MemoryRouter>
        </LanguageProvider>
      </ThemeProvider>,
    );

    const minRatingFiveButton = screen.getByRole("button", { name: "Avis ≥ 5★" });
    expect(minRatingFiveButton).toHaveClass("app-shell-button", "normal-case", "opacity-65");

    await user.click(minRatingFiveButton);

    expect(screen.getByRole("button", { name: "Avis ≥ 4★" })).toHaveClass("opacity-65");
    expect(screen.getByRole("button", { name: "Avis ≥ 5★" })).not.toHaveClass("opacity-65");
  });
});
