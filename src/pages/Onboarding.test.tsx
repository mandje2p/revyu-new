import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { Onboarding } from "./Onboarding";
import { ToastProvider } from "../components/Toast";

vi.mock("../hooks/useAuth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../lib/billing", async () => {
  const actual = await vi.importActual<typeof import("../lib/billing")>("../lib/billing");
  return {
    ...actual,
    createCheckoutSession: vi.fn(),
    loadBillingSnapshot: vi.fn(),
  };
});

vi.mock("../lib/dbClient", () => ({
  isDbConfigured: true,
  db: {},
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
  billingPlan: "trial" as const,
  ...overrides,
});

const renderPage = () =>
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[{ pathname: "/onboarding", state: { from: { pathname: "/dashboard" } } }]}>
        <LocationDisplay />
        <Routes>
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/dashboard" element={<div>Dashboard</div>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );

describe("Onboarding", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    window.localStorage.clear();
    const { useAuth } = (await import("../hooks/useAuth")) as any;
    const billingModule = (await import("../lib/billing")) as any;
    useAuth.mockReturnValue({
      user: { id: "user-1" },
      session: { access_token: "token-123" },
      profile: { phone: "+33612345678" },
      isProfileLoading: false,
      isOnboardingComplete: false,
      refreshProfile: vi.fn().mockResolvedValue(null),
    });
    billingModule.loadBillingSnapshot.mockResolvedValue({
      subscriptionStatus: "active",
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

  it("sauvegarde la roue puis affiche l'étape Plans", async () => {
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
    expect(await screen.findByRole("heading", { name: "Plans" })).toBeInTheDocument();
  });

  it("sélectionne un plan puis ouvre Stripe Checkout au clic sur Valider", async () => {
    const onboardingModule = (await import("../lib/onboarding")) as any;
    const billingModule = (await import("../lib/billing")) as any;
    onboardingModule.loadOnboardingBootstrap.mockResolvedValue({
      context: baseContext,
      draft: buildDraft(),
    });
    onboardingModule.getFirstIncompleteStepIndex.mockReturnValue(4);
    billingModule.createCheckoutSession.mockResolvedValue({
      url: "https://checkout.stripe.com/c/pay/cs_test_intro",
    });
    const assignMock = vi.fn();
    Object.defineProperty(window, "location", {
      value: { ...window.location, assign: assignMock },
      writable: true,
    });

    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole("heading", { name: "Plans" })).toBeInTheDocument();
    const planButtons = screen
      .getAllByTestId(/onboarding-plan-card-/)
      .filter((node) => node.tagName === "BUTTON");
    expect(planButtons).toHaveLength(3);
    expect(planButtons.some((node) => node.getAttribute("data-testid") === "onboarding-plan-card-trial")).toBe(true);
    expect(planButtons.some((node) => node.getAttribute("data-testid") === "onboarding-plan-card-starter_monthly")).toBe(true);
    expect(planButtons.some((node) => node.getAttribute("data-testid") === "onboarding-plan-card-pro_monthly")).toBe(true);
    expect(screen.getAllByTestId("onboarding-plan-no-card-badge")).toHaveLength(1);
    expect(screen.getByRole("button", { name: /sans carte bancaire/i })).toBeInTheDocument();
    expect(screen.queryByText("Callback conservé")).not.toBeInTheDocument();
    expect(screen.queryByText("Campagne prête")).not.toBeInTheDocument();
    expect(screen.getByTestId("onboarding-plans-grid")).toHaveClass("flex-1", "items-stretch");
    expect(screen.getByTestId("onboarding-plan-card-trial")).toHaveClass("h-full");
    expect(screen.getByTestId("onboarding-plan-card-starter_monthly")).toHaveClass("h-full");
    expect(screen.getByTestId("onboarding-plan-card-pro_monthly")).toHaveClass("h-full");
    expect(screen.getByTestId("onboarding-plan-card-starter_monthly")).toHaveTextContent("399 AED");

    // Toggle Mensuel / Annuel : les cartes passent aux prix annuels.
    await user.click(screen.getByRole("tab", { name: /Annuel/i }));
    expect(screen.getByTestId("onboarding-plan-card-starter_yearly")).toHaveTextContent("3 990 AED");
    expect(screen.getByTestId("onboarding-plan-card-pro_yearly")).toHaveTextContent("4 990 AED");

    const proPlanButton = screen.getByRole("button", { name: /^Pro/i });
    await user.click(proPlanButton);

    expect(billingModule.createCheckoutSession).not.toHaveBeenCalled();
    expect(proPlanButton).toHaveAttribute("aria-pressed", "true");
    expect(window.localStorage.getItem("revyu.billing.selectedPlan.v1")).toBe("pro_yearly");

    await user.click(screen.getByRole("button", { name: /Procéder au paiement/i }));

    await waitFor(() => expect(billingModule.createCheckoutSession).toHaveBeenCalled());
    expect(billingModule.createCheckoutSession).toHaveBeenCalledWith("token-123", {
      plan: "pro_yearly",
      returnPath: "/onboarding?step=summary&plan=pro_yearly",
      cancelPath: "/onboarding?step=plans&plan=pro_yearly",
    });
    expect(window.localStorage.getItem("revyu.billing.selectedPlan.v1")).toBe("pro_yearly");
    expect(assignMock).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_test_intro");
  });

  it("Bronze : active l'essai sans Stripe et sans CB, affiche le badge 'Sans CB'", async () => {
    const onboardingModule = (await import("../lib/onboarding")) as any;
    const billingModule = (await import("../lib/billing")) as any;

    onboardingModule.loadOnboardingBootstrap.mockResolvedValue({
      context: baseContext,
      draft: buildDraft(),
    });
    onboardingModule.getFirstIncompleteStepIndex.mockReturnValue(4);
    billingModule.loadBillingSnapshot.mockResolvedValue({ subscriptionStatus: "inactive" });
    billingModule.startBronzeTrial = vi.fn().mockResolvedValue({
      orgId: "org-1",
      bronzeTrialEndsAt: "2026-07-08T10:00:00.000Z",
      currentPeriodEnd: "2026-07-08T10:00:00.000Z",
    });

    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByRole("heading", { name: "Plans" })).toBeInTheDocument();

    const bronzeCard = screen.getByTestId("onboarding-plan-card-trial");
    expect(bronzeCard).toBeInTheDocument();
    expect(bronzeCard.getAttribute("aria-label")).toMatch(/sans carte bancaire/i);
    expect(screen.getAllByTestId("onboarding-plan-no-card-badge")).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: /Démarrer l'essai/i }));

    await waitFor(() => expect(billingModule.startBronzeTrial).toHaveBeenCalledWith("token-123"));
    expect(billingModule.createCheckoutSession).not.toHaveBeenCalled();

    const toast = await screen.findByTestId("toast-success");
    expect(toast).toHaveTextContent(/Essai activé/i);
  });

  it("ouvre bien l'étape 6 même si la synchronisation Stripe est encore en cours", async () => {
    const onboardingModule = (await import("../lib/onboarding")) as any;
    const billingModule = (await import("../lib/billing")) as any;

    onboardingModule.loadOnboardingBootstrap.mockResolvedValue({
      context: baseContext,
      draft: buildDraft(),
    });
    onboardingModule.getFirstIncompleteStepIndex.mockReturnValue(4);
    billingModule.loadBillingSnapshot.mockResolvedValue({
      subscriptionStatus: "inactive",
    });

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={[{ pathname: "/onboarding", search: "?step=summary&plan=yearly&billing=success", state: { from: { pathname: "/dashboard" } } }]}>
          <LocationDisplay />
          <Routes>
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/dashboard" element={<div>Dashboard</div>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>,
    );

    expect(await screen.findByRole("heading", { name: "Récap" })).toBeInTheDocument();
    expect(screen.getByText("Synchronisation Stripe en cours")).toBeInTheDocument();
    expect(screen.getByTestId("onboarding-billing-sync-card")).toBeInTheDocument();
    expect(screen.getByTestId("onboarding-summary-grid")).toHaveClass("w-full", "md:grid-cols-2");
    expect(screen.queryByText("Prêt pour l'ouverture admin")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Vérifier l'activation puis accéder à Revyu/i })).toBeInTheDocument();
  });

  it("finalise l'onboarding depuis l'étape 6 Récap après retour Stripe", async () => {
    const onboardingModule = (await import("../lib/onboarding")) as any;
    const billingModule = (await import("../lib/billing")) as any;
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
    billingModule.loadBillingSnapshot.mockResolvedValue({
      subscriptionStatus: "inactive",
      checkoutSessionId: "cs_test_123",
      checkoutCompletedAt: "2026-06-26T09:00:00.000Z",
    });

    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MemoryRouter initialEntries={[{ pathname: "/onboarding", search: "?step=summary&plan=yearly&billing=success", state: { from: { pathname: "/dashboard" } } }]}>
          <LocationDisplay />
          <Routes>
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/dashboard" element={<div>Dashboard</div>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>,
    );

    expect(await screen.findByRole("heading", { name: "Récap" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Accéder à Revyu/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Accéder à Revyu/i }));

    await waitFor(() => expect(onboardingModule.finalizeOnboarding).toHaveBeenCalled());
    await waitFor(() => expect(refreshProfile).toHaveBeenCalled());
    // Ancien code « yearly » dans l'URL de retour Stripe : converti vers Starter annuel.
    expect(window.localStorage.getItem("revyu.billing.selectedPlan.v1")).toBe("starter_yearly");
    expect(await screen.findByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/dashboard");
  });
});
