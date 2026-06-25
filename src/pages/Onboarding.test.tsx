import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { Onboarding } from "./Onboarding";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../lib/supabaseClient", () => ({
  isSupabaseConfigured: true,
  supabase: {},
}));

vi.mock("../components/GooglePlaceSearchInput", () => ({
  GooglePlaceSearchInput: ({ label, placeId, onPlaceIdChange }: { label: string; placeId: string; onPlaceIdChange: (value: string) => void }) => (
    <label>
      {label}
      <input aria-label={label} value={placeId} onChange={(event) => onPlaceIdChange(event.target.value)} />
    </label>
  ),
}));

vi.mock("../lib/onboarding", () => ({
  loadOnboardingBootstrap: vi.fn(),
  persistBusinessStep: vi.fn(),
  persistGoogleStep: vi.fn(),
  persistSocialStep: vi.fn(),
  persistWheelStep: vi.fn(),
  finalizeOnboarding: vi.fn(),
  writePersistedOnboardingDraft: vi.fn(),
  clearPersistedOnboardingDraft: vi.fn(),
  getFirstIncompleteStepIndex: vi.fn(),
  isBusinessStepComplete: vi.fn(),
  isGoogleStepComplete: vi.fn(),
  isSocialStepComplete: vi.fn(),
  isWheelStepComplete: vi.fn(),
}));

const LocationDisplay = () => {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
};

const baseContext = {
  orgId: "org-1",
  gameId: "game-1",
  snapshot: {
    gameId: "game-1",
    orgId: "org-1",
    name: "Roue premium",
    isActive: true,
    configId: "cfg-1",
    configVersion: 1,
    theme: {
      wheel: "#000000",
      segment: "#ff0000",
      lossSegment: "#ffffff",
      page: "#3d5afe",
      bulbs: "#ffca4f",
      outline: "#3d5afe",
    },
    branding: { logoDataUrl: null },
    wheel: { lossProbabilityPct: 15 },
    prizes: [],
    actions: [],
    enabledActions: ["google"],
    display: {
      subLabel: "Revyu",
      gameTitle: "SPIN & WIN",
      gameSubtitle: "100% Gratuit",
      btnInstagramText: "Instagram",
      btnInstagramSub: "Débloquez",
      btnStopText: "STOP",
      winTitle: "Bravo",
      winSub: "Montrez en caisse",
      winBtnText: "Rejouer",
      lossTitleText: "Perdu",
      lossBoxTitle: "Retentez",
      lossBoxSub: "Laissez vos coordonnées",
      lossSubmitText: "Retenter",
      formLegal: "Legal",
      bannerIcon: "🏆",
      bannerTitle: "Banner",
      bannerSubtitle: "Sub",
    },
    performance: {
      plays: 0,
      contacts: 0,
      gainsDistributed: 0,
      giftsRedeemed: 0,
      follows: 0,
    },
  },
};

const buildDraft = (overrides?: Record<string, unknown>) => ({
  business: {
    name: "Revyu Café",
    address: "Paris",
    phone: "+33612345678",
    defaultLanguage: "fr" as const,
  },
  google: {
    placeId: "ChIJ123",
    reviewUrl: "https://search.google.com/local/writereview?placeid=ChIJ123",
  },
  social: {
    instagramUrl: "https://instagram.com/revyu",
    facebookUrl: "",
    tiktokUrl: "",
    tripadvisorUrl: "",
  },
  wheel: {
    gameName: "Roue été",
    lossProbabilityPct: 20,
    prizes: [
      {
        id: "p1",
        name: "Café offert",
        category: "Drink",
        probability: 100,
        stockInitial: "10",
        stockUnlimited: false,
      },
    ],
  },
  billingPlan: "monthly" as const,
  ...overrides,
});

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={[{ pathname: "/onboarding", state: { from: { pathname: "/dashboard" } } }]}>
      <LocationDisplay />
      <Routes>
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/dashboard" element={<div>Dashboard</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe("Onboarding", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    useAuth.mockReturnValue({
      user: { id: "user-1" },
      session: { access_token: "token-123" },
      profile: { phone: "+33612345678" },
      isProfileLoading: false,
      isOnboardingComplete: false,
      refreshProfile: vi.fn().mockResolvedValue(null),
    });
  });

  it("affiche une erreur si l'étape entreprise est incomplète (cas d'erreur)", async () => {
    const onboardingModule = (await import("../lib/onboarding")) as any;
    onboardingModule.loadOnboardingBootstrap.mockResolvedValue({
      context: baseContext,
      draft: buildDraft({
        business: {
          name: "",
          address: "",
          phone: "",
          defaultLanguage: "fr",
        },
      }),
    });
    onboardingModule.getFirstIncompleteStepIndex.mockReturnValue(0);
    onboardingModule.isBusinessStepComplete.mockReturnValue(false);

    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole("heading", { name: "Établissement" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /continuer/i }));

    expect(await screen.findByText(/Complétez le nom, l'adresse, le téléphone/i)).toBeInTheDocument();
    expect(onboardingModule.persistBusinessStep).not.toHaveBeenCalled();
  });

  it("avance de l'étape Google vers Réseaux sociaux après sauvegarde", async () => {
    const onboardingModule = (await import("../lib/onboarding")) as any;
    onboardingModule.loadOnboardingBootstrap.mockResolvedValue({
      context: baseContext,
      draft: buildDraft({
        google: {
          placeId: "",
          reviewUrl: "",
        },
      }),
    });
    onboardingModule.getFirstIncompleteStepIndex.mockReturnValue(1);
    onboardingModule.isGoogleStepComplete.mockReturnValue(true);
    onboardingModule.persistGoogleStep.mockResolvedValue(undefined);

    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole("heading", { name: "Google" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("URL d'avis Google"), "https://search.google.com/local/writereview?placeid=ChIJ999");
    await user.click(screen.getByRole("button", { name: /continuer/i }));

    await waitFor(() => expect(onboardingModule.persistGoogleStep).toHaveBeenCalled());
    expect(await screen.findByRole("heading", { name: "Réseaux sociaux" })).toBeInTheDocument();
  });

  it("sauvegarde la roue puis affiche le récapitulatif", async () => {
    const onboardingModule = (await import("../lib/onboarding")) as any;
    onboardingModule.loadOnboardingBootstrap.mockResolvedValue({
      context: baseContext,
      draft: buildDraft(),
    });
    onboardingModule.getFirstIncompleteStepIndex.mockReturnValue(3);
    onboardingModule.isWheelStepComplete.mockReturnValue(true);
    onboardingModule.persistWheelStep.mockResolvedValue(baseContext.snapshot);

    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole("heading", { name: "Roue & gains" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /continuer/i }));

    await waitFor(() => expect(onboardingModule.persistWheelStep).toHaveBeenCalled());
    expect(await screen.findByRole("heading", { name: "Récapitulatif" })).toBeInTheDocument();
  });

  it("mémorise le plan choisi puis finalise l'onboarding et redirige vers la page demandée", async () => {
    const onboardingModule = (await import("../lib/onboarding")) as any;
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const refreshProfile = vi.fn().mockResolvedValue({
      phone: "+33612345678",
      onboarding_completed_at: "2026-06-21T14:15:00.000Z",
    });
    useAuth.mockReturnValue({
      user: { id: "user-1" },
      session: { access_token: "token-123" },
      profile: { phone: "+33612345678" },
      isProfileLoading: false,
      isOnboardingComplete: false,
      refreshProfile,
    });

    onboardingModule.loadOnboardingBootstrap.mockResolvedValue({
      context: baseContext,
      draft: buildDraft(),
    });
    onboardingModule.getFirstIncompleteStepIndex.mockReturnValue(4);
    onboardingModule.finalizeOnboarding.mockResolvedValue(baseContext.snapshot);

    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole("heading", { name: "Récapitulatif" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Premium annuel/i }));
    await user.click(screen.getByRole("button", { name: /Finaliser et ouvrir l'espace admin/i }));

    await waitFor(() => expect(onboardingModule.finalizeOnboarding).toHaveBeenCalled());
    await waitFor(() => expect(refreshProfile).toHaveBeenCalled());
    expect(window.localStorage.getItem("revyu.billing.selectedPlan.v1")).toBe("yearly");
    expect(await screen.findByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/dashboard");
  });
});
