import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { ToastProvider } from "../components/Toast";
import { MemoryRouter } from "react-router-dom";

import { ThemeProvider } from "../contexts/ThemeContext";
import { LanguageProvider } from "../contexts/LanguageContext";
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


const mocks = vi.hoisted(() => {
  const loadOrgBusinessConfigsForOrg = vi.fn(async () => ({ placeId: "place_from_orgconfigs" }));
  const ensureDefaultOrgForUser = vi.fn(async () => "org-1");
  const ensureDefaultGameForOrg = vi.fn(async () => "game-1");
  const seedGamesStorage = vi.fn();
  const maybeSingle = vi.fn(async () => ({ data: { org_id: "org-1" }, error: null }));
  const eq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  const getUser = vi.fn(async () => ({ data: { user: { id: "user-1" } }, error: null }));
  return {
    loadOrgBusinessConfigsForOrg,
    ensureDefaultOrgForUser,
    ensureDefaultGameForOrg,
    seedGamesStorage,
    from,
    getUser,
  };
});

vi.mock("../lib/orgConfigs", async () => {
  const actual = await vi.importActual<typeof import("../lib/orgConfigs")>("../lib/orgConfigs");
  return {
    ...actual,
    loadOrgBusinessConfigsForOrg: mocks.loadOrgBusinessConfigsForOrg,
  };
});

vi.mock("../lib/dbClient", () => ({
  isDbConfigured: true,
  db: {
    from: mocks.from,
    auth: {
      getUser: mocks.getUser,
    },
  },
}));

vi.mock("../lib/org", () => ({
  ensureDefaultOrgForUser: mocks.ensureDefaultOrgForUser,
}));

vi.mock("../lib/gamesBootstrap", () => ({
  ensureDefaultGameForOrg: mocks.ensureDefaultGameForOrg,
  seedGamesStorage: mocks.seedGamesStorage,
}));

describe("GoogleReviews (placeId verrouillé via orgConfigs)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("utilise automatiquement orgConfigs.placeId, masque la recherche et propose un lien vers /business", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        averageRating: 4.4,
        totalReviewCount: 12,
        placeId: "place_from_orgconfigs",
        placeName: "Revyu Café",
        url: "https://maps.google.com/?cid=123",
        reviews: [],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const mod = await import("./GoogleReviews");
    const GoogleReviews = mod.GoogleReviews;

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

    await waitFor(() => expect(mocks.loadOrgBusinessConfigsForOrg).toHaveBeenCalled());

    expect(screen.queryByLabelText("Rechercher un établissement")).not.toBeInTheDocument();
    expect(screen.getByText("Établissement configuré dans Business")).toBeInTheDocument();
    expect(screen.getByText("place_from_orgconfigs")).toBeInTheDocument();

    const businessLink = screen.getByRole("link", { name: "Ouvrir Business" });
    expect(businessLink).toHaveAttribute("href", "/business");

    await user.click(await screen.findByRole("button", { name: "Synchroniser" }));
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/google-places-details`,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ placeId: "place_from_orgconfigs" }),
      }),
    );
  });
});
