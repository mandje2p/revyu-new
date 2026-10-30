import { describe, expect, it } from "vitest";
import { isLoyaltyBlocked, prefixCandidates, readCookie, shopProgram, slugify } from "./loyalty.js";

describe("Fidélité : programme par compte", () => {
  it("donne une adresse lisible au commerce", () => {
    expect(slugify("Café de la Lune")).toBe("cafe-de-la-lune");
    expect(slugify("  !!  ")).toBe("commerce");
  });

  it("réserve des préfixes de carte « N » + 3 lettres, jamais ceux de l'appli Loyalty (2 ou 3 lettres)", () => {
    const prefixes = prefixCandidates("Café de la Lune");
    expect(prefixes[0]).toBe("NCDL");
    for (const name of ["Nomad", "A", "Le Sacré Spot", "Pâtisserie"]) {
      const list = prefixCandidates(name);
      expect(new Set(list).size).toBe(list.length);
      for (const p of list) expect(p).toMatch(/^N[A-Z]{3}$/);
    }
  });

  it("part du programme de départ de Loyalty, au nom du compte", () => {
    const p = shopProgram("Café de la Lune");
    expect(p.tiers.map((t) => t.threshold)).toEqual([5, 10]);
    expect(p.welcome?.enabled && p.birthday?.enabled && p.winback?.enabled && p.referral?.enabled).toBe(true);
    expect(p.signup.intro).toContain("Café de la Lune");
  });

  it("bloque comme le reste de Nina : essai expiré, abonnement arrêté ou impayé", () => {
    const now = Date.parse("2026-10-30T12:00:00Z");
    expect(isLoyaltyBlocked({ subscription_status: "trialing", current_period_end: "2026-10-29T00:00:00Z" }, now)).toBe(true);
    expect(isLoyaltyBlocked({ subscription_status: "trialing", current_period_end: "2026-11-09T00:00:00Z" }, now)).toBe(false);
    expect(isLoyaltyBlocked({ subscription_status: "active", current_period_end: "2026-10-01T00:00:00Z" }, now)).toBe(false);
    expect(isLoyaltyBlocked({ subscription_status: "canceled", current_period_end: null }, now)).toBe(true);
    expect(isLoyaltyBlocked(null, now)).toBe(false);
  });

  it("lit le cookie de session de la Fidélité", () => {
    expect(readCookie("a=1; nina_lk=abc%2Edef; b=2", "nina_lk")).toBe("abc.def");
    expect(readCookie(undefined, "nina_lk")).toBeNull();
  });
});
