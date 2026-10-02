import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminGameSnapshot } from "./adminGame";
import type { AuthUser } from "./dbClient";

vi.mock("./billing", async () => {
  const actual = await vi.importActual<typeof import("./billing")>("./billing");
  return { ...actual, loadBillingSnapshot: vi.fn() };
});

vi.mock("./org", () => ({
  ensureDefaultOrgForUser: vi.fn(),
}));

vi.mock("./gamesBootstrap", () => ({
  ensureDefaultGameForOrg: vi.fn(),
  seedGamesStorage: vi.fn(),
}));

vi.mock("./adminGame", async () => {
  const actual = await vi.importActual<typeof import("./adminGame")>("./adminGame");
  return {
    ...actual,
    loadSelectedGameSnapshot: vi.fn(),
    saveActionsConfiguration: vi.fn(),
    saveGameBasics: vi.fn(),
    savePrizesConfiguration: vi.fn(),
    saveWheelConfigurationSnapshot: vi.fn(),
  };
});

vi.mock("./orgConfigs", async () => {
  const actual = await vi.importActual<typeof import("./orgConfigs")>("./orgConfigs");
  return {
    ...actual,
    loadOrgBusinessConfigsForOrg: vi.fn(),
    saveOrgBusinessConfigsForOrgDetailed: vi.fn(),
  };
});

import {
  buildActionRowsFromDraft,
  buildDefaultOnboardingPrizes,
  buildOnboardingDraft,
  clearPersistedOnboardingDraft,
  getOnboardingDraftStorageKey,
  getEnabledActionSourcesFromDraft,
  getFirstIncompleteStepIndex,
  isLegacyOnboardingConfigured,
  isBusinessStepComplete,
  isGoogleStepComplete,
  isSocialStepComplete,
  isWheelStepComplete,
  loadOnboardingBootstrap,
  finalizeOnboarding,
  persistBusinessStep,
  persistGoogleStep,
  persistSocialStep,
  persistWheelStep,
  readPersistedOnboardingDraft,
  resolveLegacyOnboardingCompletion,
  resolveOnboardingContext,
  writePersistedOnboardingDraft,
} from "./onboarding";

const snapshot: AdminGameSnapshot = {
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
    btnInstagramSub: "Débloquez la roue",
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
    prizes: buildDefaultOnboardingPrizes(),
  },
  billingPlan: "trial" as const,
  ...overrides,
});

describe("onboarding helpers", () => {
  const user = { id: "user-1", email: "user@example.com", user_metadata: {} } as AuthUser;
  const context = { orgId: "org-1", gameId: "game-1", snapshot };

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("hydrate un brouillon cohérent avec des gains par défaut (cas nominal)", () => {
    const draft = buildOnboardingDraft(
      {
        name: "Revyu Café",
        address: "Paris",
        phone: "+33612345678",
        defaultLanguage: "fr",
        placeId: "ChIJ123",
        reviewUrl: null,
        instagramUrl: "https://instagram.com/revyu",
        facebookUrl: null,
        tiktokUrl: null,
        tripadvisorUrl: null,
      },
      snapshot,
      "+33699999999",
    );

    expect(draft.business.name).toBe("Revyu Café");
    expect(draft.google.reviewUrl).toContain("placeid=ChIJ123");
    expect(draft.wheel.prizes).toEqual(buildDefaultOnboardingPrizes());
    expect(draft.billingPlan).toBe("trial");
  });

  it("détecte les étapes complètes et retourne la première étape incomplète (cas nominal)", () => {
    const draft = {
      business: {
        name: "Revyu",
        address: "Paris",
        phone: "+33612345678",
        defaultLanguage: "fr" as const,
      },
      google: {
        placeId: "ChIJ123",
        reviewUrl: "",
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
    };

    expect(isBusinessStepComplete(draft.business)).toBe(true);
    expect(isGoogleStepComplete(draft.google)).toBe(true);
    expect(isSocialStepComplete(draft.social)).toBe(true);
    expect(isWheelStepComplete(draft.wheel)).toBe(true);
    expect(getFirstIncompleteStepIndex(draft)).toBe(4);
  });

  it("signale un brouillon roue invalide si un gain est incomplet (cas d'erreur)", () => {
    expect(
      isWheelStepComplete({
        gameName: "Roue été",
        lossProbabilityPct: 20,
        prizes: [
          {
            id: "p1",
            name: "",
            category: "Drink",
            probability: 0,
            stockInitial: "abc",
            stockUnlimited: false,
          },
        ],
      }),
    ).toBe(false);
  });

  it("construit les actions premium à partir des liens collectés", () => {
    const draft = {
      business: {
        name: "Revyu",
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
        facebookUrl: "https://facebook.com/revyu",
        tiktokUrl: "",
        tripadvisorUrl: "",
      },
      wheel: {
        gameName: "Roue été",
        lossProbabilityPct: 20,
        prizes: buildDefaultOnboardingPrizes(),
      },
      billingPlan: "trial" as const,
    };

    expect(getEnabledActionSourcesFromDraft(draft)).toEqual(["google", "instagram", "facebook"]);
    expect(buildActionRowsFromDraft(snapshot, draft)).toEqual([
      {
        id: "onboarding-action-google",
        source: "google",
        target: "https://search.google.com/local/writereview?placeid=ChIJ123",
      },
      {
        id: "onboarding-action-instagram",
        source: "instagram",
        target: "https://instagram.com/revyu",
      },
      {
        id: "onboarding-action-facebook",
        source: "facebook",
        target: "https://facebook.com/revyu",
      },
    ]);
  });

  it("relit un brouillon onboarding persisté pour conserver la configuration locale", () => {
    const storage = window.localStorage;
    const context = { orgId: "org-1", gameId: "game-1" };
    const baseDraft = buildOnboardingDraft(null, snapshot, "+33699999999");

    storage.setItem(
      getOnboardingDraftStorageKey("user-1", context),
      JSON.stringify({
        business: {
          name: "Maison Revyu",
        },
        wheel: {
          gameName: "Roue été premium",
          prizes: [
            {
              id: "custom-1",
              name: "Cocktail offert",
              probability: 40,
              stockInitial: "15",
              stockUnlimited: false,
            },
          ],
        },
      }),
    );

    const draft = readPersistedOnboardingDraft(storage, "user-1", context, baseDraft);

    expect(draft.business.name).toBe("Maison Revyu");
    expect(draft.business.phone).toBe("+33699999999");
    expect(draft.wheel.gameName).toBe("Roue été premium");
    expect(draft.wheel.prizes).toEqual([
      expect.objectContaining({
        id: "custom-1",
        name: "Cocktail offert",
        probability: 40,
        stockInitial: "15",
        stockUnlimited: false,
      }),
    ]);
    expect(draft.billingPlan).toBe("trial");
  });

  it("considère un compte legacy comme déjà onboardé quand plusieurs signaux de configuration existent", () => {
    expect(
      isLegacyOnboardingConfigured(
        {
          name: "Revyu Café",
          address: "Paris",
          phone: "+33612345678",
          defaultLanguage: "fr",
          placeId: "ChIJ123",
          reviewUrl: "https://search.google.com/local/writereview?placeid=ChIJ123",
          instagramUrl: null,
          facebookUrl: null,
          tiktokUrl: null,
          tripadvisorUrl: null,
        },
        {
          ...snapshot,
          configVersion: 3,
        },
      ),
    ).toBe(true);
  });

  it("ne marque pas un nouveau compte comme onboardé quand aucun signal réel n'existe", () => {
    expect(
      isLegacyOnboardingConfigured(
        null,
        {
          ...snapshot,
          configVersion: 0,
          prizes: [],
        },
      ),
    ).toBe(false);
  });

  it("retourne le brouillon de base si le JSON persisté est invalide (cas d'erreur)", () => {
    const storage = window.localStorage;
    const baseDraft = buildOnboardingDraft(null, snapshot, "+33699999999");
    storage.setItem(getOnboardingDraftStorageKey("user-1", { orgId: "org-1", gameId: "game-1" }), "{invalid");

    expect(readPersistedOnboardingDraft(storage, "user-1", { orgId: "org-1", gameId: "game-1" }, baseDraft)).toEqual(baseDraft);
  });

  it("ignore les erreurs d'écriture et de suppression du storage", () => {
    const failingStorage = {
      getItem: vi.fn(() => null),
      setItem: vi.fn(() => {
        throw new Error("no storage");
      }),
      removeItem: vi.fn(() => {
        throw new Error("no storage");
      }),
      clear: vi.fn(),
      key: vi.fn(() => null),
      length: 0,
    } as unknown as Storage;
    const draft = buildOnboardingDraft(null, snapshot, "+33699999999");

    expect(() => writePersistedOnboardingDraft(failingStorage, "user-1", { orgId: "org-1", gameId: "game-1" }, draft)).not.toThrow();
    expect(() => clearPersistedOnboardingDraft(failingStorage, "user-1", { orgId: "org-1", gameId: "game-1" })).not.toThrow();
  });

  it("résout le contexte org/jeu et synchronise le storage local", async () => {
    const orgModule = (await import("./org")) as any;
    const gamesModule = (await import("./gamesBootstrap")) as any;
    const adminGameModule = (await import("./adminGame")) as any;
    orgModule.ensureDefaultOrgForUser.mockResolvedValue("org-1");
    gamesModule.ensureDefaultGameForOrg.mockResolvedValue("game-1");
    adminGameModule.loadSelectedGameSnapshot.mockResolvedValue(snapshot);

    await expect(resolveOnboardingContext({} as any, user, window.localStorage)).resolves.toEqual({
      orgId: "org-1",
      gameId: "game-1",
      snapshot,
    });
    expect(gamesModule.seedGamesStorage).toHaveBeenCalledWith(window.localStorage, "game-1", {
      orgId: "org-1",
      forceSelectedId: true,
    });
  });

  it("charge le bootstrap complet à partir du contexte résolu et du storage", async () => {
    const orgModule = (await import("./org")) as any;
    const gamesModule = (await import("./gamesBootstrap")) as any;
    const adminGameModule = (await import("./adminGame")) as any;
    const orgConfigsModule = (await import("./orgConfigs")) as any;
    orgModule.ensureDefaultOrgForUser.mockResolvedValue("org-1");
    gamesModule.ensureDefaultGameForOrg.mockResolvedValue("game-1");
    adminGameModule.loadSelectedGameSnapshot.mockResolvedValue(snapshot);
    orgConfigsModule.loadOrgBusinessConfigsForOrg.mockResolvedValue({
      name: "Revyu Café",
      address: "Paris",
      phone: "+33612345678",
      defaultLanguage: "fr",
      placeId: "ChIJ123",
      reviewUrl: null,
      instagramUrl: null,
      facebookUrl: null,
      tiktokUrl: null,
      tripadvisorUrl: null,
    });

    const bootstrap = await loadOnboardingBootstrap({} as any, user, window.localStorage, "+33699999999");

    expect(bootstrap).toEqual({
      context: {
        orgId: "org-1",
        gameId: "game-1",
        snapshot,
      },
      draft: expect.objectContaining({
        business: expect.objectContaining({
          name: "Revyu Café",
          phone: "+33612345678",
        }),
      }),
    });
  });

  it("backfill le profil pour un compte legacy déjà configuré", async () => {
    const orgModule = (await import("./org")) as any;
    const gamesModule = (await import("./gamesBootstrap")) as any;
    const adminGameModule = (await import("./adminGame")) as any;
    const orgConfigsModule = (await import("./orgConfigs")) as any;
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn(() => ({ eq }));
    const client = {
      from: vi.fn(() => ({ update })),
    } as any;
    orgModule.ensureDefaultOrgForUser.mockResolvedValue("org-1");
    gamesModule.ensureDefaultGameForOrg.mockResolvedValue("game-1");
    adminGameModule.loadSelectedGameSnapshot.mockResolvedValue({
      ...snapshot,
      configVersion: 3,
    });
    orgConfigsModule.loadOrgBusinessConfigsForOrg.mockResolvedValue({
      name: "Revyu Café",
      address: "Paris",
      phone: "+33612345678",
      defaultLanguage: "fr",
      placeId: "ChIJ123",
      reviewUrl: "https://search.google.com/local/writereview?placeid=ChIJ123",
      instagramUrl: null,
      facebookUrl: null,
      tiktokUrl: null,
      tripadvisorUrl: null,
    });

    const billingModule = (await import("./billing")) as any;
    billingModule.loadBillingSnapshot.mockResolvedValue({ subscriptionStatus: "trialing", checkoutSessionId: null, checkoutCompletedAt: null });

    const result = await resolveLegacyOnboardingCompletion(client, user, window.localStorage);

    expect(result.isConfigured).toBe(true);
    expect(result.completedAt).toMatch(/^20/);
    expect(update).toHaveBeenCalledWith({ onboarding_completed_at: result.completedAt });
    expect(eq).toHaveBeenCalledWith("id", "user-1");
  });

  it("ne termine pas l'onboarding d'un compte configuré sans abonnement confirmé", async () => {
    const orgModule = (await import("./org")) as any;
    const gamesModule = (await import("./gamesBootstrap")) as any;
    const adminGameModule = (await import("./adminGame")) as any;
    const orgConfigsModule = (await import("./orgConfigs")) as any;
    const billingModule = (await import("./billing")) as any;
    const update = vi.fn();
    const client = { from: vi.fn(() => ({ update })) } as any;
    orgModule.ensureDefaultOrgForUser.mockResolvedValue("org-1");
    gamesModule.ensureDefaultGameForOrg.mockResolvedValue("game-1");
    adminGameModule.loadSelectedGameSnapshot.mockResolvedValue({ ...snapshot, configVersion: 3 });
    orgConfigsModule.loadOrgBusinessConfigsForOrg.mockResolvedValue({
      name: "Revyu Café",
      address: "Paris",
      phone: "+33612345678",
      defaultLanguage: "fr",
      placeId: "ChIJ123",
      reviewUrl: "https://search.google.com/local/writereview?placeid=ChIJ123",
      instagramUrl: null,
      facebookUrl: null,
      tiktokUrl: null,
      tripadvisorUrl: null,
    });
    billingModule.loadBillingSnapshot.mockResolvedValue({ subscriptionStatus: "inactive", checkoutSessionId: null, checkoutCompletedAt: null });

    const result = await resolveLegacyOnboardingCompletion(client, user, window.localStorage);

    expect(result.isConfigured).toBe(false);
    expect(update).not.toHaveBeenCalled();
  });

  it("sauvegarde les étapes business, Google et réseaux sociaux", async () => {
    const orgConfigsModule = (await import("./orgConfigs")) as any;
    orgConfigsModule.saveOrgBusinessConfigsForOrgDetailed.mockResolvedValue({ ok: true, error: null });

    await expect(
      persistBusinessStep({} as any, context, {
        name: "Revyu Café",
        address: "Paris",
        phone: "+33612345678",
        defaultLanguage: "fr",
      }),
    ).resolves.toBeUndefined();
    await expect(
      persistGoogleStep({} as any, context, {
        placeId: "ChIJ123",
        reviewUrl: "",
      }),
    ).resolves.toBeUndefined();
    await expect(
      persistSocialStep({} as any, context, {
        instagramUrl: "https://instagram.com/revyu",
        facebookUrl: "",
        tiktokUrl: "",
        tripadvisorUrl: "",
      }),
    ).resolves.toBeUndefined();

    expect(orgConfigsModule.saveOrgBusinessConfigsForOrgDetailed).toHaveBeenCalledTimes(3);
  });

  it("propage les erreurs métier quand une étape de persistance échoue", async () => {
    const orgConfigsModule = (await import("./orgConfigs")) as any;
    orgConfigsModule.saveOrgBusinessConfigsForOrgDetailed
      .mockResolvedValueOnce({ ok: false, error: "Business KO" })
      .mockResolvedValueOnce({ ok: false, error: "Google KO" })
      .mockResolvedValueOnce({ ok: false, error: "Social KO" });

    await expect(
      persistBusinessStep({} as any, context, {
        name: "Revyu Café",
        address: "Paris",
        phone: "+33612345678",
        defaultLanguage: "fr",
      }),
    ).rejects.toThrow("Business KO");
    await expect(
      persistGoogleStep({} as any, context, {
        placeId: "",
        reviewUrl: "https://search.google.com/local/writereview?placeid=ChIJ123",
      }),
    ).rejects.toThrow("Google KO");
    await expect(
      persistSocialStep({} as any, context, {
        instagramUrl: "",
        facebookUrl: "https://facebook.com/revyu",
        tiktokUrl: "",
        tripadvisorUrl: "",
      }),
    ).rejects.toThrow("Social KO");
  });

  it("sauvegarde la roue via la RPC dédiée puis recharge le snapshot", async () => {
    const adminGameModule = (await import("./adminGame")) as any;
    const client = {
      rpc: vi.fn().mockResolvedValue({ error: null }),
    } as any;
    const refreshedSnapshot = { ...snapshot, prizes: buildDefaultOnboardingPrizes() };
    const savedSnapshot = { ...refreshedSnapshot, wheel: { lossProbabilityPct: 20 } };
    adminGameModule.loadSelectedGameSnapshot.mockResolvedValue(refreshedSnapshot);
    adminGameModule.saveWheelConfigurationSnapshot.mockResolvedValue(savedSnapshot);

    await expect(
      persistWheelStep(client, window.localStorage, context, {
        gameName: "Roue été",
        lossProbabilityPct: 20,
        prizes: buildDefaultOnboardingPrizes(),
      }),
    ).resolves.toEqual(savedSnapshot);
    expect(adminGameModule.saveWheelConfigurationSnapshot).toHaveBeenCalledTimes(1);
  });

  it("fallback sur les helpers legacy si la RPC roue n'est pas disponible", async () => {
    const adminGameModule = (await import("./adminGame")) as any;
    const client = {
      rpc: vi.fn().mockResolvedValue({ error: { code: "42883", message: "missing function" } }),
    } as any;
    const gameSnapshot = { ...snapshot, name: "Roue été" };
    const savedSnapshot = { ...gameSnapshot, prizes: buildDefaultOnboardingPrizes() };
    adminGameModule.saveGameBasics.mockResolvedValue(gameSnapshot);
    adminGameModule.savePrizesConfiguration.mockResolvedValue(savedSnapshot);

    await expect(
      persistWheelStep(client, window.localStorage, context, {
        gameName: "Roue été",
        lossProbabilityPct: 20,
        prizes: buildDefaultOnboardingPrizes(),
      }),
    ).resolves.toEqual(savedSnapshot);
    expect(adminGameModule.saveGameBasics).toHaveBeenCalledTimes(1);
    expect(adminGameModule.savePrizesConfiguration).toHaveBeenCalledTimes(1);
  });

  it("remonte une erreur si la roue ne peut pas être rechargée après la RPC", async () => {
    const adminGameModule = (await import("./adminGame")) as any;
    const client = {
      rpc: vi.fn().mockResolvedValue({ error: null }),
    } as any;
    adminGameModule.loadSelectedGameSnapshot.mockResolvedValue(null);

    await expect(
      persistWheelStep(client, window.localStorage, context, {
        gameName: "Roue été",
        lossProbabilityPct: 20,
        prizes: buildDefaultOnboardingPrizes(),
      }),
    ).rejects.toThrow("Impossible de recharger la roue après sauvegarde.");
  });

  it("finalise l'onboarding en activant les actions puis en marquant le profil comme complété", async () => {
    const adminGameModule = (await import("./adminGame")) as any;
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn(() => ({ eq }));
    const client = {
      from: vi.fn(() => ({ update })),
    } as any;
    adminGameModule.saveActionsConfiguration.mockResolvedValue(snapshot);

    await expect(
      finalizeOnboarding(
        client,
        window.localStorage,
        context,
        buildDraft({
          social: {
            instagramUrl: "https://instagram.com/revyu",
            facebookUrl: "",
            tiktokUrl: "",
            tripadvisorUrl: "",
          },
        }),
        "user-1",
      ),
    ).resolves.toEqual(snapshot);
    expect(adminGameModule.saveActionsConfiguration).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("échoue si l'activation des actions premium ne retourne aucun snapshot", async () => {
    const adminGameModule = (await import("./adminGame")) as any;
    adminGameModule.saveActionsConfiguration.mockResolvedValue(null);

    await expect(finalizeOnboarding({} as any, window.localStorage, context, buildDraft(), "user-1")).rejects.toThrow(
      "Impossible d'activer les actions premium.",
    );
  });
});
