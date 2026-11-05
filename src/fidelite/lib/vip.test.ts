import { describe, expect, it } from "vitest";
import type { Member } from "@/components/sites/dashboard/data";
import type { ActivityEvent, Program, VipSettings } from "@/components/sites/dashboard/store";
import { DEFAULT_DESIGN } from "./pass-design";
import { cardOf } from "./members";
import { DEFAULT_VIP, isVip, vipPerkText, vipPerks, vipRule, withVipPerk } from "./vip";

const member: Member = { id: "m1", name: "Julie Martin", email: "", initials: "JM", visits: 0, points: 0, stamps: 0, joined: "", joinedAgo: "", programId: "p1" };
const program = (vip?: Partial<VipSettings>): Program => ({
  id: "p1",
  name: "Carte",
  type: "Tampons",
  status: "Actif",
  passId: "X",
  description: "",
  hours: "",
  stampsGoal: 10,
  businessId: "b1",
  design: { ...DEFAULT_DESIGN, ...(vip ? { vip: { ...DEFAULT_VIP, ...vip } } : {}) },
});
const visits = (n: number): ActivityEvent[] => Array.from({ length: n }, (_, i) => ({ id: `v${i}`, memberId: "m1", kind: "visit", at: "" }));
let n = 0;
const id = () => `b${n++}`;

describe("Nina Fidélité : statut VIP", () => {
  it("devient VIP au nombre de visites choisi, jamais si le statut est désactivé", () => {
    expect(isVip(member, visits(9), program({ visits: 10 }))).toBe(false);
    expect(isVip(member, visits(10), program({ visits: 10 }))).toBe(true);
    expect(isVip(member, visits(50), program({ enabled: false }))).toBe(false);
    // Programmes créés avant l'étape : 2 cartes complètes, sans avantage.
    expect(vipRule(program())).toMatchObject({ enabled: true, visits: 20, perk: "none" });
  });

  it("offre les tampons choisis sur chaque nouvelle carte d'un VIP", () => {
    const p = program({ visits: 10, perk: "bonus", bonusStamps: 2 });
    // 10 visites (carte pleine, client devenu VIP), puis la récompense : la nouvelle carte démarre à 2.
    const events: ActivityEvent[] = [...visits(10), { id: "r", memberId: "m1", kind: "reward", at: "" }];
    const res = withVipPerk({ members: [member], events, programs: [p] }, "m1", "reward", id, "");
    expect(res?.bonus).toBe(2);
    expect(cardOf(member, res!.doc.events, 10).stamps).toBe(2);
    // Pas de bonus pour une simple visite avec cet avantage, ni pour un client pas encore VIP.
    expect(withVipPerk({ members: [member], events, programs: [p] }, "m1", "visit", id, "")).toBeNull();
    expect(withVipPerk({ members: [member], events: visits(3), programs: [p] }, "m1", "reward", id, "")).toBeNull();
  });

  it("double les tampons d'un VIP à chaque visite", () => {
    const res = withVipPerk({ members: [member], events: visits(12), programs: [program({ visits: 10, perk: "double" })] }, "m1", "visit", id, "");
    expect(res?.bonus).toBe(1);
  });

  it("décrit l'avantage pour le client", () => {
    expect(vipPerkText({ ...DEFAULT_VIP, perk: "bonus", bonusStamps: 1 })).toBe("+1 tampon offert sur chaque nouvelle carte");
    expect(vipPerkText({ ...DEFAULT_VIP, perk: "discount", discount: 15 })).toBe("−15 % sur vos achats");
    expect(vipPerkText({ ...DEFAULT_VIP, perk: "custom", text: "  " })).toBeNull();
    expect(vipPerkText({ ...DEFAULT_VIP, perk: "none" })).toBeNull();
  });

  it("ne propose pas de remise permanente sur une carte Points", () => {
    expect(vipPerks("Points").map(([perk]) => perk)).not.toContain("discount");
    expect(vipPerks("Cashback").map(([perk]) => perk)).toContain("discount");
    expect(vipRule({ ...program({ perk: "discount" }), type: "Points" }).perk).toBe("double");
  });
});
