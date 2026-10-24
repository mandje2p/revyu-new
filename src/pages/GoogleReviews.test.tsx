import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/Toast";
import { MemoryRouter } from "react-router-dom";

import { ThemeProvider } from "../contexts/ThemeContext";
import { LanguageProvider } from "../contexts/LanguageContext";
import { GoogleReviews } from "./GoogleReviews";
import { API_BASE_URL } from "../lib/apiClient";

const gbp = vi.hoisted(() => ({
  status: vi.fn(async () => ({ enabled: false, connected: false })),
  reviews: vi.fn(async () => ({ reviews: [], averageRating: null, totalReviewCount: null })),
}));

vi.mock("../lib/googleBusiness", async () => ({
  ...(await vi.importActual<typeof import("../lib/googleBusiness")>("../lib/googleBusiness")),
  fetchGoogleBusinessStatus: gbp.status,
  fetchGoogleBusinessReviews: gbp.reviews,
}));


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
          <ToastProvider>
<MemoryRouter>
            <GoogleReviews />
          </MemoryRouter>
</ToastProvider>
        </LanguageProvider>
      </ThemeProvider>,
    );

    expect(screen.getByLabelText("Rechercher un établissement")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Google Places" })).not.toBeInTheDocument();
    expect(screen.getAllByText("Aucune donnée synchronisée").length).toBeGreaterThan(0);

    await user.click(await screen.findByRole("button", { name: "Synchroniser" }));

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/google-places-details`,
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
      if (String(url).endsWith("/api/google-places-search")) {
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
          <ToastProvider>
<MemoryRouter>
            <GoogleReviews />
          </MemoryRouter>
</ToastProvider>
        </LanguageProvider>
      </ThemeProvider>,
    );

    await user.type(screen.getByLabelText("Rechercher un établissement"), "Revyu");
    await new Promise((resolve) => window.setTimeout(resolve, 400));

    await user.click(await screen.findByRole("option", { name: /Revyu Café/i }));
    await user.click(await screen.findByRole("button", { name: "Synchroniser" }));

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/google-places-details`,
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
          <ToastProvider>
<MemoryRouter>
            <GoogleReviews />
          </MemoryRouter>
</ToastProvider>
        </LanguageProvider>
      </ThemeProvider>,
    );

    await user.click(await screen.findByRole("button", { name: "Synchroniser" }));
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
          <ToastProvider>
<MemoryRouter>
            <GoogleReviews />
          </MemoryRouter>
</ToastProvider>
        </LanguageProvider>
      </ThemeProvider>,
    );

    await user.click(await screen.findByRole("button", { name: "Synchroniser" }));

    expect(await screen.findByText("4.7")).toBeInTheDocument();
    expect(screen.getByText("Revyu Boulangerie")).toBeInTheDocument();
    expect(screen.getByText("Super accueil")).toBeInTheDocument();
    expect(window.localStorage.getItem(GOOGLE_PLACES_SYNC_STORAGE_KEY)).toContain("place_cached");

    view.unmount();

    render(
      <ThemeProvider>
        <LanguageProvider>
          <ToastProvider>
<MemoryRouter>
            <GoogleReviews />
          </MemoryRouter>
</ToastProvider>
        </LanguageProvider>
      </ThemeProvider>,
    );

    expect(await screen.findByText("4.7")).toBeInTheDocument();
    expect(screen.getByText("Revyu Boulangerie")).toBeInTheDocument();
    expect(screen.getByText("Super accueil")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
