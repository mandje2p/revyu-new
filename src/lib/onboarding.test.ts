import { describe, expect, it } from "vitest";
import type { AdminGameSnapshot } from "./adminGame";
import {
  buildActionRowsFromDraft,
  buildDefaultOnboardingPrizes,
  buildOnboardingDraft,
  getOnboardingDraftStorageKey,
  getEnabledActionSourcesFromDraft,
  getFirstIncompleteStepIndex,
  isBusinessStepComplete,
  isGoogleStepComplete,
  isSocialStepComplete,
  isWheelStepComplete,
  readPersistedOnboardingDraft,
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

describe("onboarding helpers", () => {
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
  });
});
