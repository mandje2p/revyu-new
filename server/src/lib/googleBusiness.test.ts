import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { decryptToken, encryptToken, isGoogleBusinessEnabled, normalizeReview, originalReviewText, pickDefaultLocation, type GoogleLocation } from "./googleBusiness.js";
import { readAutoReplySettings, reviewsToAutoReply } from "./googleAutoReplies.js";

const ENV_KEYS = ["GOOGLE_BUSINESS_API_ENABLED", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "JWT_SECRET", "GOOGLE_TOKEN_SECRET"] as const;
let saved: Record<string, string | undefined>;

beforeEach(() => {
  saved = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
  process.env.JWT_SECRET = "test-secret";
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

describe("Google Business Profile", () => {
  it("reste désactivé tant que GOOGLE_BUSINESS_API_ENABLED n'est pas à true", () => {
    process.env.GOOGLE_CLIENT_ID = "id";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    delete process.env.GOOGLE_BUSINESS_API_ENABLED;
    expect(isGoogleBusinessEnabled()).toBe(false);
    process.env.GOOGLE_BUSINESS_API_ENABLED = "true";
    expect(isGoogleBusinessEnabled()).toBe(true);
  });

  it("chiffre le jeton de rafraîchissement (jamais stocké en clair)", () => {
    const stored = encryptToken("1//refresh-token");
    expect(stored).not.toContain("refresh-token");
    expect(decryptToken(stored)).toBe("1//refresh-token");
  });

  it("normalise un avis Google : note en étoiles, texte original, réponse existante", () => {
    expect(
      normalizeReview({
        reviewId: "r1",
        reviewer: { displayName: "Marie" },
        starRating: "FOUR",
        comment: "(Translated by Google) Great coffee\n\n(Original)\nSuper café",
        createTime: "2026-10-20T10:00:00Z",
        reviewReply: { comment: "Merci Marie !" },
      }),
    ).toEqual({ id: "r1", author: "Marie", rating: 4, comment: "Super café", createdAt: "2026-10-20T10:00:00Z", reply: "Merci Marie !" });
    expect(originalReviewText(undefined)).toBe("");
    expect(normalizeReview({ reviewId: "r2", starRating: "STAR_RATING_UNSPECIFIED" })).toBeNull();
  });

  it("relie d'office l'établissement du Place ID de la fiche Nina, ou le seul établissement du compte", () => {
    const a: GoogleLocation = { accountName: "accounts/1", locationName: "locations/a", title: "Nomad", address: null, placeId: "ChIJ_a" };
    const b: GoogleLocation = { ...a, locationName: "locations/b", placeId: "ChIJ_b" };
    expect(pickDefaultLocation([a, b], "ChIJ_b")).toBe(b);
    expect(pickDefaultLocation([a, b], null)).toBeNull();
    expect(pickDefaultLocation([a], null)).toBe(a);
  });
});

describe("réponses automatiques", () => {
  const now = Date.parse("2026-10-24T08:30:00Z");
  const review = (id: string, rating: 1 | 2 | 3 | 4 | 5, extra: Partial<{ reply: string; createdAt: string }> = {}) => ({
    id,
    author: "Client",
    rating,
    comment: "",
    createdAt: extra.createdAt ?? "2026-10-23T12:00:00Z",
    reply: extra.reply ?? null,
  });

  it("ne répond qu'aux avis récents, sans réponse, dont la note est réglée sur « Auto »", () => {
    const settings = readAutoReplySettings({ enabled: true, rules: { 5: "auto", 4: "auto", 3: "approval", 2: "approval", 1: "approval" } });
    const targets = reviewsToAutoReply(
      [
        review("new-5", 5),
        review("new-2", 2),
        review("replied", 5, { reply: "Merci" }),
        review("old", 5, { createdAt: "2026-08-01T12:00:00Z" }),
        review("answered-in-nina", 4),
      ],
      settings,
      new Set(["answered-in-nina"]),
      now,
    );
    expect(targets.map((item) => item.id)).toEqual(["new-5"]);
  });

  it("réglages absents : désactivé, règles par défaut (4-5 auto, 1-3 à valider)", () => {
    const settings = readAutoReplySettings(null);
    expect(settings.enabled).toBe(false);
    expect(settings.rules).toEqual({ 1: "approval", 2: "approval", 3: "approval", 4: "auto", 5: "auto" });
  });
});
