import { describe, expect, it } from "vitest";
import type { Member } from "@/components/sites/dashboard/data";
import type { ActivityEvent, Program } from "@/components/sites/dashboard/store";
import { segmentMembers } from "./segments";

const NOW = new Date("2026-12-12T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86400000).toISOString();
const program = { id: "p1", name: "Carte", type: "Tampons", stampsGoal: 10, design: { vip: { enabled: true, visits: 8, perk: "none" } } } as unknown as Program;
const member = (id: string, joinedDays: number): Member =>
  ({ id, name: id, email: "", initials: "", visits: 0, points: 0, stamps: 0, joined: "", joinedAgo: "", joinedAt: daysAgo(joinedDays), programId: "p1" }) as Member;
const visits = (memberId: string, ...days: number[]): ActivityEvent[] => days.map((d, i) => ({ id: `${memberId}${i}`, memberId, kind: "visit", at: daysAgo(d) }));

// Nouveau : inscrit il y a 3 jours, 1 passage. Absent : dernier passage il y a 40 jours.
// Presque : 9 tampons sur 10. Habitué : 8 passages (VIP et fidèle).
const members = [member("nouveau", 3), member("absent", 90), member("presque", 60), member("habitue", 120), { ...member("autre", 5), programId: "p2" }];
const events = [
  ...visits("nouveau", 2),
  ...visits("absent", 50, 40),
  ...visits("presque", 20, 18, 16, 14, 12, 10, 8, 6, 4),
  ...visits("habitue", 30, 25, 20, 15, 10, 8, 6, 5),
];
const ids = (key: Parameters<typeof segmentMembers>[0]) => segmentMembers(key, program, members, events, NOW).map((m) => m.id);

describe("Nina Fidélité : catégories de clients pour une notification", () => {
  it("Nouveaux : inscrits depuis moins de 30 jours (de ce programme seulement)", () => {
    expect(ids("new")).toEqual(["nouveau"]);
  });
  it("À relancer : pas venus depuis 30 jours ou plus", () => {
    expect(ids("lapsed")).toEqual(["absent"]);
  });
  it("Proches de la récompense : à 1 ou 2 tampons du cadeau", () => {
    expect(ids("nearReward")).toEqual(["presque", "habitue"]); // 9 et 8 tampons sur 10
  });
  it("Fidèles : venus au moins 5 fois", () => {
    expect(ids("loyal")).toEqual(["presque", "habitue"]);
  });
  it("VIP : selon la règle VIP du programme (8 passages ici)", () => {
    expect(ids("vip")).toEqual(["presque", "habitue"]);
  });
});
