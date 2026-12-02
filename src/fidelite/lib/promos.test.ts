import { describe, expect, it } from "vitest";
import type { ActivityEvent, Promo } from "@/components/sites/dashboard/store";
import { activePromo, promoBonus } from "./promos";

const now = "2026-12-03T12:00:00.000Z";
const promo = (kind: Promo["kind"], extra: Partial<Promo> = {}): Promo => ({ id: "v1", programId: "p1", kind, title: "Promo", start: "2026-12-03T09:00:00.000Z", end: "2026-12-03T19:00:00.000Z", ...extra });
let n = 0;
const newId = () => `e${n++}`;

describe("Nina Fidélité : événements appliqués au scan", () => {
  it("ne prend que l'événement en cours de la bonne carte, jamais « Autre »", () => {
    expect(activePromo([promo("double")], "p1", now)?.id).toBe("v1");
    expect(activePromo([promo("double")], "p2", now)).toBeUndefined();
    expect(activePromo([promo("double", { start: "2026-12-04T09:00:00.000Z", end: "2026-12-04T19:00:00.000Z" })], "p1", now)).toBeUndefined();
    expect(activePromo([promo("other")], "p1", now)).toBeUndefined();
  });

  it("double tampons : un tampon de plus à chaque passage", () => {
    const r = promoBonus({ promo: promo("double"), type: "Tampons", memberId: "m1", events: [], at: now, newId });
    expect(r.bonus).toBe(1);
    expect(r.events).toHaveLength(1);
    expect(r.events[0].kind).toBe("bonus");
  });

  it("points doublés / happy hour : autant de points en plus que l'achat", () => {
    expect(promoBonus({ promo: promo("happy"), type: "Points", memberId: "m1", events: [], at: now, credit: 120, newId }).bonus).toBe(120);
  });

  it("offert : la valeur choisie, une seule fois par client", () => {
    const first = promoBonus({ promo: promo("gift", { amount: 50 }), type: "Points", memberId: "m1", events: [], at: now, credit: 100, newId });
    expect(first.bonus).toBe(50);
    const after: ActivityEvent[] = first.events;
    expect(promoBonus({ promo: promo("gift", { amount: 50 }), type: "Points", memberId: "m1", events: after, at: now, credit: 100, newId }).bonus).toBe(0);
    expect(promoBonus({ promo: promo("gift", { amount: 50 }), type: "Points", memberId: "m2", events: after, at: now, credit: 100, newId }).bonus).toBe(50);
  });

  it("tampon offert par défaut : 1 ; cashback offert par défaut : 2 €", () => {
    expect(promoBonus({ promo: promo("gift"), type: "Tampons", memberId: "m1", events: [], at: now, newId }).bonus).toBe(1);
    expect(promoBonus({ promo: promo("gift"), type: "Cashback", memberId: "m1", events: [], at: now, credit: 50, newId }).bonus).toBe(200);
  });

  it("réduction : rien de changé (non géré par les événements)", () => {
    expect(promoBonus({ promo: promo("double"), type: "Réduction", memberId: "m1", events: [], at: now, newId }).bonus).toBe(0);
  });
});
