import { describe, expect, it } from "vitest";
import type { Member } from "@/components/sites/dashboard/data";
import type { ActivityEvent, PassDesign, Program } from "@/components/sites/dashboard/store";
import { DEFAULT_DESIGN } from "./pass-design";
import { cardOf } from "./members";
import { referralRewards, withReferralBonus } from "./referral";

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
  programId: "p1",
  ...extra,
});
const program = (design: Partial<PassDesign>): Program => ({
  id: "p1",
  name: "Carte",
  type: "Tampons",
  status: "Actif",
  passId: "X",
  description: "",
  hours: "",
  stampsGoal: 10,
  businessId: "b1",
  design: { ...DEFAULT_DESIGN, ...design },
});
let n = 0;
const id = () => `e${n++}`;

describe("Nina Fidélité : parrainage", () => {
  it("donne les tampons bonus au filleul et au parrain à la première visite, une seule fois", () => {
    const doc = { members: [member("julie"), member("marc", { referredBy: "julie" })], events: [] as ActivityEvent[], programs: [program({ referral: true, referrerReward: 2, refereeReward: 1 })] };
    const first = withReferralBonus(doc, "marc", id, "2026-11-03T10:00:00Z");
    expect(first).toMatchObject({ referee: 1, referrer: 2, referrerName: "julie Test" });
    const after = first!.doc;
    expect(after.events.filter((e) => e.kind === "bonus" && e.memberId === "marc")).toHaveLength(1);
    expect(after.events.filter((e) => e.kind === "bonus" && e.memberId === "julie")).toHaveLength(2);
    expect(after.members.find((m) => m.id === "marc")?.referralRewarded).toBe(true);
    // Les tampons bonus comptent sur la carte.
    expect(cardOf(after.members[0], after.events, 10).stamps).toBe(2);
    // Pas une deuxième fois.
    expect(withReferralBonus(after, "marc", id, "2026-11-03T11:00:00Z")).toBeNull();
  });

  it("ne donne rien si le parrainage est désactivé, si le client n'est pas parrainé ou s'il est déjà venu", () => {
    const visit: ActivityEvent = { id: "v", memberId: "marc", kind: "visit", at: "" };
    const base = { members: [member("julie"), member("marc", { referredBy: "julie" })], events: [] as ActivityEvent[], programs: [program({ referral: true })] };
    expect(withReferralBonus({ ...base, programs: [program({ referral: false })] }, "marc", id, "")).toBeNull();
    expect(withReferralBonus(base, "julie", id, "")).toBeNull();
    expect(withReferralBonus({ ...base, events: [visit] }, "marc", id, "")).toBeNull();
  });

  it("donne quand même le bonus du filleul si son parrain a été supprimé", () => {
    const doc = { members: [member("marc", { referredBy: "parti" })], events: [] as ActivityEvent[], programs: [program({ referral: true })] };
    const res = withReferralBonus(doc, "marc", id, "");
    expect(res).toMatchObject({ referee: 1, referrer: 0 });
    expect(res!.doc.events).toHaveLength(1);
  });

  it("borne les récompenses entre 0 et 3, 1 par défaut", () => {
    expect(referralRewards({})).toEqual({ referrer: 1, referee: 1 });
    expect(referralRewards({ referrerReward: 9, refereeReward: -2 })).toEqual({ referrer: 3, referee: 0 });
  });
});
