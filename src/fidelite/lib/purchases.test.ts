import { describe, expect, it } from "vitest";
import type { Member } from "@/components/sites/dashboard/data";
import type { ActivityEvent, PassDesign, Program } from "@/components/sites/dashboard/store";
import { DEFAULT_DESIGN } from "./pass-design";
import { balanceOf, cashbackReferral, discountOn, earning, euros, eventLabel, parseEuros, pointRewards, points, pointsReferral, vouchersOf } from "./purchases";
import { withReferralBonus } from "./referral";

const member = (id: string, extra: Partial<Member> = {}): Member => ({
  id,
  name: `${id} Test`,
  email: "",
  initials: "XT",
  visits: 0,
  points: 0,
  stamps: 0,
  joined: "",
  joinedAgo: "",
  joinedAt: "2026-11-01T10:00:00Z",
  programId: "p1",
  ...extra,
});
const program = (design: Partial<PassDesign>, type: Program["type"] = "Cashback", stampsGoal = 5): Program => ({
  id: "p1",
  name: "Ma cagnotte",
  type,
  status: "Actif",
  passId: "X",
  description: "",
  hours: "",
  stampsGoal,
  businessId: "b1",
  design: { ...DEFAULT_DESIGN, ...design },
});
let n = 0;
const id = () => `e${n++}`;

describe("Nina Fidélité : cashback", () => {
  it("lit les montants tapés au comptoir et les affiche en euros", () => {
    expect(parseEuros("12,5")).toBe(1250);
    expect(parseEuros("8.99 €")).toBe(899);
    expect(parseEuros("0")).toBeNull();
    expect(parseEuros("abc")).toBeNull();
    expect(euros(1250)).toBe("12,50 €");
    expect(earning(program({}), member("julie"), [], "2026-11-10T10:00:00Z").earn(2000)).toBe(100);
  });

  it("la cagnotte additionne achats et crédits, moins ce qui a été utilisé", () => {
    const events: ActivityEvent[] = [
      { id: "1", memberId: "julie", kind: "visit", at: "", amount: 2000, credit: 100 },
      { id: "2", memberId: "julie", kind: "bonus", at: "", credit: 500 },
      { id: "3", memberId: "julie", kind: "reward", at: "", credit: 250 },
      { id: "4", memberId: "marc", kind: "visit", at: "", amount: 1000, credit: 50 },
    ];
    expect(balanceOf("julie", events)).toBe(350);
  });

  it("le filleul a le taux boosté pendant ses premiers jours, puis le taux normal", () => {
    const p = program({ referral: true, refereeBoost: 10, refereeBoostDays: 30 });
    const friend = member("marc", { referredBy: "julie" });
    expect(earning(p, friend, [], "2026-11-10T10:00:00Z")).toMatchObject({ label: "10 % de chaque achat", boosted: true });
    expect(earning(p, friend, [], "2026-12-05T10:00:00Z")).toMatchObject({ label: "5 % de chaque achat", boosted: false });
    expect(earning(p, member("julie"), [], "2026-11-10T10:00:00Z")).toMatchObject({ label: "5 % de chaque achat", boosted: false });
  });

  it("le cashback est doublé pour un client VIP avec cet avantage", () => {
    const p = program({ vip: { enabled: true, visits: 2, perk: "double" } });
    const events: ActivityEvent[] = [
      { id: "1", memberId: "julie", kind: "visit", at: "", amount: 1000, credit: 50 },
      { id: "2", memberId: "julie", kind: "visit", at: "", amount: 1000, credit: 50 },
    ];
    expect(earning(p, member("julie"), events, "2026-11-10T10:00:00Z")).toMatchObject({ label: "10 % de chaque achat", vipDouble: true });
  });

  it("au premier achat du filleul, le parrainage crédite des euros aux deux, sans tampons", () => {
    const doc = { members: [member("julie"), member("marc", { referredBy: "julie" })], events: [] as ActivityEvent[], programs: [program({ referral: true, referrerCredit: 10, refereeCredit: 5 })] };
    const result = withReferralBonus(doc, "marc", id, "2026-11-03T10:00:00Z");
    expect(result).toMatchObject({ referee: 500, referrer: 1000, purchase: true });
    expect(result!.doc.events).toHaveLength(2);
    expect(balanceOf("marc", result!.doc.events)).toBe(500);
    expect(balanceOf("julie", result!.doc.events)).toBe(1000);
  });

  it("réglages par défaut : 5 € chacun, pas de taux boosté", () => {
    expect(cashbackReferral({})).toEqual({ referrer: 5, referee: 5, boost: 0, boostDays: 30 });
  });
});

describe("Nina Fidélité : points", () => {
  it("10 points par euro, doublés pour le filleul pendant ses premiers jours", () => {
    const p = program({ referral: true, refereeDoublePoints: true, refereeBoostDays: 7 }, "Points", 250);
    const friend = member("marc", { referredBy: "julie" });
    expect(earning(p, member("julie"), [], "2026-11-03T10:00:00Z").earn(2450)).toBe(245);
    expect(earning(p, friend, [], "2026-11-03T10:00:00Z")).toMatchObject({ label: "20 pts par €", boosted: true });
    expect(earning(p, friend, [], "2026-11-03T10:00:00Z").earn(2450)).toBe(490);
    expect(earning(p, friend, [], "2026-11-20T10:00:00Z").earn(2450)).toBe(245);
  });

  it("le taux de points par euro se règle dans l'assistant", () => {
    const p = program({ pointsPerEuro: 5 }, "Points", 250);
    expect(earning(p, member("julie"), [], "2026-11-03T10:00:00Z")).toMatchObject({ label: "5 pts par €" });
    expect(earning(p, member("julie"), [], "2026-11-03T10:00:00Z").earn(2450)).toBe(122);
  });

  it("au premier achat du filleul, le parrainage donne des points aux deux", () => {
    const doc = { members: [member("julie"), member("marc", { referredBy: "julie" })], events: [] as ActivityEvent[], programs: [program({ referral: true, referrerPoints: 200, refereePoints: 50 }, "Points", 250)] };
    const result = withReferralBonus(doc, "marc", id, "2026-11-03T10:00:00Z");
    expect(result).toMatchObject({ referee: 50, referrer: 200, purchase: true });
    expect(balanceOf("julie", result!.doc.events)).toBe(200);
  });

  it("les récompenses sont triées par coût ; un ancien programme a un seul cadeau au palier", () => {
    const p = program({ pointRewards: [{ id: "b", name: "Repas offert", cost: 500 }, { id: "a", name: " ", cost: 100 }] }, "Points", 250);
    expect(pointRewards(p).map((r) => [r.name, r.cost])).toEqual([["Cadeau", 100], ["Repas offert", 500]]);
    expect(pointRewards(program({}, "Points", 250))).toEqual([{ id: "r1", name: "Cadeau", cost: 250 }]);
    expect(eventLabel({ id: "1", memberId: "m", kind: "reward", at: "", credit: 500, label: "Repas offert" }, "Points")).toMatchObject({ title: "Repas offert échangé" });
  });

  it("réglages par défaut et libellés", () => {
    expect(pointsReferral({})).toEqual({ referrer: 100, referee: 100, double: false, boostDays: 30 });
    expect(points(1250)).toMatch(/^1\D?250 pts$/);
    expect(eventLabel({ id: "1", memberId: "m", kind: "reward", at: "", credit: 250 }, "Points")).toMatchObject({ title: "Cadeau échangé", detail: "−250 pts" });
  });
});

describe("Nina Fidélité : réduction", () => {
  const p = program({ referral: true, refereeDiscount: 20, referrerVoucher: 15 }, "Réduction", 10);

  it("réduction normale, et réduction renforcée sur le premier achat du filleul", () => {
    expect(discountOn(p, member("julie"), [])).toMatchObject({ rate: 10, reason: "" });
    expect(discountOn(p, member("julie"), []).off(2400)).toBe(240);
    const friend = member("marc", { referredBy: "julie" });
    expect(discountOn(p, friend, [])).toMatchObject({ rate: 20, reason: "premier achat parrainé" });
    const after: ActivityEvent[] = [{ id: "1", memberId: "marc", kind: "visit", at: "", amount: 1000, discount: 200 }];
    expect(discountOn(p, friend, after)).toMatchObject({ rate: 10 });
  });

  it("le parrain reçoit un bon unique, utilisé à son prochain achat", () => {
    const doc = { members: [member("julie"), member("marc", { referredBy: "julie" })], events: [] as ActivityEvent[], programs: [p] };
    const result = withReferralBonus(doc, "marc", id, "2026-11-03T10:00:00Z");
    expect(result).toMatchObject({ referee: 20, referrer: 15, discount: true });
    expect(vouchersOf("julie", result!.doc.events)).toEqual([15]);
    expect(discountOn(p, member("julie"), result!.doc.events, true)).toMatchObject({ rate: 15, voucher: 15 });
    const used = [...result!.doc.events, { id: "u", memberId: "julie", kind: "reward" as const, at: "", voucher: 15 }];
    expect(vouchersOf("julie", used)).toEqual([]);
  });

  it("la réduction est doublée pour un client VIP avec cet avantage", () => {
    const vip = program({ vip: { enabled: true, visits: 1, perk: "double" } }, "Réduction", 10);
    const events: ActivityEvent[] = [{ id: "1", memberId: "julie", kind: "visit", at: "", amount: 1000, discount: 100 }];
    expect(discountOn(vip, member("julie"), events)).toMatchObject({ rate: 20, reason: "réduction doublée VIP ⭐" });
  });
});
