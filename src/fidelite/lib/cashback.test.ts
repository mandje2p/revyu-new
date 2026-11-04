import { describe, expect, it } from "vitest";
import type { Member } from "@/components/sites/dashboard/data";
import type { ActivityEvent, PassDesign, Program } from "@/components/sites/dashboard/store";
import { DEFAULT_DESIGN } from "./pass-design";
import { balanceOf, cashbackFor, cashbackRate, cashbackReferral, euros, parseEuros } from "./cashback";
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
const program = (design: Partial<PassDesign>): Program => ({
  id: "p1",
  name: "Ma cagnotte",
  type: "Cashback",
  status: "Actif",
  passId: "X",
  description: "",
  hours: "",
  stampsGoal: 5,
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
    expect(cashbackFor(2000, 5)).toBe(100);
  });

  it("la cagnotte additionne achats et crédits, moins ce qui a été utilisé", () => {
    const events: ActivityEvent[] = [
      { id: "1", memberId: "julie", kind: "visit", at: "", amount: 2000, cashback: 100 },
      { id: "2", memberId: "julie", kind: "bonus", at: "", cashback: 500 },
      { id: "3", memberId: "julie", kind: "reward", at: "", cashback: 250 },
      { id: "4", memberId: "marc", kind: "visit", at: "", amount: 1000, cashback: 50 },
    ];
    expect(balanceOf("julie", events)).toBe(350);
  });

  it("le filleul a le taux boosté pendant ses premiers jours, puis le taux normal", () => {
    const p = program({ referral: true, refereeBoost: 10, refereeBoostDays: 30 });
    const friend = member("marc", { referredBy: "julie" });
    expect(cashbackRate(p, friend, [], "2026-11-10T10:00:00Z")).toMatchObject({ rate: 10, boosted: true });
    expect(cashbackRate(p, friend, [], "2026-12-05T10:00:00Z")).toMatchObject({ rate: 5, boosted: false });
    expect(cashbackRate(p, member("julie"), [], "2026-11-10T10:00:00Z")).toMatchObject({ rate: 5, boosted: false });
  });

  it("le cashback est doublé pour un client VIP avec cet avantage", () => {
    const p = program({ vip: { enabled: true, visits: 2, perk: "double" } });
    const events: ActivityEvent[] = [
      { id: "1", memberId: "julie", kind: "visit", at: "", amount: 1000, cashback: 50 },
      { id: "2", memberId: "julie", kind: "visit", at: "", amount: 1000, cashback: 50 },
    ];
    expect(cashbackRate(p, member("julie"), events, "2026-11-10T10:00:00Z")).toMatchObject({ rate: 10, vipDouble: true });
  });

  it("au premier achat du filleul, le parrainage crédite des euros aux deux, sans tampons", () => {
    const doc = { members: [member("julie"), member("marc", { referredBy: "julie" })], events: [] as ActivityEvent[], programs: [program({ referral: true, referrerCredit: 10, refereeCredit: 5 })] };
    const result = withReferralBonus(doc, "marc", id, "2026-11-03T10:00:00Z");
    expect(result).toMatchObject({ referee: 500, referrer: 1000, cashback: true });
    expect(result!.doc.events).toHaveLength(2);
    expect(balanceOf("marc", result!.doc.events)).toBe(500);
    expect(balanceOf("julie", result!.doc.events)).toBe(1000);
  });

  it("réglages par défaut : 5 € chacun, pas de taux boosté", () => {
    expect(cashbackReferral({})).toEqual({ referrer: 5, referee: 5, boost: 0, boostDays: 30 });
  });
});
